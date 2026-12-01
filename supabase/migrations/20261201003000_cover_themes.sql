-- 홈 표지 테마를 띠지 배너(hero_slides)에서 떼어 낸다 (2026-12-01 HJ "배너랑 표지 분리해서")
--
-- 왜 나누나:
--   hero_slides 한 줄이 띠지 문구와 표지(색·제목·그림)를 함께 들고 있었다(2026-11-17 A안).
--   홈이 맨 앞 한 줄만 쓰던 때는 괜찮았지만, 띠지를 여러 개 롤링하게 되자 문제가 됐다.
--   - 크리스마스 표지를 띄우려면 어린 왕자 띠지 배너의 노출을 꺼야 했다
--   - 띠지가 넘어갈 때 표지까지 같이 바뀔 수 있다
--   표지는 "기간 동안 하나", 띠지는 "여러 개가 돌아가며"라 성격이 달라 테이블을 나눈다(11/17 B안).
--
-- 확장 → 이관 → 축소(expand / migrate / contract):
--   이 마이그레이션은 새 테이블을 만들고 기존 표지 값을 **복사**만 한다. hero_slides 의 표지 열
--   (cover_style·cover_bg·…·art_w)은 지우지 않는다 — db push 와 배포 사이에 돌고 있는 옛 코드가
--   아직 그 열을 읽기 때문이다. 새 코드가 운영에 나가고 나서 다음 마이그레이션으로 지운다.
--
-- 표지가 여러 개 겹치면: 시작 시각이 가장 늦은 것(더 좁은 기념일)이 이긴다. 앱 조회가 그 순서로 하나만 읽는다.

CREATE TABLE IF NOT EXISTS public.cover_themes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- 어드민 목록에서 부르는 이름(예: 2026 크리스마스). 화면에는 안 나온다
  name        text NOT NULL DEFAULT '',
  bg          text NOT NULL DEFAULT '#0969e0',
  fg          text NOT NULL DEFAULT '#fbf1e6',
  -- 비우면 기본 제목(굴러가는 단어)
  title       text,
  -- 큰 음각 숫자. 비우면 0127 (예: 1225). 마침표는 화면이 민트 점으로 붙인다
  big_number  text CHECK (big_number IS NULL OR char_length(big_number) BETWEEN 1 AND 6),
  show_number boolean NOT NULL DEFAULT true,
  -- banner-art 버킷 공개 URL (브라우저에서 1000px WEBP 로 줄여 올림)
  art_url     text,
  art_x       real NOT NULL DEFAULT 50,
  art_y       real NOT NULL DEFAULT 70,
  -- 표지 너비 대비 %. 100 = 표지 꽉 (2026-12-01 HJ, 예전 hero_slides 는 60 까지)
  art_w       real NOT NULL DEFAULT 40,
  is_active   boolean NOT NULL DEFAULT false,
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cover_themes_period_order
    CHECK (starts_at IS NULL OR ends_at IS NULL OR starts_at < ends_at),
  CONSTRAINT cover_themes_art_range
    CHECK (art_x BETWEEN 0 AND 100 AND art_y BETWEEN 0 AND 100 AND art_w BETWEEN 10 AND 100)
);

COMMENT ON TABLE public.cover_themes IS
  '홈 앞표지 테마(기념일 표지). 게시 중인 것 가운데 시작이 가장 늦은 하나만 홈 표지에 쓴다. 띠지는 hero_slides.';

-- 홈 조회: 게시 중인 것만, 시작이 늦은 순
CREATE INDEX IF NOT EXISTS cover_themes_active_start_idx
  ON public.cover_themes (is_active, starts_at DESC NULLS LAST);

-- 누구나 "지금 게시 중"인 표지만 읽는다 — hero_slides 와 같은 규칙.
-- 예약한 크리스마스 표지가 시작 전에 anon 키로 미리 읽히지 않게 기간을 DB 에서 막는다.
-- 쓰기는 정책이 없어 막히고, 어드민은 service role 로만 쓴다(slideActions 와 같다).
ALTER TABLE public.cover_themes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anyone can read published cover themes" ON public.cover_themes;
CREATE POLICY "anyone can read published cover themes"
  ON public.cover_themes FOR SELECT
  USING (
    is_active = true
    AND (starts_at IS NULL OR starts_at <= now())
    AND (ends_at   IS NULL OR ends_at   >  now())
  );

REVOKE ALL ON public.cover_themes FROM anon, authenticated;
GRANT SELECT ON public.cover_themes TO anon, authenticated;

-- 기존 표지 값 복사 — '표지 갈아입히기'를 고른 배너 줄마다 하나씩.
-- 같은 id 를 써서 두 번 돌아도 한 번만 들어간다.
INSERT INTO public.cover_themes (
  id, name, bg, fg, title, show_number,
  art_url, art_x, art_y, art_w,
  is_active, starts_at, ends_at, created_at, updated_at
)
SELECT
  s.id,
  COALESCE(NULLIF(s.cover_title, ''), NULLIF(concat_ws(' ', s.line1, s.line2), ''), '옮겨 온 표지'),
  COALESCE(s.cover_bg, '#0969e0'),
  COALESCE(s.cover_fg, '#fbf1e6'),
  s.cover_title,
  s.show_number,
  s.art_url, s.art_x, s.art_y, s.art_w,
  s.is_active, s.starts_at, s.ends_at, s.created_at, s.updated_at
FROM public.hero_slides s
WHERE s.cover_style = 'custom'
ON CONFLICT (id) DO NOTHING;

-- 표지만 쓰고 띠지는 '기본'이던 줄은 이제 표지 테이블로 옮겨 갔으니 띠지 목록에선 끈다.
-- (켜 두면 띠지 롤링에 아무것도 안 보태는 줄이 '게시 중'으로 남아 헷갈린다)
UPDATE public.hero_slides
SET is_active = false, updated_at = now()
WHERE cover_style = 'custom' AND belt_style = 'default' AND is_active = true;
