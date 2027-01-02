-- 체험 계정에서는 오늘의 문장 메모와 밑줄을 저장하지 않는다.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['daily_quote_notes']
  LOOP
    EXECUTE format(
      'CREATE TRIGGER zz_block_demo_writes
         BEFORE INSERT OR UPDATE OR DELETE ON public.%I
         FOR EACH STATEMENT EXECUTE FUNCTION public.block_demo_writes()',
      table_name
    );
  END LOOP;
END;
$$;
