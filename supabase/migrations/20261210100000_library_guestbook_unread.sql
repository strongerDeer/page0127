BEGIN;

CREATE TABLE public.library_guestbook_unread (
  entry_id uuid PRIMARY KEY REFERENCES public.library_guestbook_entries(id) ON DELETE CASCADE,
  room_owner_id uuid NOT NULL
);

CREATE INDEX library_guestbook_unread_owner_idx
  ON public.library_guestbook_unread (room_owner_id);

ALTER TABLE public.library_guestbook_unread ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.library_guestbook_unread FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.library_guestbook_unread TO authenticated;

CREATE POLICY library_guestbook_unread_owner
  ON public.library_guestbook_unread TO authenticated
  USING (room_owner_id = (SELECT auth.uid()));

CREATE FUNCTION public.track_library_guestbook_unread()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.library_guestbook_unread (entry_id, room_owner_id)
  VALUES (NEW.id, NEW.room_owner_id);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.track_library_guestbook_unread() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER library_guestbook_entry_added
  AFTER INSERT ON public.library_guestbook_entries
  FOR EACH ROW EXECUTE FUNCTION public.track_library_guestbook_unread();

CREATE FUNCTION public.get_unread_library_guestbook_entries()
RETURNS uuid[]
LANGUAGE sql STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT COALESCE(array_agg(entry_id), '{}'::uuid[])
  FROM public.library_guestbook_unread
  WHERE room_owner_id = (SELECT auth.uid());
$$;

CREATE FUNCTION public.acknowledge_library_guestbook_entries(p_entry_ids uuid[])
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  DELETE FROM public.library_guestbook_unread
  WHERE room_owner_id = (SELECT auth.uid())
    AND entry_id = ANY (p_entry_ids);
$$;

REVOKE ALL ON FUNCTION public.get_unread_library_guestbook_entries() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acknowledge_library_guestbook_entries(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_unread_library_guestbook_entries() TO authenticated;
GRANT EXECUTE ON FUNCTION public.acknowledge_library_guestbook_entries(uuid[]) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
