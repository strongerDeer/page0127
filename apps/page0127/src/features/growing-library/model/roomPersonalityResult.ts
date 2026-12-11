import {
  ROOM_PERSONALITY_GROUPS,
  type RoomPersonality,
} from './roomPersonality';

export const ROOM_PERSONALITY_METADATA_KEY = 'growing_library_personality';

export type RoomResultSource = 'test' | 'analysis';

export type RoomPersonalityResult = {
  id: string;
  source: RoomResultSource;
  slug: RoomPersonality;
  name: string;
  createdAt: string;
  family?: string;
};

export type AppliedRoomPersonality = {
  slug: RoomPersonality;
  appliedAt: string;
};

const types = ROOM_PERSONALITY_GROUPS.flatMap((group) => group.types);

export const roomPersonalityType = (value: unknown) =>
  types.find(({ id }) => id === value);

export const readAppliedRoomPersonality = (
  value: unknown
): AppliedRoomPersonality | null => {
  if (
    !value ||
    typeof value !== 'object' ||
    !('slug' in value) ||
    !('appliedAt' in value)
  )
    return null;
  const type = roomPersonalityType(value.slug);
  if (
    !type ||
    typeof value.appliedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.appliedAt))
  )
    return null;
  return { slug: type.id, appliedAt: value.appliedAt };
};

export const analysisRoomPersonality = (name: string) => {
  const exact = types.find((type) => type.name === name);
  if (exact) return exact;

  // 계열만 남긴 예전 분석은 결과 화면과 같은 규칙으로 계열의 첫 타입을 쓴다.
  const group = ROOM_PERSONALITY_GROUPS.find((group) => group.name === name);
  return group?.types[0] && { ...group.types[0], family: group.name };
};

export const isRoomResultSource = (value: unknown): value is RoomResultSource =>
  value === 'test' || value === 'analysis';

export const pendingRoomResults = (
  results: readonly RoomPersonalityResult[],
  applied: AppliedRoomPersonality | null,
  preferredSource?: RoomResultSource
) =>
  results
    .filter(
      ({ source, slug, createdAt }) =>
        !applied ||
        (slug !== applied.slug &&
          (source === preferredSource ||
            Date.parse(createdAt) > Date.parse(applied.appliedAt)))
    )
    .sort(
      (a, b) =>
        Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
        a.source.localeCompare(b.source)
    );
