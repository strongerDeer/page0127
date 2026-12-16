import { yes24CoverLoader } from '@repo/ui';

import { toCoverSource } from '@/entities/book';
import { moments } from '@/entities/reader-bingo/moments';

import {
  type Cover,
  ringAngle,
  ringPath,
  segments,
  type ShareTile,
  winningLines,
} from './board';

// Like exportSceneImage, keep cross-origin pixels off the canvas.
async function loadCover(book: Cover) {
  const { src, fallbackSrc } = toCoverSource(book);
  for (const address of [src, fallbackSrc]) {
    if (!address) continue;
    try {
      const url = new URL(
        yes24CoverLoader({ src: address, width: 320 }),
        location.href
      );
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.src =
        url.origin === location.origin
          ? url.href
          : '/_next/image?url=' + encodeURIComponent(url.href) + '&w=640&q=85';
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(reject, 8000);
        image
          .decode()
          .then(resolve, reject)
          .finally(() => clearTimeout(timer));
      });
      return image;
    } catch {
      /* Try the storage copy, then draw a typeset cover. */
    }
  }
  return null;
}

const ink = '#182d45';
const blue = '#1e69cb';
const font = '-apple-system, "Apple SD Gothic Neo", sans-serif';
function drawTitle(
  ctx: CanvasRenderingContext2D,
  title: string,
  w: number,
  h: number
) {
  ctx.fillStyle = '#23466e';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = 'white';
  ctx.textAlign = 'center';
  ctx.font = 'bold ' + w * 0.14 + 'px ' + font;
  const chars = Array.from(title);
  const lines = Array.from(
    { length: Math.min(5, Math.ceil(chars.length / 6)) },
    (_, i) => chars.slice(i * 6, i * 6 + 6).join('')
  );
  if (chars.length > 30) lines[4] = lines[4].slice(0, 5) + '…';
  lines.forEach((line, i) =>
    ctx.fillText(line, 0, (i - lines.length / 2 + 0.8) * w * 0.2, w * 0.85)
  );
}

function frame(title: string, lines: number, progress: string, footer: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = blue;
  ctx.font = 'bold 41px Georgia, serif';
  ctx.fillText('page0127.', 60, 88);
  ctx.fillStyle = ink;
  ctx.font = 'bold 76px ' + font;
  const width = ctx.measureText(title).width;
  if (width > 690)
    ctx.font =
      'bold ' + Math.max(36, Math.floor((76 * 690) / width)) + 'px ' + font;
  ctx.fillText(title, 56, 192, 690);
  ctx.beginPath();
  ctx.roundRect(793, 115, 227, 86, 43);
  ctx.fillStyle = blue;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'white';
  ctx.font = 'bold 46px ' + font;
  ctx.fillText(lines + ' 빙고', 906, 174);
  ctx.textAlign = 'left';
  ctx.fillStyle = ink;
  ctx.font = 'bold 38px ' + font;
  ctx.fillText(progress, 60, 1300);
  ctx.textAlign = 'right';
  ctx.fillStyle = blue;
  ctx.font = 'bold 34px ' + font;
  ctx.fillText(footer, 1020, 1300);
  return ctx;
}

export async function makePoster(
  tiles: ShareTile[],
  challenge: boolean,
  edition: number
) {
  const images = await Promise.all(
    tiles.map((tile) => (tile?.book ? loadCover(tile.book) : null))
  );
  const wins = winningLines(tiles.map((t) => !!t?.read));
  const winning = new Set(wins.flat());
  const n = Math.sqrt(tiles.length);
  const ctx = frame(
    edition + ' 독서 빙고',
    wins.length,
    '읽은 책 ' +
      tiles.filter((t) => t?.read).length +
      ' / ' +
      tiles.length +
      '권',
    (challenge
      ? n - 2 + '단계' + (tiles.every((t) => t?.read) ? ' 완료' : '') + '  ·  '
      : '') +
      n +
      ' × ' +
      n
  );
  const side = 960 / n;
  ctx.save();
  ctx.translate(60, 254);
  ctx.beginPath();
  ctx.roundRect(0, 0, 960, 960, 26);
  ctx.clip();
  tiles.forEach((tile, i) => {
    const x = (i % n) * side,
      y = Math.floor(i / n) * side;
    ctx.fillStyle = winning.has(i)
      ? '#c4dfff'
      : tile?.read
        ? '#f2f8ff'
        : 'white';
    ctx.fillRect(x, y, side, side);
  });
  for (const { x1, x2, y1, y2 } of segments(wins)) {
    ctx.beginPath();
    ctx.moveTo(x1 * side, y1 * side);
    ctx.lineTo(x2 * side, y2 * side);
    ctx.strokeStyle = '#2d78db';
    ctx.lineWidth = side * 0.055;
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(60, 254, 960, 960, 26);
  ctx.strokeStyle = '#ceddef';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.clip();
  const ring = new Path2D(ringPath);
  tiles.forEach((tile, i) => {
    ctx.save();
    ctx.translate(
      60 + ((i % n) + 0.5) * side,
      254 + (Math.floor(i / n) + 0.5) * side
    );
    ctx.strokeStyle = '#adc5e193';
    ctx.lineWidth = 2;
    ctx.strokeRect(-side / 2, -side / 2, side, side);
    if (tile) {
      const image = images[i];
      const ratio = image ? image.naturalWidth / image.naturalHeight : 0.69;
      const h = Math.min(side * 0.82, (side * 0.86) / ratio);
      const w = h * ratio;
      ctx.save();
      ctx.shadowColor = 'rgba(38,23,12,.28)';
      ctx.shadowOffsetX = side * 0.012;
      ctx.shadowOffsetY = side * 0.018;
      ctx.shadowBlur = side * 0.035;
      if (image) ctx.drawImage(image, -w / 2, -h / 2, w, h);
      else drawTitle(ctx, tile.book?.title ?? '비공개', w, h);
      ctx.restore();
      if (tile.read) {
        ctx.rotate((ringAngle(i) * Math.PI) / 180);
        ctx.scale(side / 100, side / 100);
        ctx.translate(-50, -50);
        ctx.lineWidth = 3.1;
        ctx.lineCap = 'round';
        ctx.strokeStyle = blue;
        ctx.stroke(ring);
      }
    }
    ctx.restore();
  });
  return ctx.canvas.toDataURL('image/png');
}

export function makeReaderPoster(
  marked: boolean[],
  labels: string[],
  title: string
) {
  const wins = winningLines(marked);
  const winning = new Set(wins.flat());
  const ctx = frame(
    title,
    wins.length,
    moments.length +
      '가지 순간 중 ' +
      marked.filter(Boolean).length +
      '개가 내 얘기',
    'page0127.com'
  );
  const side = 960 / Math.sqrt(moments.length);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  moments.forEach(({ icon }, i) => {
    const text = labels[i];
    const n = Math.sqrt(moments.length);
    const x = 60 + ((i % n) + 0.5) * side,
      y = 254 + (Math.floor(i / n) + 0.5) * side;
    const win = winning.has(i);
    ctx.beginPath();
    ctx.roundRect(x - side / 2 + 8, y - side / 2 + 8, side - 16, side - 16, 24);
    ctx.fillStyle = win ? blue : marked[i] ? '#ddecff' : '#f3f6fb';
    ctx.fill();
    ctx.save();
    ctx.translate(x - 23, y - 92);
    ctx.scale(46 / 24, 46 / 24);
    ctx.lineWidth = 2;
    ctx.strokeStyle = win ? 'white' : blue;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(icon));
    ctx.restore();
    ctx.fillStyle = win ? 'white' : marked[i] ? '#0455bf' : ink;
    ctx.font = '450 32px ' + font;
    const lines = text.split('\n');
    lines.forEach((line, j) =>
      ctx.fillText(
        line,
        x,
        y + (j - (lines.length - 1) / 2) * 43 + 34,
        side - 40
      )
    );
    if (marked[i]) {
      ctx.beginPath();
      ctx.moveTo(x + 61, y - 80);
      ctx.lineTo(x + 72, y - 70);
      ctx.lineTo(x + 93, y - 92);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      ctx.stroke();
    }
  });
  return ctx.canvas.toDataURL('image/png');
}
