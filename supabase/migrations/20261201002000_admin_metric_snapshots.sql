-- 어드민 종합판 — 외부 지표 하루 스냅샷 (2026-12-01, HJ: 공용 테이블 하나 선택)
--
-- 왜 저장하나:
--   Clarity Data Export API 는 프로젝트당 하루 10번, 최근 1~3일만 준다. 어드민을 열 때마다 부르면
--   금방 한도에 걸리고 지난 날짜는 다시 못 받는다. 그래서 크론(/api/cron/collect-metrics)이
--   하루 한 번 받아 여기 쌓고, 어드민 화면은 이 표만 읽는다(수집과 읽기를 나눈다).
--   블로그 글 색인 여부(Search Console URL 검사 API, 하루 2,000번)도 같은 크론이 같은 표에 쌓는다.
--
-- 왜 jsonb 원본인가:
--   Clarity 응답은 [{ metricName, information: [...] }] 모양이고 지표가 늘거나 바뀔 수 있다.
--   열로 쪼개 두면 바뀔 때마다 마이그레이션이 필요하다 — 원본을 두고 읽을 때 코드가 고른다.
--
-- source: 'clarity' | 'blog_index'. 같은 (source, date) 는 덮어쓴다(크론을 다시 돌려도 한 줄).
-- 운영자 전용: RLS 켜고 정책 없음 → service_role 만 읽고 쓴다(admin_events 와 같은 방식).

CREATE TABLE IF NOT EXISTS public.admin_metric_snapshots (
  source      text NOT NULL CHECK (source IN ('clarity', 'blog_index')),
  -- KST 기준 그 숫자가 가리키는 날(Clarity = 어제, 색인 = 검사한 날)
  metric_date date NOT NULL,
  payload     jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (source, metric_date)
);

ALTER TABLE public.admin_metric_snapshots ENABLE ROW LEVEL SECURITY;
