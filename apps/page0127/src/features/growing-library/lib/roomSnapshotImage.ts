import { ROOM_SNAPSHOT_CROPS } from '../model/roomSnapshot';
import { sceneToImage } from './exportSceneImage';

import type { RoomSnapshotKind } from '../model/roomSnapshot';

/** 장면 1단위를 3px 로 그린다 — PC 배너(장면 가로 540 → 1620px)가 흐려지지 않을 만큼 */
const SCALE = 3;

const encode = async (canvas: HTMLCanvasElement) => {
  const toBlob = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  // 사파리는 webp 를 못 만들어 png 로 돌려준다 → 그때는 가벼운 jpeg 로.
  const webp = await toBlob('image/webp', 0.82);
  if (webp?.type === 'image/webp') return webp;
  return toBlob('image/jpeg', 0.86);
};

/**
 * 방 장면(SVG)을 카드용 두 장으로 찍는다.
 *
 * 중요한 순서: sceneToImage 는 첫 await 전에 SVG 를 복제한다. 그래서 부르는 쪽은
 * "방문자용 장면으로 바꾸기(flushSync) → 이 함수 호출 → 곧바로 원래 장면으로 되돌리기"를
 * 한 번에(같은 작업 안에서) 하면 된다. 브라우저가 그 사이에 화면을 그리지 않아 깜빡임이 없다.
 * 반환값은 복제가 끝난 뒤의 Promise 다.
 */
export const startRoomSnapshot = (svg: SVGSVGElement) => {
  const viewBox = svg.viewBox.baseVal;
  const box = { x: viewBox.x, y: viewBox.y, width: viewBox.width, height: viewBox.height };
  const rendering = sceneToImage(svg, Math.round(box.width * SCALE), undefined, {
    snapshot: true,
  });

  return rendering.then(async ({ image }) => {
    const cut = async (kind: RoomSnapshotKind) => {
      const crop = ROOM_SNAPSHOT_CROPS[kind];
      // PC 화면은 세로를 잘라 보여 줄 수 있어서(verticalFrame) 자를 곳을 장면 안으로 당긴다.
      const top = Math.min(Math.max(crop.y, box.y), box.y + box.height - crop.h);
      const canvas = document.createElement('canvas');
      canvas.width = crop.outWidth;
      canvas.height = Math.round((crop.outWidth * crop.h) / crop.w);
      canvas
        .getContext('2d')!
        .drawImage(
          image,
          (crop.x - box.x) * SCALE,
          (top - box.y) * SCALE,
          crop.w * SCALE,
          crop.h * SCALE,
          0,
          0,
          canvas.width,
          canvas.height
        );
      const blob = await encode(canvas);
      if (!blob) throw new Error('방 사진을 만들지 못했어요');
      return new File([blob], `${kind}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`, {
        type: blob.type,
      });
    };
    return { thumb: await cut('thumb'), wide: await cut('wide') };
  });
};
