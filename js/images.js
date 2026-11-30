// 이미지 압축 도우미
// Firebase Storage(유료 요금제 필요) 대신, 사진을 JPEG 글자 데이터로 줄여 Firestore에 저장합니다.
// Firestore 문서 하나는 1MB가 한도라서, 긴 역극 로그 캡처는 세로로 잘라 여러 조각으로 저장합니다.

const MAX_BYTES = 900000;   // 조각 하나 최대 크기 (1MB 한도보다 여유 있게)
const LOG_WIDTH = 900;      // 로그 이미지 가로폭
const SLICE_H = 2600;       // 세로로 자르는 단위 (px)

function loadImage(file) {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('이미지를 열 수 없어요: ' + file.name)); };
    img.src = url;
  });
}

// 캔버스에 그려 JPEG로 저장, 너무 크면 품질/크기를 낮춰 다시 시도
function toJpeg(draw, w, h) {
  let scale = 1, q = 0.85;
  for (let i = 0; i < 10; i++) {
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
    draw(ctx, cw, ch);
    const data = cv.toDataURL('image/jpeg', q);
    if (data.length < MAX_BYTES) return data;
    if (q > 0.55) q -= 0.1; else scale *= 0.85;
  }
  throw new Error('이미지가 너무 커서 줄일 수 없어요.');
}

// 프로필 사진: 가운데를 정사각형으로 잘라 256px
export async function makeAvatar(file) {
  const img = await loadImage(file);
  const s = Math.min(img.width, img.height);
  const sx = (img.width - s) / 2, sy = (img.height - s) / 2;
  return toJpeg((ctx, w, h) => ctx.drawImage(img, sx, sy, s, s, 0, 0, w, h), 256, 256);
}

// 역극 로그: 가로 900px로 맞추고, 길면 세로로 여러 조각
// 반환: [{ data, part }] (part = 같은 이미지 안에서 몇 번째 조각인지)
export async function makeLogSlices(file) {
  const img = await loadImage(file);
  const w = Math.min(LOG_WIDTH, img.width);
  const ratio = img.width / w;              // 원본 px / 저장 px
  const totalH = Math.round(img.height / ratio);
  const out = [];
  for (let y = 0, part = 0; y < totalH; y += SLICE_H, part++) {
    const h = Math.min(SLICE_H, totalH - y);
    const data = toJpeg((ctx, cw, ch) =>
      ctx.drawImage(img, 0, y * ratio, img.width, h * ratio, 0, 0, cw, ch), w, h);
    out.push({ data, part });
  }
  return out;
}

// 파일 선택 후 미리보기 주소 만들기
export const previewUrl = file => URL.createObjectURL(file);
