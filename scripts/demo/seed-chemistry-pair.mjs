#!/usr/bin/env node
/**
 * 로컬 케미 확인용 — 상대 계정 + 이미 나온 분석 결과를 로컬 DB 에 심는다(2026-12-05).
 *
 * 왜: 케미 화면은 "서로 공개 완독(별점 포함) 5권 이상인 두 계정"이 있어야 열린다.
 * 로컬 DB 에는 내 테스트 계정 하나뿐이라 스크롤·다시 분석하기·공유 이미지를 볼 수 없었다.
 *
 * 사용법 (로컬 Supabase 만 — 운영·dev 주소면 멈춘다):
 *   node scripts/demo/seed-chemistry-pair.mjs --local
 *   node scripts/demo/seed-chemistry-pair.mjs --local --me 내이메일   (기본: apps/page0127/.env.local 의 LOCAL_TEST_LOGIN_EMAIL)
 *
 * 하는 일 (몇 번 돌려도 같은 결과):
 *   1) 상대 계정 chem_partner(@page0127.test)를 만들고, 승인된 카탈로그 책 6권을 공개 완독으로 넣는다.
 *   2) 내 계정에 공개 완독(별점) 책이 6권 미만이면 부족한 만큼만 채운다(이미 있는 책은 건드리지 않는다).
 *   3) 두 사람의 케미 분석 결과 1건을 넣는다 — AI 키 없이 결과 화면을 바로 본다.
 *      책을 넣은 시각보다 뒤라서 처음엔 "두 책장이 그대로예요"(버튼 숨김)가 보인다.
 *      확인: 내 서재에 완독 책을 하나 더 넣으면 → 다시 분석하기 버튼이 나타난다.
 *   접속: /chem_partner/compatibility
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { createClient } from '@supabase/supabase-js';

const args = process.argv.slice(2);
const getOption = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : null;
};
const fail = (step, error) => {
  console.error(`✗ ${step}:`, error?.message ?? error);
  process.exit(1);
};

if (!args.includes('--local')) {
  console.error('로컬 전용이에요. --local 을 붙여 주세요(supabase start 가 켜져 있어야 해요).');
  process.exit(1);
}

const raw = execSync('supabase status -o json', {
  stdio: ['ignore', 'pipe', 'ignore'],
}).toString();
const status = JSON.parse(raw.slice(raw.indexOf('{')));
if (!/^https?:\/\/(127\.0\.0\.1|localhost)/.test(status.API_URL)) {
  fail('주소 확인', `로컬이 아니에요: ${status.API_URL}`);
}

const readLocalEnv = () => {
  const file = path.resolve(process.cwd(), 'apps/page0127/.env.local');
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
      .map((l) => {
        const i = l.indexOf('=');
        return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')];
      })
  );
};
const myEmail = (getOption('--me') ?? readLocalEnv().LOCAL_TEST_LOGIN_EMAIL ?? '').toLowerCase();
if (!myEmail) fail('내 계정', 'LOCAL_TEST_LOGIN_EMAIL 이 없어요. --me 이메일 을 주세요.');

const supabase = createClient(status.API_URL, status.SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PARTNER_EMAIL = 'chem_partner@page0127.test';
const PARTNER_USERNAME = 'chem_partner';
const NEED = 6;

const findUser = async (email) => {
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) fail('사용자 조회', error);
    const found = data.users.find((u) => u.email?.toLowerCase() === email);
    if (found) return found.id;
    if (data.users.length < 200) return null;
  }
};

const me = await findUser(myEmail);
if (!me) fail('내 계정', `${myEmail} 계정이 로컬 DB 에 없어요. 먼저 로그인으로 한 번 만들어 주세요.`);

let partner = await findUser(PARTNER_EMAIL);
if (!partner) {
  const { data, error } = await supabase.auth.admin.createUser({
    email: PARTNER_EMAIL,
    email_confirm: true,
    user_metadata: { full_name: '케미 상대' },
  });
  if (error) fail('상대 계정 만들기', error);
  partner = data.user.id;
}
{
  const { error } = await supabase.from('profiles').upsert({
    id: partner,
    email: PARTNER_EMAIL,
    username: PARTNER_USERNAME,
    nickname: '케미 상대',
    bio: '로컬 케미 확인용 계정이에요.',
    onboarded_at: '2025-11-01T00:00:00Z',
    updated_at: new Date().toISOString(),
  });
  if (error) fail('상대 프로필', error);
}
console.log(`✓ 상대 계정 @${PARTNER_USERNAME} (${partner})`);

// 승인된 카탈로그 책 — books 트리거가 카탈로그에 없는 ISBN 으로 검수 대기 행을 만들지 않게
const { data: catalog, error: catalogError } = await supabase
  .from('global_books')
  .select('isbn, title, author, publisher, cover_image, category, spine_image, thickness_mm')
  .eq('review_status', 'approved')
  .not('cover_image', 'is', null)
  .limit(NEED * 3);
if (catalogError) fail('카탈로그 조회', catalogError);
if ((catalog?.length ?? 0) < NEED) fail('책 고르기', `승인된 카탈로그 책이 ${catalog?.length ?? 0}권뿐이에요.`);

const completedCount = async (userId) => {
  const { count, error } = await supabase
    .from('books')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'completed')
    .eq('is_public', true)
    .not('rating', 'is', null);
  if (error) fail('권수 세기', error);
  return count ?? 0;
};

const addBooks = async (userId, offset, label) => {
  const have = await completedCount(userId);
  const missing = Math.max(0, NEED - have);
  if (missing === 0) {
    console.log(`✓ ${label}: 이미 ${have}권 — 그대로 둠`);
    return;
  }
  const { data: owned } = await supabase.from('books').select('isbn').eq('user_id', userId);
  const ownedIsbns = new Set((owned ?? []).map((b) => b.isbn));
  const picks = [...catalog.slice(offset), ...catalog.slice(0, offset)]
    .filter((g) => !ownedIsbns.has(g.isbn))
    .slice(0, missing);
  const rows = picks.map((g, i) => ({
    user_id: userId,
    isbn: g.isbn,
    title: g.title,
    author: g.author,
    publisher: g.publisher,
    cover_image: g.cover_image,
    category: g.category,
    spine_image: g.spine_image,
    thickness_mm: g.thickness_mm,
    status: 'completed',
    start_date: `2026-0${i + 1}-01`,
    completed_date: `2026-0${i + 1}-20`,
    rating: [5, 4, 4, 3, 5, 4][i % 6],
    is_public: true,
    created_at: `2026-0${i + 1}-01T09:00:00Z`,
    updated_at: `2026-0${i + 1}-20T21:00:00Z`,
  }));
  const { error } = await supabase.from('books').insert(rows);
  if (error) fail(`${label} 책 넣기`, error);
  console.log(`✓ ${label}: ${rows.length}권 추가(총 ${have + rows.length}권)`);
};

await addBooks(partner, 0, '상대');
await addBooks(me, 2, '나');

// 분석 결과 — 정렬된 쌍(user_id_1 < user_id_2). 책보다 뒤 시각이라 "변화 없음" 상태로 시작한다
const [u1, u2] = me < partner ? [me, partner] : [partner, me];
const { error: delError } = await supabase
  .from('compatibility_analyses')
  .delete()
  .eq('user_id_1', u1)
  .eq('user_id_2', u2);
if (delError) fail('옛 분석 지우기', delError);

// 분석 API 와 같은 기준(완독 + 별점, 공개 여부 무관 — 상대 쪽은 어차피 공개 책뿐)으로 센 권수.
// 내 서재에 책이 6권보다 많아도 "분석 때의 권수"가 실제와 맞아야 '그대로예요'가 나온다(최대 30)
const analyzedCount = async (userId) => {
  const { count, error } = await supabase
    .from('books')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'completed')
    .not('rating', 'is', null);
  if (error) fail('분석 권수 세기', error);
  return Math.min(count ?? 0, 30);
};
const countMe = await analyzedCount(me);
const countPartner = await analyzedCount(partner);

const myPattern = '소설과 에세이를 오가며 천천히 읽는 편이에요.';
const partnerPattern = '인문과 자기계발까지 넓게 읽는 편이에요.';
const { data: inserted, error: insError } = await supabase.from('compatibility_analyses').insert({
  user_id_1: u1,
  user_id_2: u2,
  requested_by: me,
  compatibility_score: 66,
  compatibility_type: '서로의 책장이 궁금한 사이',
  compatibility_description:
    '두 분은 겹치는 책은 많지 않지만 좋아하는 결이 닮았어요. 따뜻하고 여운이 긴 이야기에 높은 점수를 주는 점이 인상적이에요.\n\n서로의 책장에서 낯선 책을 꺼내 읽으면 대화거리가 늘어날 거예요.',
  similarity_analysis: {
    // 16타입 확인용 — overlap|mood|field|pace 중 바꿔 가며 볼 수 있다
    match_kind: process.env.SEED_MATCH_KIND ?? 'mood',
    reading_patterns: me === u1
      ? { user1: myPattern, user2: partnerPattern }
      : { user1: partnerPattern, user2: myPattern },
    common_interests: ['한국 소설', '따뜻한 여운이 긴 이야기', '삶과 죽음에 대한 성찰'],
    differences: ['한쪽은 소설 위주, 한쪽은 인문·자기계발까지 넓게 읽어요.'],
    commonalities: ['잔잔하고 조용한 문장을 좋아해요.'],
  },
  analyzed_books_count_1: u1 === me ? countMe : countPartner,
  analyzed_books_count_2: u2 === me ? countMe : countPartner,
  analysis_model: 'seed',
  cost_in_cents: 0,
}).select('id').single();
if (insError) fail('분석 결과 넣기', insError);

// 서로에게 건네는 책 — 방향마다 한 권(각자의 책장에서). 화면의 "건네는 책" 섹션이 보이게 한다
const pickBook = async (userId) => {
  const { data, error } = await supabase
    .from('books')
    .select('isbn, title, author, publisher, cover_image, category')
    .eq('user_id', userId)
    .eq('status', 'completed')
    .eq('is_public', true)
    .not('cover_image', 'is', null)
    .limit(1);
  if (error) fail('추천 책 고르기', error);
  return data?.[0] ?? null;
};
const recs = [];
for (const [from, to, reason, order] of [
  [partner, me, '따뜻하고 여운이 긴 이야기를 좋아하는 나에게 잘 맞을 거예요.', 1],
  [me, partner, '내가 만점을 준 소설이에요. 조용한 문장 속에 깊은 울림이 있어서 잘 어울릴 거예요.', 2],
]) {
  const book = await pickBook(from);
  if (!book) continue;
  recs.push({
    compatibility_analysis_id: inserted.id,
    from_user_id: from,
    to_user_id: to,
    isbn: book.isbn,
    title: book.title,
    author: book.author,
    publisher: book.publisher,
    cover_image: book.cover_image,
    category: book.category,
    reason,
    display_order: order,
  });
}
if (recs.length > 0) {
  const { error: recError } = await supabase.from('mutual_recommendations').insert(recs);
  if (recError) fail('건네는 책 넣기', recError);
  console.log(`✓ 서로에게 건네는 책 ${recs.length}권`);
}
console.log('✓ 케미 분석 결과 66점');
console.log(`\n열기: http://localhost:3002/${PARTNER_USERNAME}/compatibility`);
console.log('확인: 맨 아래에 "그대로예요" 문구(버튼 없음) → 내 서재에 완독 책 1권 추가 → 버튼 등장');
