-- Apply the standard demo-account write guard to guestbook records and unread markers.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['library_guestbook_entries', 'library_guestbook_unread']
  LOOP
    EXECUTE format(
      'CREATE OR REPLACE TRIGGER zz_block_demo_writes
         BEFORE INSERT OR UPDATE OR DELETE ON public.%I
         FOR EACH STATEMENT EXECUTE FUNCTION public.block_demo_writes()',
      table_name
    );
  END LOOP;
END;
$$;
