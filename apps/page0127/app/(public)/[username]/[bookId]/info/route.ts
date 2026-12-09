import { NextResponse } from 'next/server';

import { createAnonClient } from '@/shared/config/supabase/anon';

import { getCatalogBookId } from '@/entities/book/api/getCatalogBookId';

type RouteContext = { params: Promise<{ username: string; bookId: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /[username]/[bookId]/info — 남의 서재에서 책을 눌렀을 때 가는 길(2026-12-09 HJ D안).
 *
 * 방문자에게 서재 책 상세는 "얇은 책 정보 페이지"였다(보이는 건 별점·완독일·한줄평뿐).
 * 그래서 방문자는 책 정보 페이지(/books/info/[id])로 보내고, 맨 위에 이 사람의 기록 카드를 붙인다.
 * 카드가 누구의 어떤 기록인지 알 수 있게 ?from=아이디&rec=기록id 를 달아 보낸다.
 *
 * 왜 서재 목록에서 바로 /books/info 링크를 만들지 않나:
 * 서재엔 책이 수백 권이라 ISBN → 책 정보 id 를 미리 다 찾으면 서재가 느려진다. 누른 한 권만 여기서 찾는다.
 *
 * 왜 /[username]/[bookId] 페이지 자체를 돌려보내지 않나:
 * 카톡 등으로 퍼진 기록 링크는 한줄평 미리보기(OG)가 그 주소에 걸려 있다 → 그 주소는 그대로 둔다.
 *
 * 책 정보 페이지가 없는 책(직접 등록·미승인)이나 비공개 기록은 지금 기록 페이지로 돌려보낸다
 * (거기서 공개 여부·주인 여부를 원래대로 판단한다).
 */
export async function GET(request: Request, { params }: RouteContext) {
  const { username, bookId } = await params;
  const recordPath = `/${encodeURIComponent(username)}/${encodeURIComponent(bookId)}`;
  const fallback = NextResponse.redirect(new URL(recordPath, request.url));

  if (!UUID.test(bookId)) return fallback;

  const supabase = createAnonClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle();
  if (!profile) return fallback;

  const { data: book } = await supabase
    .from('books')
    .select('isbn')
    .eq('id', bookId)
    .eq('user_id', profile.id)
    .eq('is_public', true)
    .maybeSingle();

  const catalogId = await getCatalogBookId(book?.isbn);
  if (!catalogId) return fallback;

  const target = new URL(`/books/info/${catalogId}`, request.url);
  target.searchParams.set('from', username);
  target.searchParams.set('rec', bookId);
  return NextResponse.redirect(target);
}
