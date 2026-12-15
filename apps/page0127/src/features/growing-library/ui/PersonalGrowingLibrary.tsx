'use client';

import { useState, useTransition } from 'react';

import Link from 'next/link';

import { Button } from '@repo/ui';

import { applyRoomPersonalityAction } from '../api/applyRoomPersonalityAction';
import { applyRoomStyleAction } from '../api/applyRoomStyleAction';
import {
  readRoomAvatarLook,
  type RoomAvatarLook,
} from '../model/roomAvatarLook';
import { type RoomDecor, setRoomTasteHidden } from '../model/roomDecor';
import {
  type AppliedRoomPersonality,
  pendingRoomResults,
  type RoomPersonalityResult,
  roomPersonalityType,
  type RoomResultSource,
} from '../model/roomPersonalityResult';
import { type RoomStyle } from '../model/roomStyle';
import {
  GrowingLibraryPreview,
  type GrowingLibraryPreviewProps,
} from './GrowingLibraryPreview';
import { LazyRoomDecorCatalog } from './LazyRoomDecorCatalog';
import { RoomAvatarLookControls } from './RoomAvatarLookControls';
import { RoomAvatarPicker } from './RoomAvatarPicker';
import { RoomSelect } from './RoomSelect';
import { RoomStylePicker } from './RoomStylePicker';

import type { AvatarGender } from '../config/sceneAssets';
import type { TasteId } from '../model/tasteProps';


type Props = {
  room: Omit<
    GrowingLibraryPreviewProps,
    'ownerRoom' | 'personalityPreview' | 'visitorView'
  >;
  applied: AppliedRoomPersonality | null;
  savedStyle: RoomStyle;
  results: RoomPersonalityResult[];
  preferredSource?: RoomResultSource;
  openDecorOnLoad?: boolean;
  onSaveAvatar?: (
    avatar: AvatarGender
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  onSaveAvatarLook?: (
    look: RoomAvatarLook
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  onSaveDecor: (
    decor: RoomDecor
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
};

const SOURCE_LABEL: Record<RoomResultSource, string> = {
  test: '독서 성향 테스트',
  analysis: 'AI 독서 취향 분석',
};

export const PersonalGrowingLibrary = ({
  room,
  applied,
  savedStyle,
  results,
  preferredSource,
  openDecorOnLoad,
  onSaveAvatar,
  onSaveAvatarLook,
  onSaveDecor,
}: Props) => {
  const [selectedSource, setSelectedSource] = useState(preferredSource);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, startSaving] = useTransition();
  const [styleDraft, setStyleDraft] = useState<RoomStyle | null>(null);
  const [styleError, setStyleError] = useState('');
  const [savingStyle, startSavingStyle] = useTransition();
  const shownStyle = styleDraft ?? savedStyle;
  const [savedAvatar, setSavedAvatar] = useState<AvatarGender>();
  const [avatarDraft, setAvatarDraft] = useState<AvatarGender>();
  const [avatarError, setAvatarError] = useState('');
  const [savingAvatar, startSavingAvatar] = useTransition();
  const currentAvatar = savedAvatar ?? room.roomAvatar;
  const saveAvatar = (avatar: AvatarGender) => {
    if (!onSaveAvatar || savingAvatar || avatar === currentAvatar) return;
    setAvatarError('');
    setAvatarDraft(avatar);
    startSavingAvatar(async () => {
      try {
        const result = await onSaveAvatar(avatar);
        if (result.ok) setSavedAvatar(avatar);
        else setAvatarError(result.message);
      } catch {
        setAvatarError('아바타를 저장하지 못했어요. 다시 시도해 주세요.');
      } finally {
        setAvatarDraft(undefined);
      }
    });
  };
  const avatarSelection = onSaveAvatar
    ? {
        value: avatarDraft ?? currentAvatar,
        pending: savingAvatar,
        error: avatarError,
        onSelect: saveAvatar,
      }
    : undefined;

  const saveStyle = () => {
    if (shownStyle === savedStyle) return;
    setStyleError('');
    startSavingStyle(async () => {
      try {
        const result = await applyRoomStyleAction(shownStyle);
        if (result.ok) setStyleDraft(null);
        else setStyleError(result.message);
      } catch {
        setStyleError('스타일을 저장하지 못했어요. 다시 시도해 주세요.');
      }
    });
  };

  const [savedLook, setSavedLook] = useState<RoomAvatarLook>();
  const [lookDraft, setLookDraft] = useState<RoomAvatarLook>();
  const [lookMessage, setLookMessage] = useState('');
  const [savingLook, startSavingLook] = useTransition();
  const look =
    lookDraft ?? savedLook ?? room.roomAvatarLook ?? readRoomAvatarLook();

  const saveLook = () => {
    if (!onSaveAvatarLook || !lookDraft) return;
    startSavingLook(async () => {
      try {
        const result = await onSaveAvatarLook(lookDraft);
        if (result.ok) {
          setSavedLook(lookDraft);
          setLookDraft(undefined);
        }
        setLookMessage(result.ok ? '아바타를 저장했어요.' : result.message);
      } catch {
        setLookMessage('아바타를 저장하지 못했어요. 다시 시도해 주세요.');
      }
    });
  };

  const [decorDraft, setDecorDraft] = useState<RoomDecor | null>(null);
  const [savedDecor, setSavedDecor] = useState<RoomDecor | null>(null);
  const [savingDecor, startSavingDecor] = useTransition();
  const [decorMessage, setDecorMessage] = useState('');
  const [hideTasteError, setHideTasteError] = useState<{ id: TasteId; message: string } | null>(null);
  const shownDecor = decorDraft ?? savedDecor ?? room.roomDecor;

  const saveDecor = () => {
    if (!decorDraft) return;
    setDecorMessage('');
    startSavingDecor(async () => {
      try {
        const result = await onSaveDecor(decorDraft);
        if (result.ok) {
          setSavedDecor(decorDraft);
          setDecorDraft(null);
        }
        setDecorMessage(result.ok ? '소품 배치를 저장했어요.' : result.message);
      } catch {
        setDecorMessage('소품 배치를 저장하지 못했어요. 다시 시도해 주세요.');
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
        setDecorDraft((current) =>
          current ? setRoomTasteHidden(current, id, true) : null
        );
        onHidden();
      } catch {
        setHideTasteError({ id, message: '소품을 숨기지 못했어요. 다시 시도해 주세요.' });
      }
    });
  };

  const candidates = pendingRoomResults(results, applied, preferredSource);
  const candidate =
    candidates.find(({ source }) => source === selectedSource) ?? candidates[0];
  const preview = candidates.find(({ id }) => id === previewId);

  const apply = () => {
    if (!preview) return;
    setError('');
    startSaving(async () => {
      try {
        const result = await applyRoomPersonalityAction(
          preview.source,
          preview.id,
          preview.slug
        );
        if (result.ok) setPreviewId(null);
        else setError(result.message);
      } catch {
        setError('성향을 저장하지 못했어요. 다시 시도해 주세요.');
      }
    });
  };

  const avatarSettings = avatarSelection && (
    <div className='mx-auto mb-3 w-full max-w-[550px] px-4'>
      <div className='rounded-lg border border-line bg-card p-3 text-text-strong'>
        <RoomAvatarPicker {...avatarSelection} />
        {currentAvatar && onSaveAvatarLook && (
          <div className='mt-3 space-y-3 border-t border-line pt-3'>
            <RoomAvatarLookControls
              avatar={currentAvatar}
              look={look}
              season={room.initialSeason}
              disabled={savingLook}
              onChange={(next) => {
                setLookDraft(next);
                setLookMessage('');
              }}
            />
            <div className='flex flex-wrap items-center gap-2'>
              <Button
                type='button'
                size='sm'
                disabled={!lookDraft || savingLook}
                onClick={saveLook}
              >
                {savingLook ? '저장 중…' : '아바타 저장'}
              </Button>
              {lookDraft && (
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  disabled={savingLook}
                  onClick={() => setLookDraft(undefined)}
                >
                  변경 취소
                </Button>
              )}
            </div>
            {lookMessage && (
              <p role='status' className='text-xs text-text-body'>
                {lookMessage}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
  const personalitySettings = (
    <section
      aria-labelledby='room-personality-title'
      className='mx-auto mb-3 w-full max-w-[550px] px-4'
    >
      <div className='grid gap-3 rounded-lg border border-line bg-card p-4'>
        <div>
          <h2
            id='room-personality-title'
            className='text-sm font-semibold text-text-strong'
          >
            방에 적용한 독서 성향
          </h2>
          <p className='mt-1 text-sm text-text-body' aria-live='polite'>
            {roomPersonalityType(applied?.slug)?.name ?? '기본 서재'}
          </p>
        </div>

        {preview ? (
          <p
            role='status'
            className='rounded-md bg-accent px-3 py-2 text-sm text-text-strong'
          >
            미리보는 성향 · {preview.name}
          </p>
        ) : (
          candidate && (
            <div className='grid gap-1 text-sm'>
              {candidates.length > 1 ? (
                <label className='grid gap-1.5 text-text-body'>
                  미리볼 결과
                  <RoomSelect
                    className='min-h-10'
                    value={candidate.source}
                    onChange={(event) => {
                      setSelectedSource(
                        event.target.value === 'test' ? 'test' : 'analysis'
                      );
                      setError('');
                    }}
                  >
                    {candidates.map((item) => (
                      <option key={item.source} value={item.source}>
                        {SOURCE_LABEL[item.source]} · {item.name}
                      </option>
                    ))}
                  </RoomSelect>
                </label>
              ) : (
                <p className='text-text-body'>
                  {SOURCE_LABEL[candidate.source]} · {candidate.name}
                </p>
              )}
              {candidate.family && (
                <p className='text-text-subtle'>
                  이전 AI 분석의 ‘{candidate.family}’ 계열을 대표하는 방이에요.
                </p>
              )}
            </div>
          )
        )}

        {(preview || candidate) && (
          <div className='flex flex-wrap gap-2'>
            <Button
              type='button'
              size='sm'
              disabled={saving || savingStyle}
              onClick={
                preview
                  ? apply
                  : () => {
                      if (!candidate) return;
                      setError('');
                      setPreviewId(candidate.id);
                    }
              }
            >
              {saving
                ? '적용 중…'
                : preview
                  ? '이 성향 적용하기'
                  : '새 성향으로 꾸며보기'}
            </Button>
            {preview && (
              <Button
                type='button'
                size='sm'
                variant='outline'
                disabled={saving}
                onClick={() => {
                  setPreviewId(null);
                  setError('');
                }}
              >
                현재 방으로 돌아가기
              </Button>
            )}
          </div>
        )}

        {error && (
          <p role='alert' className='text-sm text-text-strong'>
            {error}
          </p>
        )}
        {results.length === 0 && (
          <p className='text-sm text-text-body'>
            <Link
              className='font-medium underline underline-offset-2'
              href='/taste-test'
            >
              독서 성향 테스트
            </Link>
            {' 또는 AI 분석을 마치면 성향에 어울리는 방을 볼 수 있어요.'}
          </p>
        )}
      </div>
    </section>
  );
  const styleSettings = (
    <section
      aria-labelledby='room-style-title'
      className='mx-auto mb-3 w-full max-w-[550px] px-4'
    >
      <div className='grid gap-2 rounded-lg border border-line bg-card p-3'>
        <h2
          id='room-style-title'
          className='text-sm font-semibold text-text-strong'
        >
          서재 스타일
        </h2>
        <RoomStylePicker
          value={shownStyle}
          disabled={savingStyle || saving}
          onChange={(style) => {
            setStyleDraft(style === savedStyle ? null : style);
            setStyleError('');
          }}
        />
        {shownStyle !== savedStyle && (
          <div className='flex flex-wrap gap-2'>
            <Button
              size='sm'
              type='button'
              disabled={savingStyle || saving}
              onClick={saveStyle}
            >
              {savingStyle ? '적용 중…' : '이 스타일 적용하기'}
            </Button>
            <Button
              size='sm'
              type='button'
              variant='outline'
              disabled={savingStyle}
              onClick={() => {
                setStyleDraft(null);
                setStyleError('');
              }}
            >
              스타일 미리보기 취소
            </Button>
          </div>
        )}
        {styleError && (
          <p role='alert' className='text-sm text-text-strong'>
            {styleError}
          </p>
        )}
      </div>
    </section>
  );

  return (
    <GrowingLibraryPreview
      {...room}
      visitorView={false}
      ownerRoom={{
        personality: preview?.slug ?? applied?.slug ?? null,
        style: shownStyle,
      }}
      roomSettings={{
        style: styleSettings,
        avatar: avatarSettings,
        personality: personalitySettings,
      }}
      roomDecor={shownDecor}
      onHideTaste={hideTaste}
      hidingTaste={savingDecor}
      hideTasteError={hideTasteError}
      roomAvatar={currentAvatar}
      roomAvatarLook={look}
      avatarSelection={avatarSelection}
      openSettingsOnLoad={Boolean(preferredSource)}
      openDecorOnLoad={openDecorOnLoad}
      decorCatalog={(previewGrowth) => (
        <LazyRoomDecorCatalog
          books={room.books}
          style={shownStyle}
          onPreviewGrowth={previewGrowth}
          decor={shownDecor}
          onChange={(next) => {
            if (savingDecor) return;
            setDecorMessage('');
            setDecorDraft(next);
          }}
          actions={
            <div className='sticky top-[122px] z-10 flex flex-wrap items-center gap-2 bg-card py-2'>
              <Button
                type='button'
                size='sm'
                onClick={saveDecor}
                disabled={!decorDraft || savingDecor}
              >
                {savingDecor ? '저장 중…' : '소품 배치 저장'}
              </Button>
              {decorDraft && (
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  disabled={savingDecor}
                  onClick={() => setDecorDraft(null)}
                >
                  변경 취소
                </Button>
              )}
              {!savingDecor && decorMessage && (
                <p role='status' className='text-xs text-text-body'>
                  {decorMessage}
                </p>
              )}
            </div>
          }
        />
      )}
    />
  );
};
