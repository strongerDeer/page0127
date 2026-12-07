import { createClient } from '@/shared/config/supabase/server';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import {
  type CompatibilityStoryBook,
  CompatibilityStoryCard,
} from '@/shared/lib/og/CompatibilityStoryCard';
import { loadCover } from '@/shared/lib/og/coverFit';
import { loadAvatarSrc } from '@/shared/lib/og/loadImage';
import { PRIVATE_IMAGE_CACHE_CONTROL, renderOg } from '@/shared/lib/og/render';
import { STORY_SIZE } from '@/shared/lib/og/theme';

import { normalizeCompatibilityWording } from '@/entities/compatibility/lib/normalizeCompatibilityWording';
import { replaceUserLabels } from '@/entities/compatibility/lib/replaceUserLabels';
import {
  getCompatibilityMatchType,
  getCompatibilityTypeByScore,
} from '@/entities/compatibility/model/compatibilityTypes';
import { pickShareableRecommendations } from '@/entities/compatibility/model/storyRecommendations';
import { getProfileByUsername } from '@/entities/profile/api/getProfileByUsername';
import { PROFILE_PUBLIC_COLUMNS } from '@/entities/profile/api/profileColumns';
import { toDisplayName } from '@/entities/profile/model/displayName';

import type {
  CompatibilityAnalysis,
  MutualRecommendation,
} from '@/entities/compatibility/types';

// 독서 케미 스토리 이미지 (1080×1920) — 케미 결과 화면의 공유 버튼이 받아 간다.
//
// 케미는 "나"와 상대의 쌍이라 부르는 사람(쿠키)에 따라 그림이 다르다. compatibility_analyses
// RLS 도 두 사람에게만 열려 있다. 그래서 CDN 캐시에 올리지 않는다(PRIVATE_IMAGE_CACHE_CONTROL).
// 왼쪽이 나, 오른쪽이 상대 — 공유하는 사람이 주인공이다.
//
// runtime 을 지정하지 않는다 = Node.js 런타임 (story-image 와 같은 이유).

type Context = { params: Promise<{ username: string }> };

const privateResponse = (body: string, status: number) =>
  new Response(body, {
    status,
    headers: { 'Cache-Control': PRIVATE_IMAGE_CACHE_CONTROL },
  });

export const GET = async (_request: Request, { params }: Context) => {
  const { username } = await params;

  try {
    const [user, target] = await Promise.all([
      getCurrentUser(),
      getProfileByUsername(username),
    ]);
    if (!user) return privateResponse('로그인 필요', 401);
    if (!target || target.id === user.id) {
      return privateResponse('없는 독서 궁합', 404);
    }

    // 정렬된 쌍 — DB 제약(user_id_1 < user_id_2)·케미 화면(page.tsx)과 같은 기준
    const [userId1, userId2] =
      user.id < target.id ? [user.id, target.id] : [target.id, user.id];

    const supabase = await createClient();
    const [{ data: analysis }, { data: me }] = await Promise.all([
      supabase
        .from('compatibility_analyses')
        .select('id, compatibility_score, similarity_analysis')
        .eq('user_id_1', userId1)
        .eq('user_id_2', userId2)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle<
          Pick<
            CompatibilityAnalysis,
            'id' | 'compatibility_score' | 'similarity_analysis'
          >
        >(),
      supabase
        .from('profiles')
        .select(PROFILE_PUBLIC_COLUMNS)
        .eq('id', user.id)
        .maybeSingle(),
    ]);
    // 아직 분석하지 않았으면 그릴 것이 없다 — 화면도 결과가 있을 때만 공유 버튼을 그린다
    if (!analysis || !me) return privateResponse('없는 독서 궁합', 404);

    // 타입 이름·설명은 점수 구간에서 다시 고른다 — 화면(CompatibilityView)과 같은 출처
    const matchType = getCompatibilityMatchType(
      analysis.compatibility_score,
      analysis.similarity_analysis?.match_kind
    );
    const scoreBand = getCompatibilityTypeByScore(analysis.compatibility_score);
    // 16타입(결 정보가 있는 새 결과)이면 그 이름·문장, 옛 결과는 5구간 — 화면과 같은 규칙
    const band = matchType ?? scoreBand;
    const myName = toDisplayName(me);
    const targetName = toDisplayName(target);

    // AI 문장 속 익명 라벨(user1/user2) → 이름. 이미지는 남에게 보이니 "나" 대신 둘 다 이름으로
    const isMeFirst = user.id === userId1;
    const label = (text: string) =>
      replaceUserLabels(normalizeCompatibilityWording(text), {
        first: `${isMeFirst ? myName : targetName}님`,
        second: `${isMeFirst ? targetName : myName}님`,
      });

    // 서로에게 건네는 책 — 방향마다 한 권. 지금도 공개인 책만(내 비공개 책도 분석엔 쓰이므로 여기서 거른다)
    const { data: recommendations } = await supabase
      .from('mutual_recommendations')
      .select('from_user_id, to_user_id, isbn, title, cover_image, reason')
      .eq('compatibility_analysis_id', analysis.id)
      .order('display_order');
    const recs = (recommendations ?? []) as Pick<
      MutualRecommendation,
      | 'from_user_id'
      | 'to_user_id'
      | 'isbn'
      | 'title'
      | 'cover_image'
      | 'reason'
    >[];
    const { data: publicBooks } =
      recs.length > 0
        ? await supabase
            .from('books')
            .select('user_id, isbn, title')
            .in('user_id', [user.id, target.id])
            .eq('is_public', true)
            .in(
              'title',
              recs.map((rec) => rec.title)
            )
        : { data: [] };
    const picked = pickShareableRecommendations(recs, publicBooks ?? [], [
      // 받는 사람이 나인 책 먼저 — "상대 → 나", 그다음 "나 → 상대"
      { from: target.id, to: user.id },
      { from: user.id, to: target.id },
    ]);
    const covers = await Promise.all(
      picked.map((rec) => loadCover(rec.cover_image))
    );
    const nameOf = (id: string) => (id === user.id ? myName : targetName);
    const books: CompatibilityStoryBook[] = picked.map((rec, i) => ({
      fromName: nameOf(rec.from_user_id),
      // 부제(' - ' 뒤)는 뗀다 — 다른 스토리 이미지와 같은 규칙
      title: rec.title.split(' - ')[0],
      cover: covers[i],
      reason: label(rec.reason),
    }));

    // 두 사람 사진을 함께 받는다 — WebP·죽은 주소면 null(이름 첫 글자), loadAvatarSrc 주석
    const [myPhoto, targetPhoto] = await Promise.all([
      loadAvatarSrc(me.photo_url),
      loadAvatarSrc(target.photo_url),
    ]);
    return renderOg(
      <CompatibilityStoryCard
        me={{ name: myName, photoUrl: myPhoto }}
        target={{ name: targetName, photoUrl: targetPhoto }}
        score={analysis.compatibility_score}
        typeName={band.name}
        tagline={band.tagline}
        interests={(analysis.similarity_analysis?.common_interests ?? []).map(
          label
        )}
        books={books}
      />,
      STORY_SIZE,
      PRIVATE_IMAGE_CACHE_CONTROL
    );
  } catch (error) {
    console.error('케미 스토리 이미지 조회 실패:', error);
    return privateResponse('조회 실패', 500);
  }
};
