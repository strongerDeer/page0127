BEGIN;

ALTER TABLE public.library_guestbook_entries
  ADD COLUMN board_placed_at timestamptz;

-- Older unpinned rows cannot be distinguished from notes the owner removed.
UPDATE public.library_guestbook_entries
SET board_placed_at = created_at
WHERE is_public AND window_slot IS NOT NULL;

ALTER TABLE public.library_guestbook_entries
  ADD CONSTRAINT library_guestbook_board_eligible
    CHECK ((is_public OR board_placed_at IS NULL)
      AND (window_slot IS NULL OR board_placed_at IS NOT NULL));

CREATE INDEX library_guestbook_room_board_recent_idx
  ON public.library_guestbook_entries (room_owner_id, board_placed_at DESC, id DESC)
  WHERE board_placed_at IS NOT NULL;

-- Callers hold the room's transaction lock. Keep the positions of notes that stay.
CREATE FUNCTION public.refresh_library_guestbook_window(p_room_owner_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  latest uuid[];
BEGIN
  latest := ARRAY(
    SELECT id
    FROM public.library_guestbook_entries
    WHERE room_owner_id = p_room_owner_id AND board_placed_at IS NOT NULL
    ORDER BY board_placed_at DESC, id DESC
    LIMIT 6
  );

  UPDATE public.library_guestbook_entries
  SET window_slot = NULL
  WHERE room_owner_id = p_room_owner_id AND window_slot IS NOT NULL
    AND NOT (id = ANY (latest));

  WITH available_slots AS (
    SELECT slot, row_number() OVER (ORDER BY slot) AS position
    FROM pg_catalog.generate_series(1, 6) AS slots(slot)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.library_guestbook_entries
      WHERE room_owner_id = p_room_owner_id AND window_slot = slot
    )
  ), waiting_notes AS (
    SELECT entry.id, row_number() OVER (ORDER BY selected.position) AS position
    FROM pg_catalog.unnest(latest) WITH ORDINALITY AS selected(id, position)
    JOIN public.library_guestbook_entries AS entry ON entry.id = selected.id
    WHERE entry.window_slot IS NULL
  )
  UPDATE public.library_guestbook_entries AS entry
  SET window_slot = available_slots.slot
  FROM waiting_notes
  JOIN available_slots USING (position)
  WHERE entry.id = waiting_notes.id;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_library_guestbook_window(uuid) FROM PUBLIC, anon, authenticated;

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
  posted_at timestamptz;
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
  END IF;

  posted_at := pg_catalog.clock_timestamp();
  INSERT INTO public.library_guestbook_entries
    (id, room_owner_id, author_id, body, is_public, created_at, board_placed_at)
  VALUES (
    p_entry_id, p_room_owner_id, author, pg_catalog.btrim(p_body),
    p_is_public, posted_at, CASE WHEN p_is_public THEN posted_at END
  )
  ON CONFLICT (id) DO NOTHING;

  IF FOUND THEN
    IF p_is_public THEN
      PERFORM public.refresh_library_guestbook_window(p_room_owner_id);
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.library_guestbook_entries
    WHERE id = p_entry_id AND room_owner_id = p_room_owner_id AND author_id = author
      AND body = pg_catalog.btrim(p_body) AND is_public = p_is_public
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
  note public.library_guestbook_entries%ROWTYPE;
BEGIN
  IF owner_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = owner_id AND onboarded_at IS NOT NULL AND NOT is_demo
  ) THEN
    RAISE EXCEPTION 'GUESTBOOK_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 7831));
  SELECT * INTO note
  FROM public.library_guestbook_entries
  WHERE id = p_entry_id AND room_owner_id = owner_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'GUESTBOOK_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_attached IS NULL THEN
    RAISE EXCEPTION 'GUESTBOOK_INVALID_STATE' USING ERRCODE = '22023';
  END IF;
  IF p_attached AND NOT note.is_public THEN
    RAISE EXCEPTION 'GUESTBOOK_PRIVATE_NOTE' USING ERRCODE = '42501';
  END IF;
  IF (p_attached AND note.window_slot IS NOT NULL)
    OR (NOT p_attached AND note.board_placed_at IS NULL) THEN
    RETURN;
  END IF;

  UPDATE public.library_guestbook_entries
  SET window_slot = NULL,
      board_placed_at = CASE WHEN p_attached THEN pg_catalog.clock_timestamp() END
  WHERE id = p_entry_id AND room_owner_id = owner_id;

  PERFORM public.refresh_library_guestbook_window(owner_id);
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
