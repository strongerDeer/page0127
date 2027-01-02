import { getAdminUser } from '@/shared/lib/admin/assertAdmin';
import { isValidIsbn13 } from '@/shared/lib/isbn';

import { getRankingBooks } from '@/entities/story/api/getRankingBooks';
import { MAX_RANKING_ISBNS } from '@/entities/story/model/chartBlock';
import { STORY_KINDS } from '@/entities/story/model/paths';

import {
  changeStoryKind,
  deleteStory,
  saveStory,
  uploadStoryImage,
} from '@/features/admin-stories/api/storyActions';

import { sendPendingMapPushes } from '../../_helpers/storyMapPush';

import type { StoryImage } from '@/entities/story';
import type { StoryInput } from '@/features/admin-stories/model/storyForm';

// 다른 사이트의 폼 전송은 받지 않는다. 관리자 권한은 각 쓰기 함수가 assertAdmin으로 확인한다.
const isEditorRequest = (request: Request) => {
  const site = request.headers.get('sec-fetch-site');
  return (
    request.headers.get('x-story-editor') === '1' &&
    (!site || site === 'same-origin')
  );
};

const invalid = () =>
  Response.json(
    { ok: false, message: '글 편집 요청을 확인해 주세요.' },
    { status: 400 }
  );

const isImage = (value: unknown): value is StoryImage => {
  if (!value || typeof value !== 'object') return false;
  const image = value as Partial<StoryImage>;
  return (
    typeof image.src === 'string' &&
    typeof image.alt === 'string' &&
    typeof image.width === 'number' &&
    typeof image.height === 'number'
  );
};

// JSON 모양을 먼저 확인한다. 글의 길이, 그림 주소, 공개 조건 등은 validateStoryInput이 검사한다.
function isStoryInput(value: unknown): value is StoryInput {
  if (!value || typeof value !== 'object') return false;
  const input = value as Partial<StoryInput>;
  return (
    [
      input.slug,
      input.title,
      input.description,
      input.body,
      input.charactersText,
      input.coverPosition,
      input.kind,
    ].every((v) => typeof v === 'string') &&
    [input.id, input.isbn, input.bookId].every(
      (v) => v === undefined || (typeof v === 'string' && v.length > 0)
    ) &&
    (input.firstHeading == null || typeof input.firstHeading === 'string') &&
    typeof input.rating === 'number' &&
    typeof input.isPublished === 'boolean' &&
    (input.mapImage === null || isImage(input.mapImage)) &&
    (input.coverImage === null || isImage(input.coverImage)) &&
    (input.shareImage == null || isImage(input.shareImage)) &&
    Array.isArray(input.mapCards) &&
    input.mapCards.every(isImage)
  );
}

export async function GET(request: Request) {
  if (!isEditorRequest(request) || !(await getAdminUser()))
    return new Response(null, { status: 404 });
  const input = new URL(request.url).searchParams.get('rank-isbn');
  if (!input || input.length > MAX_RANKING_ISBNS * 14) return invalid();
  const isbns = [...new Set(input.split(','))].sort();
  if (isbns.length > MAX_RANKING_ISBNS || !isbns.every(isValidIsbn13))
    return invalid();
  return Response.json(await getRankingBooks(isbns));
}

export async function POST(request: Request) {
  if (!isEditorRequest(request)) return new Response(null, { status: 404 });
  const input: unknown = await request.json().catch(() => null);
  if (!isStoryInput(input)) return invalid();
  return Response.json(await saveStory(input, sendPendingMapPushes));
}

export async function PATCH(request: Request) {
  if (!isEditorRequest(request)) return new Response(null, { status: 404 });
  const input: unknown = await request.json().catch(() => null);
  if (!input || typeof input !== 'object') return invalid();
  const { id, previousKind, kind } = input as Record<string, unknown>;
  const previous = STORY_KINDS.find((value) => value === previousKind);
  const next = STORY_KINDS.find((value) => value === kind);
  if (typeof id !== 'string' || !previous || !next) return invalid();
  return Response.json(await changeStoryKind(id, previous, next));
}

export async function DELETE(request: Request) {
  if (!isEditorRequest(request)) return new Response(null, { status: 404 });
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return invalid();
  return Response.json(await deleteStory(id));
}

export async function PUT(request: Request) {
  if (!isEditorRequest(request)) return new Response(null, { status: 404 });
  const form = await request.formData().catch(() => null);
  if (!form) return invalid();
  return Response.json(await uploadStoryImage(form));
}
