-- 새 분류만 허용한다. 기존 분류와 글은 편집기에서 명시적으로 수정할 때까지 유지한다.
ALTER TABLE public.stories
  DROP CONSTRAINT stories_kind_check,
  ADD CONSTRAINT stories_kind_check
    CHECK (kind IN ('review', 'info', 'making', 'exhibition'));

COMMENT ON COLUMN public.stories.kind IS '글 종류 — review 책 후기 / info 독서 정보 / making 만든 이야기 / exhibition 전시·공간';
