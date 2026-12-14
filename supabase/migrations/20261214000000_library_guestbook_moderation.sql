BEGIN;

ALTER TABLE public.library_guestbook_entries
  ADD COLUMN is_hidden boolean NOT NULL DEFAULT false;

-- The server verifies the preview allowlist and filters each read for its viewer.
REVOKE SELECT ON public.library_guestbook_entries FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.library_guestbook_entries TO service_role;

CREATE INDEX library_guestbook_author_recent_idx
  ON public.library_guestbook_entries (author_id, created_at DESC);

ALTER TABLE public.reports
  ADD COLUMN guestbook_entry_id uuid
    REFERENCES public.library_guestbook_entries(id) ON DELETE CASCADE,
  DROP CONSTRAINT reports_one_target,
  ADD CONSTRAINT reports_one_target
    CHECK (num_nonnulls(comment_id, story_comment_id, guestbook_entry_id) = 1);

CREATE UNIQUE INDEX reports_reporter_guestbook_entry_key
  ON public.reports (reporter_id, guestbook_entry_id)
  WHERE guestbook_entry_id IS NOT NULL;

CREATE INDEX reports_guestbook_entry_idx ON public.reports (guestbook_entry_id)
  WHERE guestbook_entry_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.refresh_library_guestbook_window(p_room_owner_id uuid)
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
    WHERE room_owner_id = p_room_owner_id
      AND board_placed_at IS NOT NULL AND NOT is_hidden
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

REVOKE EXECUTE ON FUNCTION public.set_library_guestbook_window_note(uuid, boolean)
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.update_library_guestbook_window_note(
  p_owner_id uuid,
  p_entry_id uuid,
  p_attached boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  note public.library_guestbook_entries%ROWTYPE;
BEGIN
  IF p_owner_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_owner_id AND onboarded_at IS NOT NULL AND NOT is_demo
  ) THEN
    RAISE EXCEPTION 'GUESTBOOK_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_id::text, 7831));
  SELECT * INTO note
  FROM public.library_guestbook_entries
  WHERE id = p_entry_id AND room_owner_id = p_owner_id AND NOT is_hidden;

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
  WHERE id = p_entry_id AND room_owner_id = p_owner_id;

  PERFORM public.refresh_library_guestbook_window(p_owner_id);
END;
$$;

-- The server action verifies the preview allowlist and supplies the session user.
REVOKE EXECUTE ON FUNCTION public.leave_library_guestbook_note(uuid, uuid, text)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.leave_library_guestbook_note(uuid, uuid, text, boolean)
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.submit_library_guestbook_note(
  p_author_id uuid,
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
  note public.library_guestbook_entries%ROWTYPE;
  body text := pg_catalog.btrim(p_body);
  posted_at timestamptz;
  total_posts integer;
  room_posts integer;
BEGIN
  IF p_author_id = p_room_owner_id OR NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_author_id AND onboarded_at IS NOT NULL AND NOT is_demo
  ) OR NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_room_owner_id AND onboarded_at IS NOT NULL AND NOT is_demo
  ) THEN
    RAISE EXCEPTION 'GUESTBOOK_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_entry_id IS NULL OR p_is_public IS NULL OR body IS NULL
    OR pg_catalog.char_length(body) NOT BETWEEN 1 AND 40 THEN
    RAISE EXCEPTION 'GUESTBOOK_INVALID_STATE' USING ERRCODE = '22023';
  END IF;

  -- Serialize all writes by one author, including posts sent to different rooms.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_author_id::text, 7832));
  SELECT * INTO note FROM public.library_guestbook_entries WHERE id = p_entry_id;
  IF FOUND THEN
    IF note.author_id = p_author_id AND note.room_owner_id = p_room_owner_id
      AND note.body = body AND note.is_public = p_is_public THEN
      RETURN;
    END IF;
    RAISE EXCEPTION 'GUESTBOOK_ENTRY_CONFLICT' USING ERRCODE = '23505';
  END IF;

  posted_at := pg_catalog.clock_timestamp();
  SELECT count(*), count(*) FILTER (WHERE room_owner_id = p_room_owner_id)
  INTO total_posts, room_posts
  FROM public.library_guestbook_entries
  WHERE author_id = p_author_id AND created_at > posted_at - interval '24 hours';

  IF total_posts >= 5 THEN
    RAISE EXCEPTION 'GUESTBOOK_AUTHOR_LIMIT' USING ERRCODE = 'P0001';
  END IF;
  IF room_posts >= 2 THEN
    RAISE EXCEPTION 'GUESTBOOK_ROOM_LIMIT' USING ERRCODE = 'P0001';
  END IF;

  IF p_is_public THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_room_owner_id::text, 7831));
  END IF;
  posted_at := pg_catalog.clock_timestamp();
  INSERT INTO public.library_guestbook_entries
    (id, room_owner_id, author_id, body, is_public, created_at, board_placed_at)
  VALUES (p_entry_id, p_room_owner_id, p_author_id, body, p_is_public, posted_at,
    CASE WHEN p_is_public THEN posted_at END);

  IF p_is_public THEN
    PERFORM public.refresh_library_guestbook_window(p_room_owner_id);
  END IF;
END;
$$;

CREATE FUNCTION public.report_library_guestbook_note(
  p_reporter_id uuid,
  p_entry_id uuid,
  p_reason text,
  p_detail text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  detail text := NULLIF(pg_catalog.btrim(p_detail), '');
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_reporter_id AND onboarded_at IS NOT NULL AND NOT is_demo
  ) THEN
    RAISE EXCEPTION 'GUESTBOOK_REPORT_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  -- Replays remain successful even if the note was subsequently hidden.
  IF EXISTS (
    SELECT 1 FROM public.reports
    WHERE reporter_id = p_reporter_id AND guestbook_entry_id = p_entry_id
  ) THEN
    RETURN false;
  END IF;

  IF p_reason IS NULL OR p_reason NOT IN ('spam', 'abuse', 'sexual', 'other')
    OR (p_reason = 'other' AND detail IS NULL)
    OR pg_catalog.char_length(detail) > 300 THEN
    RAISE EXCEPTION 'GUESTBOOK_REPORT_INVALID' USING ERRCODE = '22023';
  END IF;

  -- Serialize eligibility with moderation and never expose private notes to third parties.
  PERFORM 1 FROM public.library_guestbook_entries
  WHERE id = p_entry_id AND NOT is_hidden AND author_id IS DISTINCT FROM p_reporter_id
    AND (is_public OR room_owner_id = p_reporter_id)
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'GUESTBOOK_REPORT_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.reports (reporter_id, guestbook_entry_id, reason, detail)
  VALUES (p_reporter_id, p_entry_id, p_reason, detail)
  ON CONFLICT (reporter_id, guestbook_entry_id) WHERE guestbook_entry_id IS NOT NULL
    DO NOTHING;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.moderate_library_guestbook_report(
  p_report_id uuid,
  p_admin_id uuid,
  p_action text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  target_id uuid;
  room_id uuid;
BEGIN
  IF p_admin_id IS NULL OR p_action IS NULL OR p_action NOT IN ('hide', 'restore') THEN
    RAISE EXCEPTION 'GUESTBOOK_MODERATION_INVALID' USING ERRCODE = '22023';
  END IF;

  SELECT entry.id, entry.room_owner_id INTO target_id, room_id
  FROM public.reports AS report
  JOIN public.library_guestbook_entries AS entry ON entry.id = report.guestbook_entry_id
  WHERE report.id = p_report_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'GUESTBOOK_REPORT_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(room_id::text, 7831));
  UPDATE public.library_guestbook_entries
  SET is_hidden = (p_action = 'hide')
  WHERE id = target_id;

  IF p_action = 'hide' THEN
    DELETE FROM public.library_guestbook_unread WHERE entry_id = target_id;
    UPDATE public.reports
    SET status = 'resolved', handled_by = p_admin_id, handled_at = pg_catalog.now()
    WHERE guestbook_entry_id = target_id AND status = 'pending';
  ELSE
    UPDATE public.reports
    SET status = 'rejected', handled_by = p_admin_id, handled_at = pg_catalog.now()
    WHERE id = p_report_id;
  END IF;

  PERFORM public.refresh_library_guestbook_window(room_id);
END;
$$;

REVOKE ALL ON FUNCTION public.update_library_guestbook_window_note(uuid, uuid, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_library_guestbook_window_note(uuid, uuid, boolean) TO service_role;

REVOKE ALL ON FUNCTION public.submit_library_guestbook_note(uuid, uuid, uuid, text, boolean)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.report_library_guestbook_note(uuid, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.moderate_library_guestbook_report(uuid, uuid, text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.submit_library_guestbook_note(uuid, uuid, uuid, text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.report_library_guestbook_note(uuid, uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.moderate_library_guestbook_report(uuid, uuid, text) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
