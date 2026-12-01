'use client';

import { useRef, useState } from 'react';
import {
  type ReactZoomPanPinchContentRef,
  TransformComponent,
  TransformWrapper,
} from 'react-zoom-pan-pinch';

import Image from 'next/image';

import { Minus, Plus, X } from 'lucide-react';

import type { StoryImage } from '@/entities/story';

type CharacterMapViewerProps = {
  image: StoryImage;
  onClose: () => void;
};

const ZOOM_MAX = 2.5;
/** 버튼·두 번 탭 한 번에 몇 배씩 — 지금 배율에 곱한다(0.25 같은 고정 덧셈이면 폰에선 한 번에 2배가 된다) */
const ZOOM_FACTOR = 1.5;

/**
 * 인물관계도 크게 보기 창의 안쪽(머리글 버튼 + 확대 영역).
 *
 * 확대·이동은 react-zoom-pan-pinch 하나가 맡는다. 핀치·+/− 버튼·두 번 탭·휠이 모두
 * 같은 배율(scale)을 바꾸므로 서로 어긋나지 않는다. 예전엔 핀치를 브라우저 페이지 확대에
 * 맡기고 버튼은 그림 폭을 바꿔서 배율이 두 군데로 갈라져 있었다(2026-11-30).
 *
 * CharacterMap 이 창을 열 때 next/dynamic 으로 불러온다 — 라이브러리(약 16KB gzip)를
 * 블로그 글 첫 화면 JS 에 넣지 않기 위해서다.
 */
export const CharacterMapViewer = ({
  image,
  onClose,
}: CharacterMapViewerProps) => {
  const zoomRef = useRef<ReactZoomPanPinchContentRef>(null);
  // 버튼 비활성화(끝까지 줄였는지·키웠는지)를 보여 주려고 배율만 따로 들고 있는다
  const [scale, setScale] = useState(1);
  // 가장 작게 = 그림 전체가 창 안에 들어오는 배율(창 크기를 알아야 해서 열 때 잰다)
  const [minScale, setMinScale] = useState(0.1);

  /**
   * 처음 배율: 화면 폭에 딱 맞추고(PC 는 원본 크기까지만) 맨 위부터 보여 준다.
   * 세로로 긴 관계도라 "전체가 한눈에(contain)" 맞추면 폰·PC 모두 너무 작아진다.
   */
  const fitWidth = (ref: ReactZoomPanPinchContentRef) => {
    const wrapper = ref.instance.wrapperComponent;
    if (!wrapper) return;
    const fit = Math.min(1, wrapper.clientWidth / image.width);
    const contain = Math.min(
      wrapper.clientWidth / image.width,
      wrapper.clientHeight / image.height
    );
    setMinScale(Math.min(fit, contain));
    const x = (wrapper.clientWidth - image.width * fit) / 2;
    ref.setTransform(x, 0, fit, 0);
  };

  // 지금 배율에 곱해서 키우고 줄인다. 라이브러리 step 은 "더하는 값"이라 배율에 맞춰 바꿔 준다
  const zoomIn = () => zoomRef.current?.zoomIn(scale * (ZOOM_FACTOR - 1));
  const zoomOut = () => zoomRef.current?.zoomOut(scale * (1 - 1 / ZOOM_FACTOR));

  return (
    <div className='flex h-full flex-col'>
      <div className='flex items-center justify-between gap-2 border-b border-line px-3 py-2'>
        <span className='truncate text-sm text-text-subtle'>인물관계도</span>
        <div className='flex items-center gap-1'>
          <button
            type='button'
            onClick={zoomOut}
            disabled={scale <= minScale + 0.001}
            aria-label='작게'
            className='grid size-9 place-items-center rounded-lg border border-line disabled:opacity-40'
          >
            <Minus aria-hidden='true' className='size-4' />
          </button>
          <button
            type='button'
            onClick={zoomIn}
            disabled={scale >= ZOOM_MAX - 0.001}
            aria-label='크게'
            className='grid size-9 place-items-center rounded-lg border border-line disabled:opacity-40'
          >
            <Plus aria-hidden='true' className='size-4' />
          </button>
          <button
            type='button'
            onClick={onClose}
            aria-label='닫기'
            className='grid size-9 place-items-center rounded-lg border border-line'
          >
            <X aria-hidden='true' className='size-4' />
          </button>
        </div>
      </div>
      {/* 확대 영역 — touch-none: 이 칸의 핀치를 브라우저 페이지 확대가 아니라 라이브러리가 받게 한다 */}
      <div className='min-h-0 flex-1 touch-none'>
        <TransformWrapper
          ref={zoomRef}
          minScale={minScale}
          maxScale={ZOOM_MAX}
          centerZoomedOut
          // 두 번 탭도 버튼과 같은 비율로 키운다
          doubleClick={{ step: scale * (ZOOM_FACTOR - 1) }}
          onInit={fitWidth}
          onTransform={(_, state) => setScale(state.scale)}
        >
          <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }}>
            <Image
              src={image.src}
              width={image.width}
              height={image.height}
              alt=''
              unoptimized
              draggable={false}
              className='block max-w-none select-none'
              style={{ width: image.width, height: image.height }}
            />
          </TransformComponent>
        </TransformWrapper>
      </div>
    </div>
  );
};
