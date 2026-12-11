/**
 * A generated colour chart, so the site works before any painting images are
 * added and so model changes can be checked at a glance:
 *   top row    - colours typical of darkened chrome yellow (should change a lot)
 *   bottom row - other pigments (should change little or not at all)
 */

const DARKENED = [
  ['#b9a14a', 'dull yellow'],
  ['#a48a3a', 'ochre-brown'],
  ['#8c7a35', 'olive'],
  ['#7d7a3a', 'greenish'],
  ['#9a8b4c', 'muted'],
];

const CONTROLS = [
  ['#2d4f9e', 'blue'],
  ['#d2452b', 'vermilion'],
  ['#3a8a50', 'emerald'],
  ['#6b4a2b', 'brown'],
  ['#808080', 'grey'],
  ['#c9a04e', 'yellow ochre*'],
];

export function createTestSwatch(width = 960, height = 600) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#111111';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('Darkened chrome yellow tones', 30, 45);
  ctx.fillText('Other pigments', 30, 335);

  drawRow(ctx, DARKENED, 30, 65, width - 60, 220);
  drawRow(ctx, CONTROLS, 30, 355, width - 60, 190);

  ctx.fillStyle = '#555555';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('* a stable earth pigment that looks similar, so it changes too: a known limit of colour-only restoration.', 30, height - 20);

  return ctx.getImageData(0, 0, width, height);
}

function drawRow(ctx, swatches, x, y, rowWidth, rowHeight) {
  const gap = 12;
  const w = (rowWidth - gap * (swatches.length - 1)) / swatches.length;
  const labelSpace = 26;
  swatches.forEach(([color, label], i) => {
    const sx = x + i * (w + gap);
    // A vertical gradient so the chart shows how shadows and highlights behave too.
    const grad = ctx.createLinearGradient(0, y, 0, y + rowHeight - labelSpace);
    grad.addColorStop(0, shade(color, 1.25));
    grad.addColorStop(0.5, color);
    grad.addColorStop(1, shade(color, 0.6));
    ctx.fillStyle = grad;
    ctx.fillRect(sx, y, w, rowHeight - labelSpace);
    ctx.fillStyle = '#333333';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(label, sx, y + rowHeight - 6);
  });
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.min(255, Math.round(v * factor));
  return `rgb(${ch(n >> 16)}, ${ch((n >> 8) & 255)}, ${ch(n & 255)})`;
}
