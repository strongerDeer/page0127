-- 공용 도서(global_books) 쓰기는 서버만 — Supabase Advisor "RLS Policy Always True" 정리(2026-12-07)
--
-- 문제: "Allow authenticated insert" (with check (true)) 로 로그인한 누구나 REST 로 직접 INSERT 할 수 있었다.
-- 출처·검수 상태·제출자는 guard_catalog_submission 트리거가 이미 강제(manual·pending·본인)하므로
-- 공개 목록 오염은 없었지만, isbn 이 UNIQUE 라 **실제 서점 ISBN 을 먼저 검수 대기로 넣어 자리를
-- 차지**할 수 있었다(ISBN 선점). 그러면 그 뒤로 이 책을 담는 모든 사람이 검수 대기·비공개로 묶인다.
--
-- 고침:
--   1. 사용자(anon·authenticated)의 global_books INSERT 정책·권한을 없앤다.
--      서점 책은 원래 서버(관리자 키, ensureProviderCatalog)가 넣었고, 직접 등록도 이제
--      /api/books 가 서점 확인 후 관리자 키로 넣는다.
--   2. books 트리거(apply_book_catalog_review)의 "카탈로그가 없으면 직접 등록으로 만들기"를
--      사용자 요청에서는 manual: 가짜 ISBN 에만 허용한다. 이 트리거는 security definer 라
--      1번만으로는 books 를 REST 로 직접 넣는 길로 같은 선점이 가능했다.
--      - 앱의 정상 흐름은 항상 /api/books 가 카탈로그를 먼저 만든 뒤 books 를 넣으므로 영향 없음
--      - 서버(service_role)·마이그레이션(역할 없음)은 예전처럼 허용
--      - 기존 기록 수정(ISBN 그대로)은 예전처럼 허용 — 카탈로그가 지워진 옛 기록도 저장이 막히지 않게
begin;

drop policy if exists "Allow authenticated insert" on public.global_books;
revoke insert on public.global_books from anon, authenticated;

-- 20261101000100 의 함수와 같고, "카탈로그 없음" 분기 맨 앞에 사용자 요청 검사만 더한다.
create or replace function public.apply_book_catalog_review()
returns trigger language plpgsql security definer set search_path = '' as $$
declare g public.global_books;
begin
  select * into g from public.global_books where isbn = new.isbn;
  if not found then
    if coalesce(auth.role(), '') in ('anon', 'authenticated')
       and new.isbn not like 'manual:%'
       and (tg_op = 'INSERT' or new.isbn is distinct from old.isbn) then
      raise exception '도서 정보를 먼저 확인해 주세요.' using errcode = '23503';
    end if;
    insert into public.global_books(isbn,title,author,publisher,cover_image,source,submitted_by,review_status)
    values(new.isbn,new.title,new.author,new.publisher,new.cover_image,'manual',new.user_id,'pending')
    on conflict (isbn) do nothing;
    select * into g from public.global_books where isbn = new.isbn;
  end if;
  if pg_trigger_depth() > 1 and tg_op = 'UPDATE' then
    new.requested_public := old.requested_public;
  elsif tg_op = 'INSERT' then
    new.requested_public := new.is_public;
  elsif old.catalog_review_status <> 'approved' and new.requested_public is distinct from old.requested_public then
    new.requested_public := new.requested_public;
  elsif old.catalog_review_status = 'approved' or new.is_public is distinct from old.is_public then
    new.requested_public := new.is_public;
  else
    new.requested_public := old.requested_public;
  end if;
  new.catalog_review_status := g.review_status;
  new.source := g.source;
  -- 공용 서지 정보는 카탈로그를 기준으로 한다. 승인 ISBN에 다른 정보를 넣는 우회도 막는다.
  new.title := g.title; new.author := g.author; new.publisher := g.publisher;
  new.sub_title := g.sub_title; new.description := g.description;
  new.pub_date := g.pub_date; new.category := g.category;
  new.cover_image := g.cover_image; new.provider_item_id := g.provider_item_id;
  if g.source = 'manual' then new.spine_image := null; end if;
  if g.review_status <> 'approved' then new.is_public := false; end if;
  return new;
end;
$$;

commit;
