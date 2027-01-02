'use client';

import { useOptimistic, useRef, useState, useTransition } from 'react';

import { Button } from '@repo/ui';
import { toast } from 'sonner';

import { readRoomAvatarLook } from '../model/roomAvatarLook';
import { setRoomTasteHidden, type ShelfOrder } from '../model/roomDecor';
import { type RoomStyle } from '../model/roomStyle';
import {
  GrowingLibraryPreview,
  type GrowingLibraryPreviewProps,
} from './GrowingLibraryPreview';
import { LazyRoomDecorCatalog } from './LazyRoomDecorCatalog';
import { RoomAvatarLookControls } from './RoomAvatarLookControls';
import { RoomAvatarPicker } from './RoomAvatarPicker';
import { RoomStylePicker } from './RoomStylePicker';

import type { RoomSettingsChanges } from '../model/roomAppearance';
import type { TasteId } from '../model/tasteProps';

type SaveResult = { ok: true } | { ok: false; message: string };

type Props = {
  room: Omit<
    GrowingLibraryPreviewProps,
    'ownerRoom' | 'personalityPreview' | 'visitorView'
  >;
  savedStyle: RoomStyle;
  openDecorOnLoad?: boolean;
  canPreviewGrowth?: boolean;
  canEditAvatar: boolean;
  onSaveSettings: (changes: RoomSettingsChanges) => Promise<SaveResult>;
};

const SettingsFooter = ({
  dirty,
  pending,
  message,
  retry,
  onCancel,
  onApply,
}: {
  dirty: boolean;
  pending: boolean;
  message?: string;
  retry: boolean;
  onCancel: () => void;
  onApply: () => void;
}) => (
  <div className='flex flex-wrap items-center justify-end gap-2'>
    {message && (
      <p role='status' className='mr-auto text-xs text-text-body'>
        {message}
      </p>
    )}
    <Button
      type='button'
      variant='outline'
      className='min-h-11'
      disabled={!dirty || pending}
      onClick={onCancel}
    >
      취소
    </Button>
    <Button
      type='button'
      className='min-h-11'
      disabled={(!dirty && !retry) || pending}
      onClick={onApply}
    >
      {pending ? '적용 중…' : retry ? '사진 재시도' : '적용'}
    </Button>
  </div>
);

export const PersonalGrowingLibrary = ({
  room,
  savedStyle,
  openDecorOnLoad,
  canPreviewGrowth = false,
  canEditAvatar,
  onSaveSettings,
}: Props) => {
  const [saved, setSaved] = useState<RoomSettingsChanges>({});
  const [draft, setDraft] = useState<RoomSettingsChanges>({});
  const [message, setMessage] = useState('');
  const applying = useRef(false);
  const photoRef = useRef<(() => Promise<boolean | 'stale'>) | null>(null);
  const [retryPhoto, setRetryPhoto] = useState(false);
  const [pending, startSaving] = useTransition();
  const currentStyle = saved.style ?? savedStyle;
  const shownStyle = draft.style ?? currentStyle;
  const currentAvatar = saved.avatar?.gender ?? room.roomAvatar;
  const shownAvatar = draft.avatar?.gender ?? currentAvatar;
  const currentLook = saved.avatar?.look ?? room.roomAvatarLook ?? readRoomAvatarLook();
  const look = draft.avatar?.look ?? currentLook;
  const decor = draft.decor ?? saved.decor ?? room.roomDecor;
  const [order, showOrder] = useOptimistic(saved.shelfOrder ?? room.roomDecor?.shelfOrder);
  const shownDecor = order && order !== decor?.shelfOrder
    ? { ...(decor ?? { choices: {}, shelf: null }), shelfOrder: order }
    : decor;
  const saveOrder = (shelfOrder: ShelfOrder) => {
    if (pending) return;
    startSaving(async () => {
      showOrder(shelfOrder);
      try {
        const result = await onSaveSettings({ shelfOrder });
        if (!result.ok) {
          toast.error(result.message);
          return;
        }
        setSaved((previous) => ({ ...previous, shelfOrder }));
      } catch {
        toast.error('책장 정렬을 저장하지 못했어요. 다시 시도해 주세요.');
      }
    });
  };
  const dirty = Boolean(draft.style || draft.avatar || draft.decor);
  const change = (changes: RoomSettingsChanges) => {
    if (pending) return;
    setRetryPhoto(false);
    setMessage('');
    setDraft((previous) => ({ ...previous, ...changes }));
  };
  const cancelSettings = () => {
    setRetryPhoto(false);
    setDraft({});
    setMessage('');
  };
  const saveSettings = () => {
    if ((!dirty && !retryPhoto) || pending || applying.current) return;
    applying.current = true;
    setMessage('');
    startSaving(async () => {
      try {
        if (dirty) {
          const changes: RoomSettingsChanges = {};
          if (draft.style) changes.style = draft.style;
          if (draft.avatar) changes.avatar = draft.avatar;
          if (draft.decor) changes.decor = draft.decor;
          const result = await onSaveSettings(changes);
          if (!result.ok) {
            setMessage(result.message);
            return;
          }
          setSaved((previous) => ({ ...previous, ...changes }));
          setDraft({});
        }
        if (!room.roomSnapshot) {
          setMessage('서재에 적용했어요.');
          return;
        }
        setMessage('저장했어요. 대표 사진을 바꾸고 있어요…');
        const ok = await photoRef.current?.();
        if (ok === 'stale') {
          setRetryPhoto(false);
          setMessage('다른 창에서 서재가 바뀌었어요. 새로고침해 최신 방을 확인해 주세요.');
          return;
        }
        setRetryPhoto(!ok);
        setMessage(ok
          ? '서재와 대표 사진에 적용했어요.'
          : '서재는 저장됐지만 대표 사진을 바꾸지 못했어요.');
      } catch {
        setMessage('서재를 저장하지 못했어요. 다시 적용해 주세요.');
      } finally {
        applying.current = false;
      }
    });
  };

  const [hideTasteError, setHideTasteError] = useState<{
    id: TasteId;
    message: string;
  } | null>(null);

  const hideTaste = (id: TasteId, onHidden: () => void) => {
    if (pending) return;
    const next = setRoomTasteHidden(saved.decor ?? room.roomDecor, id, true);
    setHideTasteError(null);
    startSaving(async () => {
      try {
        const result = await onSaveSettings({ decor: next });
        if (!result.ok) {
          setHideTasteError({ id, message: result.message });
          return;
        }
        setSaved((previous) => ({ ...previous, decor: next }));
        setDraft((previous) => previous.decor
          ? { ...previous, decor: setRoomTasteHidden(previous.decor, id, true) }
          : previous
        );
        onHidden();
      } catch {
        setHideTasteError({
          id,
          message: '소품을 빼지 못했어요. 다시 시도해 주세요.',
        });
      }
    });
  };

  return (
    <GrowingLibraryPreview
      {...room}
      visitorView={false}
      ownerRoom={{ personality: null, style: shownStyle }}
      roomSettings={{
        style: (
          <section
            aria-label='스타일'
            className='mx-auto w-full max-w-[550px] px-4 pb-4'
          >
            <RoomStylePicker
              value={shownStyle}
              disabled={pending}
              onChange={(style) => {
                change({ style: style === currentStyle ? undefined : style });
              }}
            />
          </section>
        ),
        avatar: canEditAvatar && (
          <div className='mx-auto w-full max-w-[550px] space-y-4 px-4 pb-4'>
            <RoomAvatarPicker
              value={shownAvatar}
              pending={pending}
              onSelect={(avatar) => {
                change({
                  avatar: avatar === currentAvatar && look === currentLook
                    ? undefined
                    : { gender: avatar, look },
                });
              }}
            />
            {shownAvatar && (
              <RoomAvatarLookControls
                avatar={shownAvatar}
                look={look}
                season={room.initialSeason}
                disabled={pending}
                onChange={(next) => {
                  change({ avatar: { gender: shownAvatar, look: next } });
                }}
              />
            )}
          </div>
        ),
      }}
      photoRef={photoRef}
      roomSettingsFooter={
        <SettingsFooter
          dirty={dirty}
          pending={pending}
          message={message}
          onCancel={cancelSettings}
          retry={retryPhoto}
          onApply={saveSettings}
        />
      }
      roomSettingsPending={pending}
      onCloseRoomSettings={cancelSettings}
      roomDecor={shownDecor}
      onShelfOrderChange={canEditAvatar ? saveOrder : undefined}
      onHideTaste={hideTaste}
      hidingTaste={pending}
      hideTasteError={hideTasteError}
      roomAvatar={shownAvatar}
      roomAvatarLook={look}
      openDecorOnLoad={openDecorOnLoad}
      decorCatalog={(previewGrowth, placedTastes) => (
        <LazyRoomDecorCatalog
          books={room.books}
          placedTastes={placedTastes}
          style={shownStyle}
          onPreviewGrowth={canPreviewGrowth ? previewGrowth : undefined}
          decor={shownDecor}
          onChange={(next) => change({ decor: next })}
        />
      )}
    />
  );
};
