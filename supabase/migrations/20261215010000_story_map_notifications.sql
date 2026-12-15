BEGIN;

-- ISBN별로 운영자가 표시하는 제작 상태. 신청자 정보나 초안은 공개하지 않는다.
CREATE TABLE public.story_map_productions (
  isbn text PRIMARY KEY CHECK (isbn ~ '^97[89][0-9]{10}$')
);
ALTER TABLE public.story_map_productions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.story_map_productions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.story_map_productions TO service_role;

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (
  'follow', 'comment', 'like', 'reading_reminder', 'weekly_recap', 'reading_nudge', 'chemistry',
  'on_this_day', 'story_published', 'dormant_story', 'service_notice', 'year_cheer', 'story_map_ready'
));

-- 알림을 지워도 notified_at은 남는다. push_notification_id는 발송 대기 중에만 유지한다.
ALTER TABLE public.story_map_requests
  ADD COLUMN notified_at timestamptz,
  ADD COLUMN push_notification_id uuid REFERENCES public.notifications(id) ON DELETE SET NULL;
GRANT UPDATE (notified_at, push_notification_id) ON public.story_map_requests TO service_role;
CREATE INDEX story_map_requests_isbn ON public.story_map_requests (isbn);
CREATE INDEX story_map_pending_push ON public.story_map_requests (push_notification_id)
  WHERE push_notification_id IS NOT NULL;

-- toStoryImage와 같은 조건으로 전체 그림과 카드 모두 확인한다.
CREATE VIEW public.live_story_maps WITH (security_invoker = true) AS
  SELECT DISTINCT ON (b.isbn) b.isbn, s.book_id, s.slug
  FROM public.stories s JOIN public.global_books b ON b.id = s.book_id
  WHERE s.is_published AND b.review_status = 'approved' AND b.source IS DISTINCT FROM 'manual'
    AND jsonb_path_exists(
      s.map_cards || jsonb_build_array(s.map_image),
      '$[*] ? (@.src.type() == "string" && @.src != "" && @.width.type() == "number" && @.width > 0 && @.height.type() == "number" && @.height > 0)'
    )
  ORDER BY b.isbn, s.published_at DESC, s.id;

CREATE VIEW public.story_map_request_status WITH (security_invoker = true) AS
  SELECT r.user_id, r.isbn, r.title, r.author, r.publisher, r.created_at, m.slug,
    CASE WHEN m.slug IS NOT NULL THEN 'ready'
         WHEN p.isbn IS NOT NULL THEN 'making'
         ELSE 'requested' END AS status
  FROM public.story_map_requests r
  LEFT JOIN public.live_story_maps m ON m.isbn = r.isbn
  LEFT JOIN public.story_map_productions p ON p.isbn = r.isbn;

CREATE OR REPLACE VIEW public.story_map_request_counts WITH (security_invoker = true) AS
  SELECT isbn, min(title) AS title, min(author) AS author, min(publisher) AS publisher,
         count(*) AS requests, max(created_at) AS last_requested_at, status, slug
  FROM public.story_map_request_status
  GROUP BY isbn, status, slug;
REVOKE ALL ON public.live_story_maps, public.story_map_request_status FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.live_story_maps, public.story_map_request_status TO service_role;

-- 신청과 공개가 동시에 일어날 때도 어느 한쪽이 상대방을 보도록 ISBN별로 직렬화한다.
CREATE FUNCTION public.check_story_map_request() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.isbn, 127));
  IF EXISTS (SELECT FROM public.live_story_maps WHERE isbn = NEW.isbn) THEN
    RAISE EXCEPTION 'map_already_published' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER check_story_map_request BEFORE INSERT ON public.story_map_requests
  FOR EACH ROW EXECUTE FUNCTION public.check_story_map_request();

-- 공개와 알림함 저장은 한 트랜잭션이다. 초안·그림 없는 글에는 알림을 보내지 않는다.
CREATE FUNCTION public.notify_story_map_ready() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  book_isbn text;
BEGIN
  SELECT isbn INTO book_isbn FROM public.global_books WHERE id = NEW.book_id;
  IF book_isbn IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(book_isbn, 127));
  IF NOT EXISTS (SELECT FROM public.live_story_maps WHERE isbn = book_isbn) THEN
    RETURN NEW;
  END IF;
  DELETE FROM public.story_map_productions WHERE isbn = book_isbn;
  WITH created AS (
    INSERT INTO public.notifications (user_id, actor_id, type, target_type, target_id, message)
    SELECT user_id, user_id, 'story_map_ready', 'global_book', NEW.book_id,
      '신청하신 『' || title || '』 인물관계도가 완성됐어요.'
    FROM public.story_map_requests
    WHERE isbn = book_isbn AND notified_at IS NULL
    RETURNING id, user_id
  )
  UPDATE public.story_map_requests r SET notified_at = now(), push_notification_id = c.id
  FROM created c WHERE r.user_id = c.user_id AND r.isbn = book_isbn;
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_story_map_ready
  AFTER INSERT OR UPDATE OF is_published, map_image, map_cards, book_id ON public.stories
  FOR EACH ROW WHEN (NEW.is_published AND NEW.book_id IS NOT NULL)
  EXECUTE FUNCTION public.notify_story_map_ready();

-- 공개 직후와 다음 날 크론이 겹쳐도 각 알림은 한 번만 가져간다.
CREATE FUNCTION public.claim_story_map_pushes(p_book_id uuid DEFAULT NULL)
RETURNS TABLE(id uuid, user_id uuid, actor_id uuid, type text, target_type text, target_id uuid, message text)
LANGUAGE sql SET search_path = '' AS $$
  WITH pending AS (
    SELECT r.push_notification_id
    FROM public.story_map_requests r
    JOIN public.notifications n ON n.id = r.push_notification_id
    JOIN public.live_story_maps m ON m.isbn = r.isbn
    WHERE n.type = 'story_map_ready' AND NOT n.is_read AND n.user_id = r.user_id
      AND n.target_id = m.book_id AND (p_book_id IS NULL OR n.target_id = p_book_id)
      AND r.notified_at >= now() - interval '24 hours'
    ORDER BY r.notified_at, r.user_id LIMIT 100 FOR UPDATE OF r SKIP LOCKED
  )
  UPDATE public.story_map_requests r SET push_notification_id = NULL
  FROM pending p JOIN public.notifications n ON n.id = p.push_notification_id
  WHERE r.push_notification_id = p.push_notification_id
  RETURNING n.id, n.user_id, n.actor_id, n.type, n.target_type, n.target_id, n.message;
$$;

REVOKE ALL ON FUNCTION public.notify_story_map_ready(), public.check_story_map_request(),
  public.claim_story_map_pushes(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_story_map_pushes(uuid) TO service_role;

COMMIT;
