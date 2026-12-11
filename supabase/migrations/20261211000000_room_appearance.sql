CREATE TABLE public.room_appearance (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  style text NOT NULL DEFAULT 'blue' CHECK (style IN ('blue', 'brown')),
  avatar text CHECK (avatar IN ('woman', 'man')),
  avatar_look jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(avatar_look) = 'object'),
  decor jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(decor) = 'object')
);

ALTER TABLE public.room_appearance ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.room_appearance FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.room_appearance TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.room_appearance TO service_role;

CREATE POLICY "Room owners can read their appearance"
  ON public.room_appearance FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- HTTP sessions cannot write. The server action also checks demo status before using service_role.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['room_appearance']
  LOOP
    EXECUTE format(
      'CREATE TRIGGER zz_block_demo_writes
         BEFORE INSERT OR UPDATE OR DELETE ON public.%I
         FOR EACH STATEMENT EXECUTE FUNCTION public.block_demo_writes()',
      table_name
    );
  END LOOP;
END $$;
