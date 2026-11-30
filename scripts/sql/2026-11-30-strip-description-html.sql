-- 책 소개(description)·목차(toc)에 남은 HTML 태그·엔티티 정리 (2026-11-30, 한 번만 실행)
--
-- 왜: YES24 가 책 소개를 `<b>…</b>`·`<br>` 가 든 HTML 로 보내는데 그대로 저장해서
-- 책 소개 화면에 태그가 글자로 보였다. 앞으로 들어오는 책은 앱 코드(htmlToPlainText,
-- apps/page0127/src/shared/lib/htmlEntities.ts)가 저장 전에 정제한다. 이 스크립트는
-- 이미 저장된 행을 같은 규칙으로 한 번 정리한다.
--
-- 왜 마이그레이션이 아닌가: 스키마는 그대로고 데이터 몇십 행만 고친다. 마이그레이션으로 만들면
-- EXPECTED_MIGRATION_VERSION 을 올려야 해서 db push 전 배포 시 /api/health 가 503 이 된다.
--
-- 실행: Supabase SQL 에디터에서 dev → 운영 순으로 이 파일 전체를 한 번에 실행.
-- 마지막 SELECT 의 숫자가 모두 0 이면 끝. (소개 글에 `&lt;b&gt;` 처럼 꺾쇠를 글자로 쓴 경우는
-- 디코드 뒤 `<b>` 글자로 남아 1 이상이 나올 수 있다 — 그건 정상)

begin;

-- htmlToPlainText 와 같은 순서: 줄 태그→줄바꿈, 나머지 태그 삭제, (그 뒤에) 엔티티 디코드, 빈 줄 정리
create or replace function pg_temp.html_to_plain(src text) returns text
language plpgsql immutable as $$
declare
  t text := src;
  m text[];
  n int;
begin
  if t is null then return null; end if;
  t := replace(t, E'\r\n', E'\n');
  t := replace(t, E'\r', E'\n');
  t := regexp_replace(t, '<br\s*/?>', E'\n', 'gi');
  t := regexp_replace(t, '</(p|div|li|h[1-6])\s*>', E'\n', 'gi');
  t := regexp_replace(t, '</?[a-zA-Z][^<>]*>', '', 'g');

  -- 숫자 엔티티(&#8220; / &#x201C;)
  loop
    m := regexp_match(t, '&#([xX][0-9a-fA-F]+|[0-9]+);');
    exit when m is null;
    if left(m[1], 1) in ('x', 'X') then
      n := ('x' || lpad(substr(m[1], 2), 8, '0'))::bit(32)::int;
    else
      n := m[1]::int;
    end if;
    t := replace(t, '&#' || m[1] || ';',
                 case when n between 1 and 1114111 then chr(n) else '' end);
  end loop;

  t := replace(t, '&lt;', '<');
  t := replace(t, '&gt;', '>');
  t := replace(t, '&quot;', '"');
  t := replace(t, '&apos;', '''');
  t := replace(t, '&nbsp;', ' ');
  t := replace(t, '&amp;', '&');  -- 마지막: &amp;lt; 가 두 번 풀리지 않게

  t := regexp_replace(t, '[ \t]+\n', E'\n', 'g');
  t := regexp_replace(t, '\n{3,}', E'\n\n', 'g');
  return btrim(t, E' \t\n');
end;
$$;

update public.global_books
   set description = pg_temp.html_to_plain(description)
 where description ~ '<[a-zA-Z/][^>]*>' or description ~ '&[#a-zA-Z0-9]+;';

update public.books
   set description = pg_temp.html_to_plain(description)
 where description ~ '<[a-zA-Z/][^>]*>' or description ~ '&[#a-zA-Z0-9]+;';

update public.books
   set toc = pg_temp.html_to_plain(toc)
 where toc ~ '<[a-zA-Z/][^>]*>' or toc ~ '&[#a-zA-Z0-9]+;';

commit;

-- 확인: 모두 0 이면 끝
select 'global_books' as t,
  count(*) filter (where description ~ '<[a-zA-Z/][^>]*>') as tag_rows,
  count(*) filter (where description ~ '&[#a-zA-Z0-9]+;') as entity_rows
from public.global_books
union all
select 'books',
  count(*) filter (where description ~ '<[a-zA-Z/][^>]*>' or toc ~ '<[a-zA-Z/][^>]*>'),
  count(*) filter (where description ~ '&[#a-zA-Z0-9]+;' or toc ~ '&[#a-zA-Z0-9]+;')
from public.books;
