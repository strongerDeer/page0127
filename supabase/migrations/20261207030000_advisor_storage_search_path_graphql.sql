-- Supabase Advisor 경고 정리 ②③④ (2026-12-07, HJ 추천안 A 선택)
--
-- ② Public Bucket Allows Listing
--    공개 버킷 5개에 "누구나 SELECT" 정책이 있어 공개 키만으로 버킷 안 파일 이름 전체를 조회(list)할 수 있었다.
--    파일 이름에 가입자 UUID 가 들어 있다(profiles: avatars/{uid}_…, book-covers: manual/{uid}/…).
--    공개 버킷의 이미지 URL(/object/public/…)은 이 정책 없이도 열리므로 화면은 그대로다.
--    단, 프로필 사진 교체 때 사용자 세션으로 옛 파일을 remove() 하는데, DELETE 는 지울 행이 SELECT 로도
--    보여야 하므로 profiles 는 "본인 파일만 SELECT" 를 남긴다(조건은 "Users can delete own files" 와 같다).
--    관리자 업로드·삭제(배너·이야기·포스터·탈퇴 정리)는 관리자 키라 RLS 를 거치지 않는다.
--
-- ③ Function Search Path Mutable
--    public 스키마에서 search_path 가 고정되지 않은 함수에 search_path 를 고정한다.
--    본문은 그대로 두고 설정만 붙인다(ALTER FUNCTION). 확장 함수(unaccent 등)를 이름만으로 부르는 함수가
--    깨지지 않게 Supabase 기본 경로와 같은 public, extensions 로 둔다.
--    리포에 없는 함수(get_unread_notifications 등 대시보드에서 만든 것)까지 잡도록 이름을 적지 않고 카탈로그에서 찾는다.
--    확장이 만든 함수와 이 마이그레이션 실행 역할이 소유하지 않은 함수는 건너뛴다.
--
-- ④ Public Can See Object in GraphQL
--    앱은 GraphQL 을 쓰지 않는다(코드 검색 0곳). pg_graphql 을 끈다. 다시 켜려면 create extension pg_graphql;
--    권한이 없어 못 끄는 환경이면 알림만 남기고 나머지는 계속 적용한다.
begin;

-- ② ─────────────────────────────────────────────────────────────
drop policy if exists "Public Access" on storage.objects;
drop policy if exists "Public read for book covers" on storage.objects;
drop policy if exists "Public read for banner art" on storage.objects;
drop policy if exists "Public read for story images" on storage.objects;
drop policy if exists "Public read for book event posters" on storage.objects;

drop policy if exists "Users can read own profile files" on storage.objects;
create policy "Users can read own profile files" on storage.objects
  for select to authenticated using (
    bucket_id = 'profiles'
    and (storage.foldername(name))[1] = 'avatars'
    and ((select auth.uid()))::text = split_part(storage.filename(name), '_', 1)
  );

-- ③ ─────────────────────────────────────────────────────────────
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind in ('f', 'p')
      and pg_get_userbyid(p.proowner) = current_user
      and not exists (
        select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%'
      )
      and not exists (
        select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e'
      )
  loop
    execute format('alter function %s set search_path = public, extensions', f.sig);
  end loop;
end $$;

-- ④ ─────────────────────────────────────────────────────────────
do $$
begin
  drop extension if exists pg_graphql;
exception when insufficient_privilege or dependent_objects_still_exist then
  raise notice 'pg_graphql 을 끄지 못했어요(%) — 대시보드 Database → Extensions 에서 끄세요.', sqlerrm;
end $$;

commit;
