'use client';

import { useState, useTransition } from 'react';

import { Button } from '@repo/ui';

import { applyRoomStyleAction } from '../api/applyRoomStyleAction';
import {
  readRoomAvatarLook,
  type RoomAvatarLook,
} from '../model/roomAvatarLook';
import { type RoomDecor, setRoomTasteHidden } from '../model/roomDecor';
import { type RoomStyle } from '../model/roomStyle';
import {
  GrowingLibraryPreview,
  type GrowingLibraryPreviewProps,
} from './GrowingLibraryPreview';
import { LazyRoomDecorCatalog } from './LazyRoomDecorCatalog';
import { RoomAvatarLookControls } from './RoomAvatarLookControls';
import { RoomAvatarPicker } from './RoomAvatarPicker';
import { RoomStylePicker } from './RoomStylePicker';

import type { AvatarGender } from '../config/sceneAssets';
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
  onSaveAvatar?: (
    avatar: AvatarGender,
    look: RoomAvatarLook
  ) => Promise<SaveResult>;
  onSaveDecor: (decor: RoomDecor) => Promise<SaveResult>;
};

const SettingsFooter = ({
  dirty,
  pending,
  message,
  onCancel,
  onApply,
}: {
  dirty: boolean;
  pending: boolean;
  message?: string;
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
      disabled={!dirty || pending}
      onClick={onApply}
    >
      {pending ? '적용 중…' : '적용'}
    </Button>
  </div>
);

export const PersonalGrowingLibrary = ({
  room,
  savedStyle,
  openDecorOnLoad,
  canPreviewGrowth = false,
  onSaveAvatar,
  onSaveDecor,
}: Props) => {
  const [appliedStyle, setAppliedStyle] = useState<RoomStyle>();
  const [styleDraft, setStyleDraft] = useState<RoomStyle>();
  const [styleMessage, setStyleMessage] = useState('');
  const [savingStyle, startSavingStyle] = useTransition();
  const currentStyle = appliedStyle ?? savedStyle;
  const shownStyle = styleDraft ?? currentStyle;
  const cancelStyle = () => {
    setStyleDraft(undefined);
    setStyleMessage('');
  };
  const saveStyle = () => {
    if (!styleDraft || savingStyle) return;
    setStyleMessage('');
    startSavingStyle(async () => {
      try {
        const result = await applyRoomStyleAction(styleDraft);
        if (result.ok) {
          setAppliedStyle(styleDraft);
          setStyleDraft(undefined);
          setStyleMessage('스타일을 적용했어요.');
        } else setStyleMessage(result.message);
      } catch {
        setStyleMessage('스타일을 적용하지 못했어요. 다시 시도해 주세요.');
      }
    });
  };

  const [savedAvatar, setSavedAvatar] = useState<AvatarGender>();
  const [avatarDraft, setAvatarDraft] = useState<AvatarGender>();
  const [savedLook, setSavedLook] = useState<RoomAvatarLook>();
  const [lookDraft, setLookDraft] = useState<RoomAvatarLook>();
  const [avatarMessage, setAvatarMessage] = useState('');
  const [savingAvatar, startSavingAvatar] = useTransition();
  const currentAvatar = savedAvatar ?? room.roomAvatar;
  const shownAvatar = avatarDraft ?? currentAvatar;
  const look =
    lookDraft ?? savedLook ?? room.roomAvatarLook ?? readRoomAvatarLook();
  const cancelAvatar = () => {
    setAvatarDraft(undefined);
    setLookDraft(undefined);
    setAvatarMessage('');
  };
  const saveAvatar = (avatar: AvatarGender, initial = false) => {
    if (!onSaveAvatar || savingAvatar) return;
    setAvatarMessage('');
    if (initial) setAvatarDraft(avatar);
    startSavingAvatar(async () => {
      try {
        const result = await onSaveAvatar(avatar, look);
        if (result.ok) {
          setSavedAvatar(avatar);
          setSavedLook(look);
          cancelAvatar();
          if (!initial) setAvatarMessage('아바타를 적용했어요.');
        } else {
          if (initial) setAvatarDraft(undefined);
          setAvatarMessage(result.message);
        }
      } catch {
        if (initial) setAvatarDraft(undefined);
        setAvatarMessage('아바타를 적용하지 못했어요. 다시 시도해 주세요.');
      }
    });
  };
  const avatarSelection = onSaveAvatar
    ? {
        value: currentAvatar,
        pending: savingAvatar,
        error: avatarMessage,
        onSelect: (avatar: AvatarGender) => saveAvatar(avatar, true),
      }
    : undefined;

  const [decorDraft, setDecorDraft] = useState<RoomDecor>();
  const [savedDecor, setSavedDecor] = useState<RoomDecor>();
  const [savingDecor, startSavingDecor] = useTransition();
  const [decorMessage, setDecorMessage] = useState('');
  const [hideTasteError, setHideTasteError] = useState<{
    id: TasteId;
    message: string;
  } | null>(null);
  const shownDecor = decorDraft ?? savedDecor ?? room.roomDecor;
  const cancelDecor = () => {
    setDecorDraft(undefined);
    setDecorMessage('');
  };
  const saveDecor = () => {
    if (!decorDraft || savingDecor) return;
    setDecorMessage('');
    startSavingDecor(async () => {
      try {
        const result = await onSaveDecor(decorDraft);
        if (result.ok) {
          setSavedDecor(decorDraft);
          setDecorDraft(undefined);
          setDecorMessage('소품을 적용했어요.');
        } else setDecorMessage(result.message);
      } catch {
        setDecorMessage('소품을 적용하지 못했어요. 다시 시도해 주세요.');
      }
    });
  };

  const hideTaste = (id: TasteId, onHidden: () => void) => {
    if (savingDecor) return;
    const next = setRoomTasteHidden(savedDecor ?? room.roomDecor, id, true);
    setHideTasteError(null);
    startSavingDecor(async () => {
      try {
        const result = await onSaveDecor(next);
        if (!result.ok) {
          setHideTasteError({ id, message: result.message });
          return;
        }
        setSavedDecor(next);
        setDecorDraft(
          (current) => current && setRoomTasteHidden(current, id, true)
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
              disabled={savingStyle}
              onChange={(style) => {
                setStyleDraft(style === currentStyle ? undefined : style);
                setStyleMessage('');
              }}
            />
          </section>
        ),
        avatar: onSaveAvatar && (
          <div className='mx-auto w-full max-w-[550px] space-y-4 px-4 pb-4'>
            <RoomAvatarPicker
              value={shownAvatar}
              pending={savingAvatar}
              onSelect={(avatar) => {
                setAvatarDraft(avatar === currentAvatar ? undefined : avatar);
                setAvatarMessage('');
              }}
            />
            {shownAvatar && (
              <RoomAvatarLookControls
                avatar={shownAvatar}
                look={look}
                season={room.initialSeason}
                disabled={savingAvatar}
                onChange={(next) => {
                  setLookDraft(next);
                  setAvatarMessage('');
                }}
              />
            )}
          </div>
        ),
      }}
      roomSettingsFooters={{
        style: (
          <SettingsFooter
            dirty={Boolean(styleDraft)}
            pending={savingStyle}
            message={styleMessage}
            onCancel={cancelStyle}
            onApply={saveStyle}
          />
        ),
        avatar: (
          <SettingsFooter
            dirty={Boolean(avatarDraft || lookDraft)}
            pending={savingAvatar}
            message={avatarMessage}
            onCancel={cancelAvatar}
            onApply={() => shownAvatar && saveAvatar(shownAvatar)}
          />
        ),
        decor: (
          <SettingsFooter
            dirty={Boolean(decorDraft)}
            pending={savingDecor}
            message={decorMessage}
            onCancel={cancelDecor}
            onApply={saveDecor}
          />
        ),
      }}
      roomSettingsPending={savingStyle || savingAvatar || savingDecor}
      onCloseRoomSettings={() => {
        cancelStyle();
        cancelAvatar();
        cancelDecor();
      }}
      roomDecor={shownDecor}
      onHideTaste={hideTaste}
      hidingTaste={savingDecor}
      hideTasteError={hideTasteError}
      roomAvatar={shownAvatar}
      roomAvatarLook={look}
      avatarSelection={avatarSelection}
      openDecorOnLoad={openDecorOnLoad}
      decorCatalog={(previewGrowth) => (
        <LazyRoomDecorCatalog
          books={room.books}
          style={shownStyle}
          onPreviewGrowth={canPreviewGrowth ? previewGrowth : undefined}
          decor={shownDecor}
          onChange={(next) => {
            if (savingDecor) return;
            setDecorMessage('');
            setDecorDraft(next);
          }}
        />
      )}
    />
  );
};
