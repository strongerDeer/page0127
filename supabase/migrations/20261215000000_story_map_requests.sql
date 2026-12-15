BEGIN;

-- 신청자와 책은 API에서 확인한다. 회원당 같은 판본은 한 번만 센다.
CREATE TABLE public.story_map_requests (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  isbn text NOT NULL CHECK (isbn ~ '^97[89][0-9]{10}$'),
  title text NOT NULL CHECK (btrim(title) <> ''),
  author text NOT NULL,
  publisher text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, isbn)
);

ALTER TABLE public.story_map_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.story_map_requests FROM PUBLIC, anon, authenticated;
GRANT INSERT, SELECT ON public.story_map_requests TO service_role;

CREATE VIEW public.story_map_request_counts WITH (security_invoker = true) AS
  SELECT isbn, min(title) AS title, min(author) AS author, min(publisher) AS publisher,
         count(*) AS requests, max(created_at) AS last_requested_at
  FROM public.story_map_requests
  GROUP BY isbn;
REVOKE ALL ON public.story_map_request_counts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.story_map_request_counts TO service_role;

COMMIT;
