-- Guestbook messages remain in the room's list when removed from the window.
BEGIN;

CREATE TABLE IF NOT EXISTS public.library_guestbook_entries (
  id uuid PRIMARY KEY,
  room_owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  window_slot smallint CHECK (window_slot BETWEEN 1 AND 6),
  CHECK (room_owner_id <> author_id),
  UNIQUE (room_owner_id, window_slot)
);

CREATE INDEX IF NOT EXISTS library_guestbook_room_created_idx
  ON public.library_guestbook_entries (room_owner_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS library_guestbook_author_idx
  ON public.library_guestbook_entries (author_id);

ALTER TABLE public.library_guestbook_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.library_guestbook_entries FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.library_guestbook_entries TO authenticated;

DROP POLICY IF EXISTS library_guestbook_read ON public.library_guestbook_entries;
CREATE POLICY library_guestbook_read
  ON public.library_guestbook_entries FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS owner_profile
      WHERE owner_profile.id = room_owner_id
        AND owner_profile.onboarded_at IS NOT NULL
        AND (NOT owner_profile.is_demo OR owner_profile.id = (SELECT auth.uid()))
    )
  );

CREATE OR REPLACE FUNCTION public.leave_library_guestbook_note(
  p_room_owner_id uuid,
  p_entry_id uuid,
  p_body text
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

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_room_owner_id::text, 7831));
  SELECT slot::smallint INTO free_slot
  FROM pg_catalog.generate_series(1, 6) AS slots(slot)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.library_guestbook_entries
    WHERE room_owner_id = p_room_owner_id AND window_slot = slot
  )
  ORDER BY slot
  LIMIT 1;

  INSERT INTO public.library_guestbook_entries (id, room_owner_id, author_id, body, window_slot)
  VALUES (p_entry_id, p_room_owner_id, author, pg_catalog.btrim(p_body), free_slot)
  ON CONFLICT (id) DO NOTHING;

  IF NOT FOUND AND NOT EXISTS (
    SELECT 1 FROM public.library_guestbook_entries
    WHERE id = p_entry_id AND room_owner_id = p_room_owner_id AND author_id = author
      AND body = pg_catalog.btrim(p_body)
  ) THEN
    RAISE EXCEPTION 'GUESTBOOK_ENTRY_CONFLICT' USING ERRCODE = '23505';
  END IF;
END;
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
  free_slot smallint;
BEGIN
  IF owner_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = owner_id AND onboarded_at IS NOT NULL AND NOT is_demo
  ) THEN
    RAISE EXCEPTION 'GUESTBOOK_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 7831));
  SELECT window_slot INTO current_slot
  FROM public.library_guestbook_entries
  WHERE id = p_entry_id AND room_owner_id = owner_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'GUESTBOOK_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_attached IS NULL THEN
    RAISE EXCEPTION 'GUESTBOOK_INVALID_STATE' USING ERRCODE = '22023';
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

REVOKE ALL ON FUNCTION public.leave_library_guestbook_note(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_library_guestbook_window_note(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.leave_library_guestbook_note(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_library_guestbook_window_note(uuid, boolean) TO authenticated;

COMMIT;
