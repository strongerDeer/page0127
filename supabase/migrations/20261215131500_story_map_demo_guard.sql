-- 신청과 제작 상태는 서버에서만 쓰며, 체험 계정의 쓰기는 DB에서도 차단한다.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['story_map_requests', 'story_map_productions']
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
