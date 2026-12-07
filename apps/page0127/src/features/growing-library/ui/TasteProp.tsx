import type { TasteId } from '../model/tasteProps';

/**
 * 취향 소품 그림 — 재미나이 그림이 오기 전까지 코드로 그린 임시 그림(2026-12-07).
 * 모두 "가로 20 × 세로 20, 바닥 가운데가 (10, 20)" 인 작은 판에 그린다.
 * 그림이 오면 이 파일만 <image> 로 바꾸면 된다(놓는 자리·크기는 부르는 쪽이 정한다).
 */
const STROKE = '#6b5a4a';

const DRAWINGS: Record<TasteId, React.ReactNode> = {
  // 소설 — 놋쇠 촛대와 초
  candle: (
    <>
      <ellipse cx={10} cy={19.2} rx={5.2} ry={0.9} fill='#b98c45' />
      <rect x={9} y={13} width={2} height={6} fill='#c99a52' />
      <ellipse cx={10} cy={13} rx={3.4} ry={0.8} fill='#d8ad62' />
      <rect x={8.6} y={5.5} width={2.8} height={7.6} rx={0.4} fill='#f6efe2' />
      <path d='M10 1.4 C11.4 3.2 11.2 4.6 10 5.3 C8.8 4.6 8.6 3.2 10 1.4Z' fill='#ffb648' />
      <path d='M10 3 C10.6 3.8 10.5 4.5 10 4.9 C9.5 4.5 9.4 3.8 10 3Z' fill='#fff3c4' />
    </>
  ),
  // 시 — 흰 꽃병에 꽃 세 송이
  flowers: (
    <>
      <path d='M7.2 12 H12.8 L13.6 18.6 Q10 20.4 6.4 18.6 Z' fill='#f4f0ea' stroke='#d8cfc2' strokeWidth={0.3} />
      <path d='M10 12 L8 5.5 M10 12 L10 3.5 M10 12 L12.4 6' stroke='#6f9a5c' strokeWidth={0.5} />
      <circle cx={8} cy={5.2} r={1.6} fill='#f2a3b3' />
      <circle cx={10} cy={3.2} r={1.7} fill='#f6d36b' />
      <circle cx={12.5} cy={5.7} r={1.5} fill='#e98d8d' />
    </>
  ),
  // 에세이 — 기대 세운 작은 액자
  frame: (
    <>
      <path d='M4.2 19.6 L6 6.4 L16.2 6.4 L15.8 19.6 Z' fill='#c79a63' />
      <path d='M6 18.3 L7.3 7.8 L14.9 7.8 L14.6 18.3 Z' fill='#cfe2ef' />
      <path d='M6.2 18.3 Q9 13 11.5 15 T14.6 13.6 L14.6 18.3 Z' fill='#9cc28a' />
      <circle cx={12.4} cy={10.2} r={1.1} fill='#fbe8a6' />
    </>
  ),
  // 여행 — 지구본
  globe: (
    <>
      <path d='M10 17.8 L10 19 M6.6 19.6 H13.4' stroke={STROKE} strokeWidth={0.9} strokeLinecap='round' />
      <path d='M4.4 9.4 A6.4 6.4 0 0 0 15 15.4' fill='none' stroke='#b98c45' strokeWidth={0.8} />
      <circle cx={10} cy={9.6} r={5.6} fill='#8fc3e6' />
      <path d='M6.4 7.4 Q8 5.8 9.6 7 Q9 9 7.4 9.6 Q6 9.2 6.4 7.4Z M11 10.6 Q13.4 9.6 14.6 11 Q13.6 13.6 11.6 13.6 Q10.4 12.4 11 10.6Z' fill='#8bbf74' />
    </>
  ),
  // 요리·살림 — 찻주전자
  teapot: (
    <>
      <ellipse cx={10} cy={13.6} rx={5.6} ry={5} fill='#f4f0ea' stroke='#d8cfc2' strokeWidth={0.3} />
      <path d='M15.2 12.4 Q18.6 11 18.4 8.4' fill='none' stroke='#f4f0ea' strokeWidth={1.4} strokeLinecap='round' />
      <path d='M4.6 11.4 Q1.8 12.6 4.4 16' fill='none' stroke='#d8cfc2' strokeWidth={0.9} />
      <ellipse cx={10} cy={8.8} rx={3} ry={0.9} fill='#e6ded2' />
      <circle cx={10} cy={7.6} r={0.9} fill='#5a86c4' />
      <path d='M5.4 14 Q10 16 14.6 14' fill='none' stroke='#5a86c4' strokeWidth={0.6} />
    </>
  ),
  // 과학·IT — 플라스크
  flask: (
    <>
      <path d='M8.4 3 H11.6 V8.6 L15.6 18.2 Q16 19.6 14.6 19.6 H5.4 Q4 19.6 4.4 18.2 L8.4 8.6 Z' fill='#eaf4f7' stroke='#b9cfd6' strokeWidth={0.4} />
      <path d='M6.2 14 H13.8 L15.4 18.2 Q15.6 19 14.6 19 H5.4 Q4.4 19 4.6 18.2 Z' fill='#7ccbb6' />
      <circle cx={9} cy={16.4} r={0.6} fill='#d8f3ea' />
      <circle cx={11.6} cy={15.4} r={0.45} fill='#d8f3ea' />
      <rect x={7.8} y={2.2} width={4.4} height={1.2} rx={0.4} fill='#c9b49a' />
    </>
  ),
  // 인문·역사 — 모래시계
  hourglass: (
    <>
      <rect x={4.6} y={2.4} width={10.8} height={1.6} rx={0.4} fill='#a7794a' />
      <rect x={4.6} y={18} width={10.8} height={1.6} rx={0.4} fill='#a7794a' />
      <path d='M6.2 4 H13.8 Q13.6 8.4 10.6 11 Q13.6 13.6 13.8 18 H6.2 Q6.4 13.6 9.4 11 Q6.4 8.4 6.2 4Z' fill='#eef5f8' stroke='#c7d6dc' strokeWidth={0.3} />
      <path d='M7.6 6.8 H12.4 Q11.6 9 10 10.6 Q8.4 9 7.6 6.8Z M10 11.4 L10 14.6 M7.2 18 Q8 15.6 10 15 Q12 15.6 12.8 18Z' fill='#e7c47c' stroke='#e7c47c' strokeWidth={0.3} />
    </>
  ),
  // 예술 — 붓 꽂은 통
  brushes: (
    <>
      <path d='M8 9 L5.6 1.8 M10 9 L10 1 M12 9 L14.8 2.4' stroke='#b98c45' strokeWidth={0.6} />
      <path d='M5.3 1 Q5 2.4 5.9 2.6 Q6.2 1.6 5.3 1Z' fill='#e2675b' />
      <path d='M10 0.2 Q9.4 1.6 10 2 Q10.6 1.6 10 0.2Z' fill='#4f86c6' />
      <path d='M15.2 1.6 Q14.4 2.6 15 3.2 Q15.6 2.6 15.2 1.6Z' fill='#f0bf4f' />
      <rect x={6} y={9} width={8} height={10.6} rx={1} fill='#e4ecf2' stroke='#c7d3dc' strokeWidth={0.3} />
      <path d='M6 12 H14' stroke='#9fbad0' strokeWidth={0.6} />
    </>
  ),
  // 경제·자기계발 — 트로피
  trophy: (
    <>
      <path d='M6 3 H14 V7.6 Q14 11.4 10 11.8 Q6 11.4 6 7.6Z' fill='#e9c15c' />
      <path d='M6 4.4 Q3.2 4.4 3.8 7 Q4.4 9 6.4 9 M14 4.4 Q16.8 4.4 16.2 7 Q15.6 9 13.6 9' fill='none' stroke='#d9ab43' strokeWidth={0.8} />
      <rect x={9.2} y={11.6} width={1.6} height={3.6} fill='#d9ab43' />
      <rect x={6.6} y={15.2} width={6.8} height={4.4} rx={0.5} fill='#8a6a4a' />
      <rect x={8} y={16.6} width={4} height={1.4} fill='#e9c15c' />
    </>
  ),
};

export const TasteProp = ({
  id,
  cx,
  bottom,
  size,
}: {
  id: TasteId;
  /** 바닥 가운데 x */
  cx: number;
  /** 바닥 y */
  bottom: number;
  /** 그림 높이(장면 좌표) */
  size: number;
}) => {
  const scale = size / 20;
  return (
    <g
      data-taste={id}
      transform={`translate(${cx - 10 * scale} ${bottom - 20 * scale}) scale(${scale})`}
    >
      <ellipse cx={10} cy={19.8} rx={6.5} ry={0.9} fill='#2c3e55' opacity={0.18} />
      {DRAWINGS[id]}
    </g>
  );
};
