/**
 * demo.js - demonstrates using the SpriteSheetEditor.
 *
 * Frames are generated programmatically (pixel art is normally supplied by a
 * separate drawing tool - the sheet editor only lays sprites out).
 */

import SpriteSheetEditor, { SpriteState } from './SpriteSheetEditor.js';

// ---------- frame generation helpers ----------

function makeFrame(width, height, drawFn) {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { alpha: true });
  drawFn(ctx, width, height);
  return ctx.getImageData(0, 0, width, height);
}

function fillCircle(ctx, cx, cy, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
}

function fillRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// A spinning coin: an ellipse whose width cycles through 4 frames.
function coinFrames(size) {
  const widths = [0.9, 0.55, 0.2, 0.55];
  return widths.map(f => makeFrame(size, size, (ctx, w, h) => {
    const rx = (w / 2) * f - 1;
    ctx.fillStyle = '#f4c430';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, Math.max(rx, 1), h / 2 - 1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a97400';
    ctx.stroke();
  }));
}

// A little hero: body + head, with leg positions varying per frame.
function heroFrames(size, legOffset) {
  return [0, 1, 2].map(i => makeFrame(size, size, (ctx, w, h) => {
    fillRect(ctx, 4, 6, 8, 7, '#3060c0');            // body
    fillRect(ctx, 5, 1, 6, 5, '#f0c8a0');           // head
    fillRect(ctx, 6, 2, 1, 1, '#202020');           // eye
    fillRect(ctx, 10, 2, 1, 1, '#202020');          // eye
    // legs (offset varies per frame to fake a walk cycle)
    const l = (legOffset + i) % 3;
    fillRect(ctx, 4 + l, 13, 3, 3, '#20304f');
    fillRect(ctx, 9 - l, 13, 3, 3, '#20304f');
  }));
}

function slimeFrames(size) {
  return [
    makeFrame(size, size, (ctx, w, h) => {           // squashed
      fillRect(ctx, 2, 8, 12, 6, '#40a040');
      fillRect(ctx, 4, 9, 2, 2, '#103010');
      fillRect(ctx, 9, 9, 2, 2, '#103010');
    }),
    makeFrame(size, size, (ctx, w, h) => {           // stretched
      fillRect(ctx, 4, 4, 8, 10, '#40a040');
      fillRect(ctx, 5, 6, 2, 2, '#103010');
      fillRect(ctx, 9, 6, 2, 2, '#103010');
    })
  ];
}

function grassFrame(size) {
  return makeFrame(size, size, (ctx, w, h) => {
    fillRect(ctx, 0, 4, w, h - 4, '#7a5230');        // dirt
    fillRect(ctx, 0, 0, w, 5, '#48b048');            // grass
    fillRect(ctx, 2, 2, 2, 3, '#60d060');
    fillRect(ctx, 9, 1, 2, 4, '#60d060');
  });
}

function starFrames(size) {
  return [0, 1].map(i => makeFrame(size, size, (ctx, w, h) => {
    ctx.fillStyle = i ? '#ffd830' : '#f0a020';
    ctx.beginPath();
    const cx = w / 2, cy = h / 2, r = i ? 7 : 5;
    for (let p = 0; p < 10; p++) {
      const rad = p % 2 === 0 ? r : r / 2.2;
      const a = (Math.PI / 5) * p - Math.PI / 2;
      ctx[p ? 'lineTo' : 'moveTo'](cx + rad * Math.cos(a), cy + rad * Math.sin(a));
    }
    ctx.closePath();
    ctx.fill();
  }));
}

// ---------- create the editor ----------

const editor = new SpriteSheetEditor('demo_sheet', {
  width: 512,
  height: 512,
  background: '#1d2030',
  container: document.getElementById('editor')
});

// ---------- populate with sample sprites ----------

function addSpriteWithStates(spriteName, width, height, origin, states) {
  editor.addSprite(spriteName, width, height, origin);
  const sprite = editor.getSprite(spriteName);
  states.forEach(([stateName, frames, fps, type, easing]) => {
    sprite.addState(stateName, frames, fps,
      type ?? SpriteState.TYPE.LOOP,
      easing ?? SpriteState.EASING.LINEAR);
  });
  editor.autoLayout();
}

addSpriteWithStates('coin', 16, 16, [8, 8], [
  ['spin', coinFrames(16), 8, SpriteState.TYPE.LOOP, SpriteState.EASING.LINEAR]
]);

addSpriteWithStates('hero', 16, 16, [8, 8], [
  ['idle', [heroFrames(16, 0)[0]], 0, SpriteState.TYPE.STATIC],
  ['walk', heroFrames(16, 0), 6, SpriteState.TYPE.LOOP, SpriteState.EASING.EASE_IN_OUT],
  ['jump', heroFrames(16, 1).slice(0, 2), 10, SpriteState.TYPE.ONCE, SpriteState.EASING.EASE_OUT]
]);

addSpriteWithStates('slime', 16, 16, [8, 8], [
  ['default', slimeFrames(16), 4, SpriteState.TYPE.BOUNCE, SpriteState.EASING.LINEAR]
]);

addSpriteWithStates('grass', 16, 16, [8, 8], [
  ['default', [grassFrame(16)], 0, SpriteState.TYPE.STATIC]
]);

addSpriteWithStates('star', 16, 16, [8, 8], [
  ['default', starFrames(16), 6, SpriteState.TYPE.BOUNCE, SpriteState.EASING.EASE_IN]
]);

// ---------- demo panel ----------

const info = document.getElementById('selection-info');
editor.addEventListener('selectionchange', () => {
  const { sprite, state } = editor.getSelection();
  if (!sprite) {
    info.textContent = `Nothing selected - sheet is ${editor.width} x ${editor.height} ` +
                        `with ${editor.sprites.size} sprites.`;
    return;
  }
  info.textContent =
    `Sprite "${sprite.name}"  size=[${sprite.width}, ${sprite.height}]  origin=[${sprite.origin}]  ` +
    `pos=[${sprite.position}]\n` +
    (state
      ? `State "${state.name}"  frames=${state.frameCount}  fps=${state.frameRate}  ` +
        `type=${state.type}  easing=${state.easing}`
      : 'No state selected.');
});
editor.addEventListener('change', () => {
  const { sprite, state } = editor.getSelection();
  if (!sprite) {
    info.textContent = `Sheet: ${editor.width} x ${editor.height}, ${editor.sprites.size} sprite(s).`;
  }
});
info.textContent = 'Click a sprite state to select it. Drag sprites to rearrange. Press Delete to remove.';

document.getElementById('add-blob').addEventListener('click', () => {
  const n = editor.sprites.size + 1;
  const name = `blob_${n}`;
  const frames = [0, 1, 2].map(i => makeFrame(16, 16, (ctx, w, h) => {
    fillCircle(ctx, w / 2, h / 2, 4 + i * 2, `hsl(${(n * 47 + i * 30) % 360}, 70%, 55%)`);
  }));
  addSpriteWithStates(name, 16, 16, [8, 8], [
    ['default', frames, 5, SpriteState.TYPE.LOOP, SpriteState.EASING.LINEAR]
  ]);
});

document.getElementById('log-sheet').addEventListener('click', () => {
  console.log(JSON.stringify(editor.serialize(), null, 2));
  alert('Sheet JSON logged to the console (and shown here truncated):\n\n' +
        JSON.stringify(editor.serialize(), null, 2).slice(0, 800) + '\n...');
});

// Expose for console tinkering
window.editor = editor;
window.SpriteState = SpriteState;