import { expect, it } from 'vitest';

import { initialRoomPanel } from './initialRoomPanel';

const owner = { hasSettings: true, canEditAvatar: true, roomAvatar: null };

it('시작하기에서 아바타를 고르지 않은 주인에게 선택창을 연다', () => {
  expect(initialRoomPanel(owner)).toEqual({ panel: 'settings', section: 'avatar' });
});

it('방문자, 체험 계정, 미리보기에서는 선택창을 열지 않는다', () => {
  expect(initialRoomPanel({ ...owner, visitorView: true }).panel).toBeNull();
  expect(initialRoomPanel({ ...owner, canEditAvatar: false }).panel).toBeNull();
  expect(initialRoomPanel({ ...owner, hasSettings: false }).panel).toBeNull();
});

it('저장된 설정을 불러오지 못한 경우 미선택으로 보지 않는다', () => {
  expect(initialRoomPanel({ ...owner, roomAvatar: undefined }).panel).toBeNull();
});

it.each(['woman', 'man'] as const)('%s 아바타를 저장한 뒤에는 다시 열지 않는다', (roomAvatar) => {
  expect(initialRoomPanel({ ...owner, roomAvatar }).panel).toBeNull();
});

it('아바타를 고르기 전에도 소품 바로가기를 유지한다', () => {
  const entry = { ...owner, openDecorOnLoad: true };
  expect(initialRoomPanel(entry)).toEqual({ panel: 'settings', section: 'decor' });
  expect(initialRoomPanel({ ...entry, hasSettings: false }).panel).toBe('decor');
});
