BEGIN;

ALTER TABLE public.library_guestbook_entries
  ADD COLUMN is_public boolean NOT NULL DEFAULT true,
  ADD CONSTRAINT library_guestbook_private_unpinned
    CHECK (is_public OR window_slot IS NULL);

DROP POLICY library_guestbook_read ON public.library_guestbook_entries;
CREATE POLICY library_guestbook_read
  ON public.library_guestbook_entries FOR SELECT TO authenticated
  USING (
    (is_public OR author_id = (SELECT auth.uid()) OR room_owner_id = (SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles AS owner_profile
      WHERE owner_profile.id = room_owner_id
        AND owner_profile.onboarded_at IS NOT NULL
        AND (NOT owner_profile.is_demo OR owner_profile.id = (SELECT auth.uid()))
    )
  );

CREATE OR REPLACE FUNCTION public.leave_library_guestbook_note(
  p_room_owner_id uuid,
  p_entry_id uuid,
  p_body text,
  p_is_public boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  author uuid := auth.uid();
  free_slot smallint;
BEGIN
  IF author IS NULL OR author = p_room_owner_id OR NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = author AND onboarded_at IS NOT NULL AND NOT is_demo
  ) OR NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_room_owner_id AND onboarded_at IS NOT NULL AND NOT is_demo
  ) THEN
    RAISE EXCEPTION 'GUESTBOOK_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_is_public IS NULL THEN
    RAISE EXCEPTION 'GUESTBOOK_INVALID_STATE' USING ERRCODE = '22023';
  END IF;

  IF p_is_public THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_room_owner_id::text, 7831));
    SELECT slot::smallint INTO free_slot
    FROM pg_catalog.generate_series(1, 6) AS slots(slot)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.library_guestbook_entries
      WHERE room_owner_id = p_room_owner_id AND window_slot = slot
    )
    ORDER BY slot
    LIMIT 1;
  END IF;

  INSERT INTO public.library_guestbook_entries
    (id, room_owner_id, author_id, body, is_public, window_slot)
  VALUES (p_entry_id, p_room_owner_id, author, pg_catalog.btrim(p_body), p_is_public, free_slot)
  ON CONFLICT (id) DO NOTHING;

  IF NOT FOUND AND NOT EXISTS (
    SELECT 1 FROM public.library_guestbook_entries
    WHERE id = p_entry_id AND room_owner_id = p_room_owner_id AND author_id = author
      AND body = pg_catalog.btrim(p_body) AND is_public = p_is_public
  ) THEN
    RAISE EXCEPTION 'GUESTBOOK_ENTRY_CONFLICT' USING ERRCODE = '23505';
  END IF;
END;
$$;

-- 기존 세 인자 호출도 공개 쪽지로 같은 정책을 적용한다.
CREATE OR REPLACE FUNCTION public.leave_library_guestbook_note(
  p_room_owner_id uuid,
  p_entry_id uuid,
  p_body text
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT public.leave_library_guestbook_note(p_room_owner_id, p_entry_id, p_body, true);
$$;

CREATE OR REPLACE FUNCTION public.set_library_guestbook_window_note(
  p_entry_id uuid,
  p_attached boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  owner_id uuid := auth.uid();
  current_slot smallint;
  public_note boolean;
  free_slot smallint;
BEGIN
  IF owner_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = owner_id AND onboarded_at IS NOT NULL AND NOT is_demo
  ) THEN
    RAISE EXCEPTION 'GUESTBOOK_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 7831));
  SELECT window_slot, is_public INTO current_slot, public_note
  FROM public.library_guestbook_entries
  WHERE id = p_entry_id AND room_owner_id = owner_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'GUESTBOOK_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_attached IS NULL THEN
    RAISE EXCEPTION 'GUESTBOOK_INVALID_STATE' USING ERRCODE = '22023';
  END IF;
  IF p_attached AND NOT public_note THEN
    RAISE EXCEPTION 'GUESTBOOK_PRIVATE_NOTE' USING ERRCODE = '22023';
  END IF;
  IF p_attached = (current_slot IS NOT NULL) THEN
    RETURN;
  END IF;

  IF p_attached THEN
    SELECT slot::smallint INTO free_slot
    FROM pg_catalog.generate_series(1, 6) AS slots(slot)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.library_guestbook_entries
      WHERE room_owner_id = owner_id AND window_slot = slot
    )
    ORDER BY slot
    LIMIT 1;

    IF free_slot IS NULL THEN
      RAISE EXCEPTION 'GUESTBOOK_WINDOW_FULL' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.library_guestbook_entries
  SET window_slot = free_slot
  WHERE id = p_entry_id AND room_owner_id = owner_id;
END;
$$;

REVOKE ALL ON FUNCTION public.leave_library_guestbook_note(uuid, uuid, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.leave_library_guestbook_note(uuid, uuid, text, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
