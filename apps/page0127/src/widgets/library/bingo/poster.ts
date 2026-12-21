import { yes24CoverLoader } from '@repo/ui';

import { toCoverSource } from '@/entities/book';
import { moments } from '@/entities/reader-bingo/moments';

import { type Cover, type ShareTile, winningLines } from './board';
import { bingoColors, boardProgress } from './progress';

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

function drawStamp(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(895, 102);
  ctx.rotate(-0.113);
  ctx.strokeStyle = bingoColors.blue;
  ctx.fillStyle = bingoColors.blue;
  for (const inset of [0, 9]) {
    ctx.lineWidth = inset ? 2 : 6;
    ctx.beginPath();
    ctx.roundRect(
      -114 + inset,
      -41 + inset,
      228 - 2 * inset,
      82 - 2 * inset,
      inset ? 5 : 11
    );
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.font = '900 46px Arial, sans-serif';
  ctx.fillText('BINGO!', 0, 3, 162);
  ctx.font = 'bold 19px ' + font;
  for (const x of [-91, 91]) ctx.fillText('✦', x, 2);
  ctx.restore();
}

export async function makePoster(
  tiles: ShareTile[],
  challenge: boolean,
  edition: number,
  result = ''
) {
  const images = await Promise.all(
    tiles.map((tile) => (tile?.book ? loadCover(tile.book) : null))
  );
  const wins = winningLines(tiles.map((t) => !!t?.read));
  const winning = new Set(wins.flat());
  const n = Math.sqrt(tiles.length);
  const count = tiles.filter((t) => t?.read).length;
  const progress = boardProgress(n, count, wins.length, challenge);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const muted = '#536982';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  ctx.font = '750 58px ' + font;
  ctx.fillText(edition + ' 독서 빙고', 44, 69);
  ctx.font = '720 43px ' + font;
  const label = wins.length + ' 빙고';
  ctx.fillText(label, 44, 136);
  const at = 75 + ctx.measureText(label).width;
  ctx.fillStyle = muted;
  ctx.font = '540 36px ' + font;
  ctx.fillText(progress.count, at, 137);
  if (progress.last) {
    const left = at + ctx.measureText(progress.count).width + 30;
    ctx.fillStyle = bingoColors.hint;
    ctx.font = '700 36px ' + font;
    ctx.fillText(progress.hint, left, 137);
  }
  if (wins.length) drawStamp(ctx);
  progress.dots.forEach((filled, i) => {
    ctx.beginPath();
    ctx.arc(
      62 + (956 * i) / (progress.dots.length - 1),
      193,
      12.75,
      0,
      2 * Math.PI
    );
    ctx.fillStyle = filled ? bingoColors.mint : bingoColors.pending;
    ctx.fill();
  });
  ctx.font = '760 38px ' + font;
  ctx.fillStyle = blue;
  ctx.fillText('page0127.', 44, 1288);
  ctx.font = '520 30px ' + font;
  ctx.fillStyle = muted;
  ctx.textAlign = 'right';
  ctx.fillText(
    (result ? result + '   ·   ' : '') +
      (challenge ? '도전 모드   ·   ' + progress.level : '자유 모드') +
      '   ·   ' +
      n +
      '×' +
      n,
    1036,
    1289
  );
  ctx.textBaseline = 'alphabetic';
  const width = 992,
    height = 998,
    dx = width / n,
    dy = height / n;
  ctx.translate(44, 236);
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 25);
  ctx.strokeStyle = '#dae3ef';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.clip();
  tiles.forEach((tile, i) => {
    const last = progress.last && !tile?.read;
    const win = winning.has(i);
    const x = (i % n) * dx,
      y = Math.floor(i / n) * dy;
    ctx.fillStyle = last ? bingoColors.last : win ? bingoColors.blue : '#fff';
    ctx.fillRect(x, y, dx + 1, dy + 1);
    ctx.strokeStyle = win ? '#ffffff38' : '#dae3ef';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, dx, dy);
    if (last) {
      ctx.strokeStyle = bingoColors.mint;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(x + 5, y + 5, dx - 10, dy - 10, 14);
      ctx.stroke();
    }
    if (!tile) return;
    ctx.save();
    ctx.translate(x + dx / 2, y + dy / 2);
    const image = images[i];
    const ratio = image ? image.naturalWidth / image.naturalHeight : 0.69;
    const dim = count > 0 && !tile.read;
    const h = Math.min(dy * (dim && !last ? 0.69 : 0.82), (dx * 0.88) / ratio);
    const w = h * ratio;
    if (dim) ctx.globalAlpha = last ? 0.85 : 0.5;
    ctx.shadowColor = 'rgba(23,40,65,.24)';
    ctx.shadowOffsetY = dx * 0.012;
    ctx.shadowBlur = dx * 0.024;
    if (image) ctx.drawImage(image, -w / 2, -h / 2, w, h);
    else drawTitle(ctx, tile.book?.title ?? '비공개', w, h);
    ctx.restore();
  });
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG unavailable'))),
      'image/png'
    )
  );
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
