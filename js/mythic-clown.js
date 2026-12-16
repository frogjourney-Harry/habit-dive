// 神話小丑魚：沿用原創小丑魚像素，僅改身體底色；普通小丑魚與存檔格式不變。
const MYTHIC_CLOWN = 'mythic-clown';
const mythicClown = { ...CR.clown, id: MYTHIC_CLOWN, name: '神話小丑魚', r: 5,
  fact: '游著游著，身體就會漸漸換色；長大後，金橘與玫瑰色會像夕陽般流動。' };
CREATURES.push(mythicClown); CR[MYTHIC_CLOWN] = mythicClown;
JUV[MYTHIC_CLOWN] = JUV.clown;
SPECIES_PAL[MYTHIC_CLOWN] = SPECIES_PAL.clown;
MORPH[MYTHIC_CLOWN] = { n: '夕陽鎏金', map: {} };

const MYTHIC_COLORS = ['#ff8a1c', '#ef7c99', '#aa8be8', '#5db9ed', '#62cbb0', '#edbc54'];
const MYTHIC_SUNSET = ['#ffd36e', '#ff972e', '#ea615b', '#d978aa', '#ffce83'];
const mythicMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mythicFrames = {};
function mythicColor(phase, colors = MYTHIC_COLORS) {
  const n = ((phase % 1 + 1) % 1) * colors.length, i = Math.floor(n), t = n - i;
  const a = colors[i], b = colors[(i + 1) % colors.length];
  return '#' + [1, 3, 5].map(k => Math.round(parseInt(a.slice(k, k + 2), 16) * (1 - t) + parseInt(b.slice(k, k + 2), 16) * t).toString(16).padStart(2, '0')).join('');
}
function mythicClownCanvas(stage, now = performance.now()) {
  // 20 fps 足以顯示 12 秒的緩慢漸變，最多保留三張小畫布；背景分頁不推進 UI 動畫。
  const tick = mythicMotion.matches ? 0 : Math.floor(((now % 12000 + 12000) % 12000) / 50);
  const old = mythicFrames[stage];
  if (old && old.tick === tick) return old.canvas;
  const rows = stage === 1 ? JUV.clown : CR.clown.px, cv = old ? old.canvas : document.createElement('canvas');
  if (!old) { cv.width = Math.max(...rows.map(r => r.length)); cv.height = rows.length; }
  const x = cv.getContext('2d'), phase = tick / 240, map = { ...PAL, ...SPECIES_PAL.clown };
  x.clearRect(0, 0, cv.width, cv.height);
  rows.forEach((row, y) => [...row].forEach((ch, i) => {
    if (ch === '.' || !map[ch]) return;
    x.fillStyle = ch === 'o' ? stage === 3 ? mythicColor(phase + i / 32 - y / 40, MYTHIC_SUNSET) : mythicColor(phase) : map[ch];
    x.fillRect(i, y, 1, 1);
  }));
  mythicFrames[stage] = { tick, canvas: cv };
  return cv;
}

// 圖鑑、商店、管理與開箱共用動畫；只在有可見貼圖時啟動一條循環，不存任何動畫狀態。
let mythicSpriteRAF = null, mythicSpriteLast = -Infinity;
function startMythicSprites() {
  if (mythicSpriteRAF !== null) return;
  const frame = now => {
    mythicSpriteRAF = null;
    const sprites = document.querySelectorAll('canvas[data-mythic-stage]');
    if (!sprites.length) return;
    if (!document.hidden && now - mythicSpriteLast >= 50) {
      mythicSpriteLast = now;
      for (const cv of sprites) {
        if (!cv.getClientRects().length || cv.closest('.hidden')) continue;
        const src = mythicClownCanvas(+cv.dataset.mythicStage, now), x = cv.getContext('2d');
        x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height); x.drawImage(src, 0, 0, cv.width, cv.height);
      }
    }
    mythicSpriteRAF = requestAnimationFrame(frame);
  };
  mythicSpriteRAF = requestAnimationFrame(frame);
}
