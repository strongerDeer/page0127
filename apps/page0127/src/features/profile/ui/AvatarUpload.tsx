'use client';

import { useRef, useState } from 'react';

import Image from 'next/image';

import { Button, isPreOptimizedImageSrc } from '@repo/ui';
import { toast } from 'sonner';

import {
  MAX_PROFILE_IMAGE_BYTES,
  MAX_PROFILE_IMAGE_LABEL,
} from '@/shared/lib/profileStorage';
import { resizeAvatarFile } from '@/shared/lib/resizeAvatar';

/** 저장할 프로필 사진 최대 변(px) — handleFileChange 2단계 주석 참고 */
const AVATAR_UPLOAD_MAX_EDGE = 256;

type AvatarUploadProps = {
  currentPhotoUrl: string | null;
  onFileSelect: (file: File | null) => void;
};

/**
 * 프로필 이미지 업로드 컴포넌트
 *
 * 학습 포인트:
 * - File 객체를 상태로 관리
 * - FileReader로 이미지 미리보기 생성
 * - 실제 업로드는 폼 제출 시 부모 컴포넌트에서 처리
 */
export const AvatarUpload = ({
  currentPhotoUrl,
  onFileSelect,
}: AvatarUploadProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 학습 포인트: 미사용 변수는 언더스코어(_)로 시작해서 lint 경고 방지
  // 또는 필요없다면 완전히 제거
  const [_selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentPhotoUrl);

  // 파일 선택 버튼 클릭
  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  // 파일 선택 핸들러
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 1. 파일 유효성 검사
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!validTypes.includes(file.type)) {
      toast.error('JPG, PNG, WEBP, GIF 형식의 이미지만 올릴 수 있어요.');
      return;
    }

    if (file.size > MAX_PROFILE_IMAGE_BYTES) {
      toast.error(`이미지 크기는 ${MAX_PROFILE_IMAGE_LABEL} 이하여야 해요.`);
      return;
    }

    // 2. 저장 전에 줄인다 — 프로필 사진은 화면에서 아무리 커도 96px 인데
    //    지금까지는 원본이 그대로 저장됐다. 실패하면 원본을 그대로 쓴다.
    //    - 크기와 상관없이 **항상** 줄인다(skipBelowBytes 0). 2026-12-07: 300KB 기준
    //      아래라 그대로 저장된 375px JPG 96KB 가 80px 칸에 그려져, 내 서재에서
    //      가장 무거운 이미지였다.
    //    - 최대 256px: 화면 96px 의 2배(레티나) + 공유 카드 아바타 112px 의 2배 남짓.
    //    - JPEG: 공유 이미지(satori)는 WebP 를 못 그려 아바타가 빈칸이 된다(og/loadImage).
    const uploadFile = await resizeAvatarFile(file, {
      maxEdge: AVATAR_UPLOAD_MAX_EDGE,
      name: 'avatar.jpg',
      skipBelowBytes: 0,
      type: 'image/jpeg',
    });

    // 3. FileReader로 미리보기 생성
    //    줄인 결과로 미리 보여 준다 — 실제 저장될 그림과 같아야 한다.
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(uploadFile);

    // 4. 파일 객체 저장 및 부모 컴포넌트에 전달
    setSelectedFile(uploadFile);
    onFileSelect(uploadFile);
  };

  // 이미지 제거
  const handleRemoveImage = () => {
    setPreviewUrl(null);
    setSelectedFile(null);
    onFileSelect(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className='space-y-4'>
      {/* 이미지 미리보기 */}
      <div className='flex items-center gap-4'>
        <div className='relative h-24 w-24 overflow-hidden rounded-full bg-muted'>
          {previewUrl ? (
            <Image
              src={previewUrl}
              alt='프로필 이미지'
              fill
              sizes='96px'
              className='object-cover transition-opacity duration-300'
              priority
              /*
                previewUrl 은 두 가지다.
                - 방금 고른 파일: FileReader 가 만든 data: URL → next/image 가
                  알아서 최적화를 건너뛴다(판정은 false 가 나온다)
                - 저장돼 있던 사진: Supabase Storage URL → 판정이 true 가 되어
                  변환을 타지 않는다
              */
              unoptimized={isPreOptimizedImageSrc(previewUrl)}
            />
          ) : (
            <div className='flex h-full items-center justify-center text-muted-foreground'>
              <svg
                className='h-12 w-12'
                fill='currentColor'
                viewBox='0 0 24 24'
              >
                <path d='M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z' />
              </svg>
            </div>
          )}
        </div>

        <div className='flex flex-col gap-2'>
          <Button type='button' variant='outline' onClick={handleButtonClick}>
            이미지 선택
          </Button>

          {previewUrl && (
            <Button
              type='button'
              variant='ghost'
              size='sm'
              onClick={handleRemoveImage}
              className='text-destructive hover:text-destructive/80'
            >
              이미지 제거
            </Button>
          )}
        </div>
      </div>

      {/* 파일 입력 (숨김) — name='avatar'로 <form action>이 File을 자동 수집 */}
      <input
        ref={fileInputRef}
        type='file'
        name='avatar'
        accept='image/jpeg,image/png,image/webp,image/gif'
        onChange={handleFileChange}
        className='hidden'
      />

      {/* 안내 문구 */}
      <p className='text-xs text-muted-foreground'>
        JPG, PNG, WEBP, GIF (최대 {MAX_PROFILE_IMAGE_LABEL}) · 저장 버튼을
        눌러야 업로드돼요
      </p>
    </div>
  );
};
