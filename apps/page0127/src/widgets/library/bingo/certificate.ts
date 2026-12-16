// A self-reported challenge souvenir. No library rows, profile or account IDs.
export function makeCertificate(year: number, signature: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const c = ctx;
  const paper = '#fffdf6',
    navy = '#112e59',
    blue = '#175ec3',
    gold = '#be8837',
    light = '#ffdf97';
  const sans = '-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  const serif = 'Georgia, "Times New Roman",serif';
  function label(
    text: string,
    y: number,
    size: number,
    color = navy,
    face = sans,
    weight = 700,
    max = 900
  ) {
    c.fillStyle = color;
    c.font = weight + ' ' + size + 'px ' + face;
    c.textAlign = 'center';
    c.fillText(text, 540, y, max);
  }
  function circle(x: number, y: number, r: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
  }
  function sparkle(x: number, y: number, r: number, color: string) {
    c.save();
    c.translate(x, y);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, -r);
    for (let i = 0; i < 4; i++) {
      c.quadraticCurveTo(r * 0.1, -r * 0.1, r, 0);
      c.rotate(Math.PI / 2);
    }
    c.fill();
    c.restore();
  }
  c.fillStyle = navy;
  c.fillRect(0, 0, 1080, 1350);
  c.fillStyle = paper;
  c.fillRect(20, 20, 1040, 1310);
  c.lineWidth = 2;
  c.strokeStyle = gold;
  c.strokeRect(43, 43, 994, 1264);
  for (const x of [43, 1037])
    for (const y of [43, 1307]) {
      circle(x, y, 19, paper);
      sparkle(x, y, 18, gold);
    }
  label('page0127.', 126, 46, blue, serif);
  label(year + '   /   R E A D I N G   B I N G O', 194, 26, gold, serif);
  label('독서 빙고 완주 인증서', 298, 83);
  c.save();
  c.translate(540, 616);
  // Printed rosette and two symmetrical olive branches.
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    c.strokeStyle = gold;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-35, 252);
    c.bezierCurveTo(166, 229, 319, 101, 243, -117);
    c.stroke();
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      const a = 1 - t;
      const x =
        a ** 3 * -35 + 3 * a * a * t * 166 + 3 * a * t * t * 319 + t ** 3 * 243;
      const y =
        a ** 3 * 252 + 3 * a * a * t * 229 + 3 * a * t * t * 101 - t ** 3 * 117;
      c.save();
      c.translate(x, y);
      c.rotate(-0.19 - t * 1.68);
      for (const side of [-1, 1]) {
        c.save();
        c.rotate(side * 0.64);
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(24, side * 18, 55, 0);
        c.quadraticCurveTo(21, -side * 12, 0, 0);
        c.fillStyle = gold;
        c.fill();
        c.restore();
      }
      c.restore();
    }
    c.restore();
  }
  for (let i = 0; i < 48; i++) {
    circle(0, -183, 16, blue);
    c.rotate(Math.PI / 24);
  }
  circle(0, 0, 184, navy);
  circle(0, 0, 174, light);
  circle(0, 0, 170, navy);
  for (let i = 0; i < 64; i++) {
    circle(0, -157, 2.1, light);
    c.rotate(Math.PI / 32);
  }
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.fillStyle = light;
    c.beginPath();
    c.moveTo(4, 83);
    c.quadraticCurveTo(26, 65, 72, 67);
    c.lineTo(72, 104);
    c.quadraticCurveTo(35, 101, 4, 119);
    c.fill();
    c.restore();
  }
  sparkle(0, -109, 17, light);
  c.restore();
  // Use lining figures so the 4 clears the book, including on iOS.
  label('64', 656, 163, paper, '"Times New Roman",Times,serif');
  for (const sign of [-1, 1]) {
    sparkle(540 + sign * 224, 425, 28, gold);
    sparkle(540 + sign * 318, 549, 13, blue);
    sparkle(540 + sign * 164, 380, 12, blue);
  }
  const name = Array.from(signature.trim()).slice(0, 16).join('');
  label(
    name ? name + ' 님' : '한 권씩, 마침내 예순네 권',
    980,
    64,
    blue,
    sans,
    750,
    840
  );
  label(
    year + '년, 3×3에서 8×8까지 여섯 단계를 모두 채웠습니다.',
    1062,
    35,
    navy,
    sans,
    500,
    868
  );
  c.strokeStyle = '#dbc69b';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(118, 1129);
  c.lineTo(962, 1129);
  c.stroke();
  for (const [i, text] of ['6단계', '64권', '18빙고'].entries()) {
    c.save();
    c.translate((i - 1) * 286, 0);
    label(text, 1225, 49);
    c.restore();
  }
  sparkle(397, 1207, 11, gold);
  sparkle(683, 1207, 11, gold);
  return canvas.toDataURL('image/png');
}
