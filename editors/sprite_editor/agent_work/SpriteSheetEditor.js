/**
 * SpriteSheetEditor.js
 *
 * A sprite sheet layout editor. This module contains three classes:
 *
 *   - SpriteState : one animation (or single frame) belonging to a Sprite
 *   - Sprite      : a named collection of states laid out in rows
 *   - SpriteSheetEditor : the editor UI (view / properties / controls)
 *
 * The editor is intentionally free of pixel-editing tools; it only lays out
 * sprites and their states. Actual pixel data (frames) is supplied from
 * elsewhere (see demo.js for programmatically generated frames).
 *
 * The on-disk format produced/consumed is documented in spritesheet.md:
 *
 *   {
 *     "spriteSheet": true,
 *     "version": 1,
 *     "bitmap": { "image": "name.png", "width": w, "height": h },
 *     "sprites": { "<name>": { "size": [w,h], "origin": [x,y], "states": {...} } }
 *   }
 */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Inject default (scoped) styles once, so the editor works standalone. */
function injectStyles() {
  if (document.getElementById('sse-styles')) return;
  const style = document.createElement('style');
  style.id = 'sse-styles';
  style.textContent = `
    .sse-root { display: flex; flex-direction: row; gap: 10px; font: 13px/1.4 system-ui, sans-serif; align-items: flex-start; }
    .sse-root * { box-sizing: border-box; }
    .sse-main { flex: 1 1 auto; min-width: 0; }
    .sse-scroll {
      width: 512px; height: 512px; overflow: auto; position: relative;
      border: 1px solid #999; background: repeating-conic-gradient(#e8e8e8 0% 25%, #f8f8f8 0% 50%) 0 0 / 16px 16px;
    }
    .sse-sheetwrap { position: relative; }
    .sse-canvas { position: absolute; left: 0; top: 0; image-rendering: pixelated; cursor: default; }
    .sse-overlay { position: absolute; left: 0; top: 0; pointer-events: none; }
    .sse-side { flex: 0 0 250px; display: flex; flex-direction: column; gap: 10px; }
    .sse-panel { border: 1px solid #999; border-radius: 4px; padding: 8px; background: #fff; }
    .sse-panel h3 { margin: 0 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: #444; }
    .sse-field { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; }
    .sse-field label { flex: 0 0 92px; text-align: right; color: #333; }
    .sse-field input[type="text"], .sse-field input[type="number"], .sse-field select {
      flex: 1 1 auto; min-width: 0; padding: 3px 5px; border: 1px solid #aaa; border-radius: 3px; font: inherit;
    }
    .sse-field input[type="number"] { width: 70px; }
    .sse-buttons { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
    .sse-buttons button {
      padding: 4px 10px; border: 1px solid #888; border-radius: 3px; background: #f0f0f0;
      font: inherit; cursor: pointer;
    }
    .sse-buttons button:hover { background: #e0e8ff; }
    .sse-status { margin-top: 6px; color: #666; font-size: 12px; min-height: 1.4em; white-space: pre-line; }
    .sse-sep { border-top: 1px solid #ddd; margin: 8px 0; }
  `;
  document.head.appendChild(style);
}

export class SpriteState {
  static TYPE = {
    STATIC: 'static',
    LOOP: 'loop',
    BOUNCE: 'bounce',
    ONCE: 'once'
  };

  static EASING = {
    LINEAR: 'linear',
    EASE_IN: 'easein',
    EASE_OUT: 'easeout',
    EASE_IN_OUT: 'easeinout'
  };

  #sprite = null;    // the sprite the state is associated with
  #stateName;        // the name of the state (walk, run, jump, etc.)
  #frames = [];      // array of ImageData, one per frame of the state
  #offset = [0, 0];  // top-left of the first frame within the sheet bitmap (absolute, set on recalc)
  #localOffset = [0, 0]; // top-left of this state within the sprite (sprite-local, set on recalc)
  #fps;              // frames per second of the animation
  #type;             // animation type (SpriteState.TYPE)
  #easing;           // easing type (SpriteState.EASING)
  #stateImage = null;// generated ImageData of all frames laid out horizontally

  constructor(sprite, name, offset = [0, 0], frames = [], fps = 0,
              type = SpriteState.TYPE.LOOP, easing = SpriteState.EASING.LINEAR) {
    this.#sprite = sprite;
    this.#stateName = name;
    this.#frames = frames;
    this.#fps = fps;
    this.#type = type;
    this.#easing = easing;
    this.#offset = [...offset];
  }

  get name() { return this.#stateName; }
  set name(name) { this.#stateName = name; }

  get frames() { return this.#frames; }
  set frames(frames) {
    this.#frames = frames;
    this.#stateImage = null; // invalidated; recalculated on next recalc()
  }

  get frameCount() { return this.#frames.length; }

  get frameRate() { return this.#fps; }
  set frameRate(fps) { this.#fps = fps; }

  get type() { return this.#type; }
  set type(type) { this.#type = type; }

  get easing() { return this.#easing; }
  set easing(easing) { this.#easing = easing; }

  /** Sprite-local offset of this state's first frame (set during recalc). */
  get offset() { return [...this.#localOffset]; }

  /**
   * The size of the generated state image comprised of all frames.
   */
  getImageSize() {
    return [this.#sprite.width * this.#frames.length, this.#sprite.height];
  }

  /**
   * The generated image (ImageData) of all the frames, lined up horizontally.
   */
  get image() { return this.#stateImage; }

  /**
   * Draw this state's image to a canvas context at the given top-left offset.
   */
  draw(ctx, offset) {
    if (!this.#stateImage) return;
    ctx.putImageData(this.#stateImage, offset[0], offset[1]);
  }

  /**
   * Generate the JSON output for the state.
   *  - 2-element array for a single frame: [x, y]
   *  - 6-element array for an animation:   [x, y, frameCount, fps, type, easing]
   * Offsets are absolute positions in the sheet bitmap.
   */
  serialize() {
    const [sx, sy] = this.#sprite.position;
    const [ox, oy] = this.#localOffset;
    if (this.#frames.length <= 1)
      return [sx + ox, sy + oy];
    return [sx + ox, sy + oy, this.#frames.length, this.#fps, this.#type, this.#easing];
  }

  /**
   * Redraw the state's image (all frames, laid out horizontally) and record
   * its sprite-local offset. `offset` is the top-left of the state within
   * its sprite.
   */
  recalc(offset) {
    this.#localOffset = [...offset];

    const [w, h] = this.getImageSize();
    if (w <= 0 || h <= 0) {
      this.#stateImage = null;
      return;
    }

    const scratch = new OffscreenCanvas(w, h);
    const ctx = scratch.getContext('2d', { alpha: true });

    let x = 0;
    this.#frames.forEach(frame => {
      ctx.putImageData(frame, x, 0);
      x += frame.width || this.#sprite.width;
    });

    this.#stateImage = ctx.getImageData(0, 0, w, h);
  }
}

export class Sprite {
  #spriteName;
  #offset = [0, 0];        // top-left corner of the first state in the sheet bitmap
  #width;                  // width of every frame in the sprite
  #height;                 // height of every frame in the sprite
  #origin = [0, 0];        // rotation origin for the sprite
  #states = new Map();     // name -> SpriteState (insertion order = row order)
  #spriteCanvas = null;    // generated canvas of all states stacked vertically

  constructor(name, width, height, origin = [0, 0]) {
    this.#spriteName = name;
    this.#width = width;
    this.#height = height;
    this.#origin = [...origin];
  }

  get name() { return this.#spriteName; }
  set name(name) { this.#spriteName = name; }

  get position() { return this.#offset; }
  set position(pos) { this.#offset = [...pos]; }

  get width() { return this.#width; }
  set width(width) { this.#width = width; }

  get height() { return this.#height; }
  set height(height) { this.#height = height; }

  get states() { return this.#states; }

  get origin() { return this.#origin; }
  set origin(origin) { this.#origin = [...origin]; }

  /**
   * Add a new state to this sprite.
   * @param {String} name - The name of the state (run, jump, die, etc.)
   * @param {Array<ImageData>} frames - The frames that make up the state
   * @param {number} fps - The frames per second of the animation
   * @param {String} type - SpriteState.TYPE value
   * @param {String} easing - SpriteState.EASING value
   */
  addState(name, frames = [], fps = 0, type = SpriteState.TYPE.LOOP, easing = SpriteState.EASING.LINEAR) {
    this.#states.set(name, new SpriteState(this, name, [0, 0], frames, fps, type, easing));
  }

  removeState(name) { return this.#states.delete(name); }

  getState(name) { return this.#states.get(name); }

  /**
   * The size of the image that represents the sprite: the width of the widest
   * state, and the height of all states stacked (plus padding between rows).
   */
  getImageSize(verticalPadding = 0) {
    if (this.#states.size === 0) return [this.#width, 0];
    let maxWidth = 0;
    this.#states.values().forEach(state => {
      maxWidth = Math.max(maxWidth, state.getImageSize()[0]);
    });
    return [maxWidth, this.#states.size * (this.#height + verticalPadding)];
  }

  /**
   * Draw the sprite's states to a canvas context (the editor context).
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array<number>} offset - top-left of the first state
   * @param {number} verticalPadding - padding between state rows
   */
  draw(ctx, offset, verticalPadding = 0) {
    this.recalc(offset, verticalPadding);
    if (this.#spriteCanvas)
      ctx.drawImage(this.#spriteCanvas, this.#offset[0], this.#offset[1]);
  }

  serialize() {
    const sprite = {
      size: [this.#width, this.#height],
      origin: this.#origin,
      states: {}
    };
    this.#states.values().forEach(state => {
      sprite.states[state.name] = state.serialize();
    });
    return sprite;
  }

  /**
   * Rebuild the sprite's composite image with its states stacked vertically.
   */
  recalc(offset, verticalPadding = 0) {
    this.#offset = [...offset];

    let maxWidth = 0;
    this.#states.values().forEach(state => {
      maxWidth = Math.max(maxWidth, state.getImageSize()[0]);
    });
    const height = this.#states.size * (this.#height + verticalPadding);
    if (maxWidth <= 0 || height <= 0) {
      this.#spriteCanvas = null;
      return;
    }

    const scratch = new OffscreenCanvas(maxWidth, height);
    const ctx = scratch.getContext('2d', { alpha: true });

    let y = 0;
    this.#states.values().forEach(state => {
      state.recalc([0, y]);
      state.draw(ctx, [0, y]);
      y += this.#height + verticalPadding;
    });
    this.#spriteCanvas = scratch;
  }
}

export default class SpriteSheetEditor {
  static VERSION = 1;
  static DEFAULT_WIDTH = 1024;
  static DEFAULT_HEIGHT = 768;
  static VIEW_SIZE = 512;      // the scrollable editor viewport is 512 x 512
  static MIN_ZOOM = 0.05;
  static MAX_ZOOM = 8;
  static SNAP_THRESHOLD = 8;    // sheet pixels

  // ---- model ----
  #name;
  #sprites = new Map();   // name -> Sprite
  #statePadding = 5;      // vertical padding between states within a sprite
  #spritePaddingX = 8;    // horizontal gap between sprites (auto-layout)
  #spritePaddingY = 8;    // vertical gap between sprite rows (auto-layout)
  #width;
  #height;
  #selectedSprite = null;
  #selectedState = null;

  // ---- view ----
  #root;
  #scroll;
  #wrap;
  #canvas;
  #ctx;
  #overlay;
  #octx;
  #propsBox;
  #statusBox;
  #zoom = 1;
  #showLabels = true;
  #bitmap = null;
  #statusTimer = null;

  // ---- interaction ----
  #press = null;      // { x, y, sprite, wasSelected, origPos, moved }
  #dragInvalid = false;
  #loadInput = null;

  constructor(name = 'spriteSheet', options = {}) {
    this.#name = name;
    this.#width = options.width || SpriteSheetEditor.DEFAULT_WIDTH;
    this.#height = options.height || SpriteSheetEditor.DEFAULT_HEIGHT;
    const background = options.background || '#ffffff';

    injectStyles();

    // ----- root structure -----
    this.#root = document.createElement('div');
    this.#root.className = 'sse-root';

    const main = document.createElement('div');
    main.className = 'sse-main';

    this.#scroll = document.createElement('div');
    this.#scroll.className = 'sse-scroll';

    this.#wrap = document.createElement('div');
    this.#wrap.className = 'sse-sheetwrap';

    this.#canvas = document.createElement('canvas');
    this.#canvas.className = 'sse-canvas';
    this.#canvas.width = this.#width;
    this.#canvas.height = this.#height;
    this.#canvas.style.background = background;
    this.#ctx = this.#canvas.getContext('2d', { alpha: true });

    this.#overlay = document.createElement('canvas');
    this.#overlay.className = 'sse-overlay';
    this.#overlay.width = this.#width;
    this.#overlay.height = this.#height;
    this.#octx = this.#overlay.getContext('2d');

    this.#wrap.appendChild(this.#canvas);
    this.#wrap.appendChild(this.#overlay);
    this.#scroll.appendChild(this.#wrap);
    main.appendChild(this.#scroll);

    const side = document.createElement('div');
    side.className = 'sse-side';

    const propsPanel = document.createElement('div');
    propsPanel.className = 'sse-panel';
    const propsTitle = document.createElement('h3');
    propsTitle.textContent = 'Sheet';
    this.#propsBox = document.createElement('div');
    propsPanel.appendChild(propsTitle);
    propsPanel.appendChild(this.#propsBox);

    const controlsPanel = document.createElement('div');
    controlsPanel.className = 'sse-panel';
    const controlsTitle = document.createElement('h3');
    controlsTitle.textContent = 'Controls';
    controlsPanel.appendChild(controlsTitle);
    this.#statusBox = document.createElement('div');
    this.#statusBox.className = 'sse-status';
    this.#buildControls(controlsPanel);
    controlsPanel.appendChild(this.#statusBox);

    side.appendChild(propsPanel);
    side.appendChild(controlsPanel);

    this.#root.appendChild(main);
    this.#root.appendChild(side);

    const container = options.container
      ? (typeof options.container === 'string'
          ? document.getElementById(options.container)
          : options.container)
      : null;
    if (container) container.appendChild(this.#root);

    this.#bindEvents();
    this.#renderSheet();
    this.#renderProperties();
  }

  // =========================================================
  // Public API
  // =========================================================

  get name() { return this.#name; }
  set name(name) {
    this.#name = name;
    this.#dispatch('change');
  }

  get sprites() { return this.#sprites; }

  get background() { return this.#canvas.style.background; }
  set background(bkg) {
    this.#canvas.style.background = bkg;
    this.#dispatch('change');
  }

  get width() { return this.#width; }
  get height() { return this.#height; }

  /**
   * Attempt to resize the sheet. Returns true if the resize was applied.
   * If the new size cannot contain all sprites, an alert is shown and the
   * dimensions are left unchanged.
   */
  requestResize(width, height) {
    width = Math.max(1, Math.round(width) || 1);
    height = Math.max(1, Math.round(height) || 1);

    // Can every sprite fit inside the requested sheet?
    let maxRight = 0, maxBottom = 0;
    this.#sprites.forEach(sprite => {
      const [x, y] = sprite.position;
      const [iw, ih] = sprite.getImageSize(this.#statePadding);
      maxRight = Math.max(maxRight, x + iw);
      maxBottom = Math.max(maxBottom, y + ih);
    });

    if ((maxRight > width || maxBottom > height) && this.#sprites.size > 0) {
      alert(`The requested sheet size (${width} x ${height}) cannot contain all sprites.\n` +
            `Sprites currently extend to ${maxRight} x ${maxBottom}. Dimensions were not changed.`);
      this.#renderProperties();
      return false;
    }

    this.#width = width;
    this.#height = height;
    this.#canvas.width = width;
    this.#canvas.height = height;
    this.#overlay.width = width;
    this.#overlay.height = height;
    this.#clampZoom();
    this.#renderSheet();
    this.#dispatch('change');
    return true;
  }

  /**
   * Add a sprite to the sheet. The sprite is placed at the first free spot.
   * @returns {Sprite}
   */
  addSprite(name, width, height, origin = [0, 0]) {
    if (this.#sprites.has(name))
      throw new Error(`A sprite named "${name}" already exists.`);
    const sprite = new Sprite(name, width, height, origin);
    this.#sprites.set(name, sprite);
    this.#placeSprite(sprite);
    this.#renderSheet();
    this.#dispatch('change');
    return sprite;
  }

  removeSprite(name) {
    const removed = this.#sprites.delete(name);
    if (removed && this.#selectedSprite && this.#selectedSprite.name === name)
      this.#setSelection(null, null);
    this.#renderSheet();
    this.#dispatch('change');
    return removed;
  }

  getSprite(name) { return this.#sprites.get(name); }

  /**
   * Convenience: add a state to an existing sprite.
   */
  addState(spriteName, stateName, frames, fps = 0,
            type = SpriteState.TYPE.LOOP, easing = SpriteState.EASING.LINEAR) {
    const sprite = this.#sprites.get(spriteName);
    if (!sprite) throw new Error(`Unknown sprite "${spriteName}".`);
    sprite.addState(stateName, frames, fps, type, easing);
    this.#renderSheet();
    this.#dispatch('change');
  }

  /**
   * Which sprite & state are currently selected?
   * @returns {{sprite: Sprite|null, state: SpriteState|null}}
   */
  getSelection() {
    return { sprite: this.#selectedSprite, state: this.#selectedState };
  }

  /**
   * Convenience forwarding so consumers can listen for editor events
   * ('change', 'selectionchange') directly on the editor instance.
   * Events are dispatched from the editor's root element and bubble.
   */
  addEventListener(type, fn, options) { this.#root.addEventListener(type, fn, options); }
  removeEventListener(type, fn, options) { this.#root.removeEventListener(type, fn, options); }

  /** The editor's root DOM element. */
  get root() { return this.#root; }

  /** Vertical padding used between the states of a sprite. */
  get padding() { return this.#statePadding; }
  set padding(padding) {
    this.#statePadding = Math.max(0, Math.round(padding) || 0);
    this.#renderSheet();
    this.#dispatch('change');
  }

  /** Horizontal / vertical padding between sprites (used by autoLayout). */
  get spritePadding() { return [this.#spritePaddingX, this.#spritePaddingY]; }
  set spritePadding([x, y]) {
    this.#spritePaddingX = Math.max(0, Math.round(x) || 0);
    this.#spritePaddingY = Math.max(0, Math.round(y) || 0);
    this.#dispatch('change');
  }

  get zoom() { return this.#zoom; }
  set zoom(z) {
    this.#zoom = clamp(z, SpriteSheetEditor.MIN_ZOOM, SpriteSheetEditor.MAX_ZOOM);
    this.#applyZoom();
  }

  /** The maximum zoom-out shows the entire sheet inside the editor view. */
  fitZoom() {
    const fit = Math.min(SpriteSheetEditor.VIEW_SIZE / this.#width,
                         SpriteSheetEditor.VIEW_SIZE / this.#height);
    this.zoom = clamp(fit, SpriteSheetEditor.MIN_ZOOM, SpriteSheetEditor.MAX_ZOOM);
  }

  get showLabels() { return this.#showLabels; }
  set showLabels(show) {
    this.#showLabels = !!show;
    this.#renderOverlay();
  }

  /**
   * Rearrange all sprites into efficient rows (grouped by similar height,
   * shelf-packed left-to-right with the configured sprite padding).
   */
  autoLayout() {
    const padX = this.#spritePaddingX;
    const padY = this.#spritePaddingY;

    const sprites = [...this.#sprites.values()]
      .sort((a, b) => (b.height - a.height) || (a.width - b.width));

    let x = padX, y = padY, rowHeight = 0;
    sprites.forEach(sprite => {
      const [iw, ih] = sprite.getImageSize(this.#statePadding);
      if (x > padX && x - padX + iw + padX > this.#width) {
        // start a new row
        x = padX;
        y += rowHeight + padY;
        rowHeight = 0;
      }
      sprite.position = [x, y];
      x += iw + padX;
      rowHeight = Math.max(rowHeight, ih);
    });

    this.#renderSheet();
    this.#dispatch('change');
  }

  /** Remove every sprite from the sheet. */
  clear() {
    this.#sprites.clear();
    this.#setSelection(null, null);
    this.#renderSheet();
    this.#dispatch('change');
  }

  /** The serialize()d sheet object (JSON-ready). */
  serialize() {
    this.#renderSheet();
    const sheet = {
      spriteSheet: true,
      version: SpriteSheetEditor.VERSION,
      bitmap: {
        image: `${this.#name}.png`,
        width: this.#width,
        height: this.#height
      },
      sprites: {}
    };
    this.#sprites.values().forEach(sprite => {
      sheet.sprites[sprite.name] = sprite.serialize();
    });
    return sheet;
  }

  /**
   * Save the sheet: downloads the bitmap PNG and the describing JSON file.
   */
  async saveToFile(fileName = this.#name) {
    fileName = window.prompt('Enter the filename', fileName);
    if (!fileName) return;

    this.#renderSheet();

    // the bitmap image (labels live on the overlay canvas and are NOT included)
    const pngBlob = await new Promise(resolve => this.#canvas.toBlob(resolve, 'image/png'));
    const pngUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `${fileName}.png`;
    a.click();

    // the sprite sheet describing it
    const jsonBlob = new Blob([JSON.stringify(this.serialize(), null, 2)], { type: 'application/json' });
    const jsonUrl = URL.createObjectURL(jsonBlob);
    a.href = jsonUrl;
    a.download = `${fileName}.json`;
    a.click();

    setTimeout(() => {
      URL.revokeObjectURL(pngUrl);
      URL.revokeObjectURL(jsonUrl);
    }, 1000);
  }

  /**
   * Load a sprite sheet from a .json file. If the sheet references a bitmap
   * image and no image file is supplied, the image is fetched relative to the
   * page; frames are then extracted from it.
   *
   * @param {File} jsonFile - the sprite sheet JSON file
   * @param {File} [imageFile] - optional bitmap image to use instead
   */
  async loadFromFile(jsonFile, imageFile = null) {
    const sheet = JSON.parse(await jsonFile.text());
    if (!sheet.spriteSheet) throw new Error('Not a sprite sheet file.');

    this.#sprites.clear();
    this.#setSelection(null, null);

    // Resize to the sheet's bitmap dimensions
    this.requestResize(sheet.bitmap.width, sheet.bitmap.height);

    // Obtain the source pixels (if possible) so frames can be extracted
    let sourceData = null;
    try {
      let blob = imageFile || null;
      if (!blob && sheet.bitmap.image) blob = await (await fetch(sheet.bitmap.image)).blob();
      if (blob) {
        const bmp = await createImageBitmap(blob);
        const c = document.createElement('canvas');
        c.width = bmp.width; c.height = bmp.height;
        const cx = c.getContext('2d', { willReadFrequently: true });
        cx.drawImage(bmp, 0, 0);
        sourceData = cx.getImageData(0, 0, c.width, c.height);
      }
    } catch (e) {
      console.warn('SpriteSheetEditor: could not load the bitmap image; frames will be empty.', e);
    }

    for (const [spriteName, def] of Object.entries(sheet.sprites || {})) {
      const sprite = new Sprite(spriteName, def.size[0], def.size[1], def.origin);
      let firstOffset = null;
      for (const [stateName, arr] of Object.entries(def.states || {})) {
        const frameCount = arr.length >= 3 ? arr[2] : 1;
        const fps = arr.length >= 4 ? arr[3] : 0;
        const type = arr.length >= 5 ? arr[4] : SpriteState.TYPE.STATIC;
        const easing = arr.length >= 6 ? arr[5] : SpriteState.EASING.LINEAR;
        const frames = this.#extractFrames(sourceData, arr, sprite.width, sprite.height, frameCount);
        sprite.addState(stateName, frames, fps, type, easing);
        if (firstOffset === null) firstOffset = [arr[0], arr[1]];
      }
      if (firstOffset) sprite.position = firstOffset;
      this.#sprites.set(spriteName, sprite);
    }

    this.#renderSheet();
    this.#renderProperties();
    this.#dispatch('change');
  }

  /** Extract per-frame ImageData from a loaded sheet bitmap. */
  #extractFrames(sourceData, arr, frameW, frameH, frameCount) {
    if (!sourceData || frameW <= 0 || frameH <= 0) return [];
    const frames = [];
    try {
      const c = document.createElement('canvas');
      c.width = frameW; c.height = frameH;
      const cx = c.getContext('2d', { willReadFrequently: true });
      for (let i = 0; i < frameCount; i++) {
        const x = arr[0] + i * frameW;
        const y = arr[1];
        if (x + frameW > sourceData.width || y + frameH > sourceData.height) break;
        cx.clearRect(0, 0, frameW, frameH);
        cx.putImageData(sourceData, -x, -y);
        frames.push(cx.getImageData(0, 0, frameW, frameH));
      }
    } catch (e) {
      console.warn('SpriteSheetEditor: failed to extract frames.', e);
    }
    return frames;
  }

  // =========================================================
  // Internals
  // =========================================================

  #dispatch(type) {
    this.#root.dispatchEvent(new CustomEvent(type, { bubbles: true }));
  }

  /** Place a new sprite at the first free spot (scan downward). */
  #placeSprite(sprite) {
    const [iw, ih] = sprite.getImageSize(this.#statePadding);
    const height = Math.max(ih, 1);
    sprite.position = [this.#spritePaddingX, this.#spritePaddingY];
    let guard = 0;
    while (this.#overlapsAny(sprite) && sprite.position[1] + height <= this.#height && guard++ < 10000) {
      sprite.position = [this.#spritePaddingX, sprite.position[1] + height + this.#spritePaddingY];
    }
  }

  #spriteRect(sprite) {
    const [x, y] = sprite.position;
    const [w, h] = sprite.getImageSize(this.#statePadding);
    return { x, y, w, h: Math.max(h, sprite.height) };
  }

  #overlapsAny(sprite) {
    const r = this.#spriteRect(sprite);
    if (r.w <= 0 || r.h <= 0) return false;
    for (const other of this.#sprites.values()) {
      if (other === sprite) continue;
      const o = this.#spriteRect(other);
      if (o.w <= 0 || o.h <= 0) continue;
      if (r.x < o.x + o.w && o.x < r.x + r.w &&
          r.y < o.y + o.h && o.y < r.y + r.h) return true;
    }
    return false;
  }

  #spriteAt(x, y) {
    for (const sprite of this.#sprites.values()) {
      const r = this.#spriteRect(sprite);
      if (r.w > 0 && r.h > 0 && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)
        return sprite;
    }
    return null;
  }

  /** Index of the state row containing the given sheet-space y (relative to sprite). */
  #stateIndexAt(sprite, yRel) {
    const row = Math.floor(yRel / (sprite.height + this.#statePadding));
    return clamp(row, 0, Math.max(0, sprite.states.size - 1));
  }

  #toSheetCoords(e) {
    const rect = this.#canvas.getBoundingClientRect();
    return [
      (e.clientX - rect.left) * (this.#canvas.width / rect.width),
      (e.clientY - rect.top) * (this.#canvas.height / rect.height)
    ];
  }

  /** Snap a candidate position to nearby edges of other sprites / the sheet. */
  #snapPosition(x, y, sprite) {
    const T = SpriteSheetEditor.SNAP_THRESHOLD;
    const [w, h] = [this.#spriteRect(sprite).w, this.#spriteRect(sprite).h];

    const others = [...this.#sprites.values()]
      .filter(s => s !== sprite)
      .map(s => this.#spriteRect(s));

    const snapAxis = (value, size, extent, horizontal) => {
      let best = value, bestDist = T + 1;
      const candidates = [0, Math.max(0, extent - size)];
      others.forEach(o => {
        if (horizontal)
          candidates.push(o.x, o.x + o.w - size, o.x + (o.w - size) / 2);
        else
          candidates.push(o.y, o.y + o.h - size, o.y + (o.h - size) / 2);
      });
      candidates.forEach(c => {
        const d = Math.abs(c - value);
        if (d <= T && d < bestDist) { bestDist = d; best = c; }
      });
      return best;
    };

    const nx = clamp(snapAxis(Math.round(x), w, this.#width, true), 0, Math.max(0, this.#width - w));
    const ny = clamp(snapAxis(Math.round(y), h, this.#height, false), 0, Math.max(0, this.#height - h));
    return [nx, ny];
  }

  #setSelection(sprite, state) {
    this.#selectedSprite = sprite;
    this.#selectedState = state;
    this.#renderProperties();
    this.#renderOverlay();
    this.#dispatch('selectionchange');
  }

  // ----- events -----

  #bindEvents() {
    this.#canvas.addEventListener('mousedown', e => this.#onPointerDown(e));
    document.addEventListener('mousemove', e => this.#onPointerMove(e));
    document.addEventListener('mouseup', e => this.#onPointerUp(e));
    document.addEventListener('keydown', e => this.#onKeyDown(e));
  }

  #onPointerDown(e) {
    if (e.button !== 0) return;
    const [x, y] = this.#toSheetCoords(e);
    const sprite = this.#spriteAt(x, y);

    if (!sprite) {
      if (this.#selectedSprite) this.#setSelection(null, null);
      this.#press = null;
      return;
    }

    const stateName = [...sprite.states.keys()][this.#stateIndexAt(sprite, y - sprite.position[1])];
    const wasSelected = sprite === this.#selectedSprite;
    this.#setSelection(sprite, sprite.getState(stateName));

    this.#press = {
      x, y, sprite, wasSelected,
      origPos: [...sprite.position],
      moved: false
    };
    this.#dragInvalid = false;
    e.preventDefault();
  }

  #onPointerMove(e) {
    if (!this.#press) return;
    const [x, y] = this.#toSheetCoords(e);
    const p = this.#press;

    if (!p.moved && Math.abs(x - p.x) + Math.abs(y - p.y) > 4)
      p.moved = true;

    if (p.moved) {
      const sprite = p.sprite;
      let nx = p.origPos[0] + Math.round(x - p.x);
      let ny = p.origPos[1] + Math.round(y - p.y);
      [nx, ny] = this.#snapPosition(nx, ny, sprite);
      sprite.position = [nx, ny];
      this.#dragInvalid = this.#overlapsAny(sprite);
      this.#renderSheet();
      this.#renderOverlay();
    }
  }

  #onPointerUp(e) {
    const p = this.#press;
    this.#press = null;
    if (!p) return;

    if (p.moved) {
      if (this.#dragInvalid) {
        // overlapping placement is not allowed: revert
        p.sprite.position = p.origPos;
        this.#flashStatus('Sprites cannot overlap - placement reverted.');
      }
      this.#dragInvalid = false;
      this.#renderSheet();
      this.#renderOverlay();
      this.#dispatch('change');
    } else if (p.wasSelected) {
      // clicking an already-selected state unselects it
      this.#setSelection(null, null);
    }
  }

  #onKeyDown(e) {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      const sprite = this.#selectedSprite;
      if (!sprite) return;
      const count = sprite.states.size;
      if (window.confirm(`Delete sprite "${sprite.name}" and its ${count} state${count === 1 ? '' : 's'}?`)) {
        this.removeSprite(sprite.name);
      }
    }
  }

  // ----- rendering -----

  /** Rebuild the sheet bitmap and blit it to the visible canvas. */
  #renderSheet() {
    const scratch = new OffscreenCanvas(this.#width, this.#height);
    const ctx = scratch.getContext('2d', { alpha: true });

    this.#sprites.values().forEach(sprite => {
      const [x, y] = sprite.position;
      const [w, h] = sprite.getImageSize(this.#statePadding);
      if (w > 0 && h > 0 && x < this.#width && y < this.#height)
        sprite.draw(ctx, [x, y], this.#statePadding);
    });

    this.#bitmap = scratch;

    // keep the visible canvas in sync, then composite
    if (this.#canvas.width !== this.#width || this.#canvas.height !== this.#height) {
      this.#canvas.width = this.#width;
      this.#canvas.height = this.#height;
      this.#overlay.width = this.#width;
      this.#overlay.height = this.#height;
    }
    this.#ctx.clearRect(0, 0, this.#width, this.#height);
    this.#ctx.drawImage(scratch, 0, 0);

    this.#renderOverlay();
  }

  #renderOverlay() {
    const ctx = this.#octx;
    ctx.clearRect(0, 0, this.#width, this.#height);
    const lw = Math.max(1, 1 / this.#zoom);
    ctx.lineWidth = lw;

    // labels (overlay only - never part of the exported bitmap)
    if (this.#showLabels) {
      ctx.font = `${Math.max(10, 11 / Math.min(1, this.#zoom))}px system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      this.#sprites.values().forEach(sprite => {
        const r = this.#spriteRect(sprite);
        if (r.w <= 0 && r.h <= 0) return;

        // sprite name, centered over its states
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        const label = sprite.name;
        const tw = ctx.measureText(label).width;
        let lx = r.x + r.w / 2 - tw / 2;
        let ly = r.y - 14;
        if (ly < 0) ly = r.y + 2;
        ctx.fillRect(lx - 2, ly - 1, tw + 4, 13);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, lx, ly);

        // state names, top-left of each state row
        let i = 0;
        sprite.states.forEach(state => {
          const sy = r.y + i * (sprite.height + this.#statePadding);
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(r.x + 1, sy + 1, ctx.measureText(state.name).width + 4, 12);
          ctx.fillStyle = '#ffe9a8';
          ctx.fillText(state.name, r.x + 3, sy + 2);
          i++;
        });
      });
    }

    // selection outlines
    const sprite = this.#selectedSprite;
    if (sprite) {
      const r = this.#spriteRect(sprite);
      ctx.strokeStyle = this.#dragInvalid ? '#e02020' : '#00c8ff';
      ctx.strokeRect(r.x - lw / 2, r.y - lw / 2, r.w + lw, Math.max(r.h, 1) + lw);

      if (this.#selectedState && sprite.states.has(this.#selectedState.name)) {
        let i = 0, found = null;
        for (const name of sprite.states.keys()) {
          if (name === this.#selectedState.name) { found = i; break; }
          i++;
        }
        const state = sprite.getState(this.#selectedState.name);
        const [sw] = state.getImageSize();
        const sy = r.y + found * (sprite.height + this.#statePadding);
        ctx.strokeStyle = '#ffb400';
        ctx.strokeRect(r.x - lw / 2, sy - lw / 2, Math.max(sw, 1) + lw, sprite.height + lw);
      }
    }
  }

  #clampZoom() {
    this.#zoom = clamp(this.#zoom, SpriteSheetEditor.MIN_ZOOM, SpriteSheetEditor.MAX_ZOOM);
    this.#applyZoom();
  }

  #applyZoom() {
    const w = this.#width * this.#zoom;
    const h = this.#height * this.#zoom;
    for (const c of [this.#canvas, this.#overlay]) {
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }
    this.#wrap.style.width = `${w}px`;
    this.#wrap.style.height = `${h}px`;
    const zoomInput = this.#root.querySelector('.sse-zoom');
    if (zoomInput) zoomInput.value = Math.round(this.#zoom * 100);
    const zoomLabel = this.#root.querySelector('.sse-zoom-label');
    if (zoomLabel) zoomLabel.textContent = `${Math.round(this.#zoom * 100)}%`;
    this.#renderOverlay();
  }

  #flashStatus(message) {
    this.#statusBox.textContent = message;
    clearTimeout(this.#statusTimer);
    this.#statusTimer = setTimeout(() => { this.#statusBox.textContent = ''; }, 2500);
  }

  // ----- controls -----

  #buildControls(panel) {
    const addField = (labelText) => {
      const field = document.createElement('div');
      field.className = 'sse-field';
      const label = document.createElement('label');
      label.textContent = labelText;
      field.appendChild(label);
      panel.appendChild(field);
      return field;
    };

    // zoom
    const zoomField = addField('Zoom');
    const zoomOut = document.createElement('button');
    zoomOut.textContent = '−';
    zoomOut.title = 'Zoom out';
    const zoomIn = document.createElement('button');
    zoomIn.textContent = '+';
    zoomIn.title = 'Zoom in';
    const zoomFit = document.createElement('button');
    zoomFit.textContent = 'Fit';
    zoomFit.title = 'Zoom so the entire sheet fits in the editor view';
    const zoomSlider = document.createElement('input');
    zoomSlider.type = 'range';
    zoomSlider.className = 'sse-zoom';
    zoomSlider.min = Math.round(SpriteSheetEditor.MIN_ZOOM * 100);
    zoomSlider.max = SpriteSheetEditor.MAX_ZOOM * 100;
    zoomSlider.step = 5;
    zoomSlider.value = 100;
    const zoomLabel = document.createElement('span');
    zoomLabel.className = 'sse-zoom-label';
    zoomLabel.textContent = '100%';

    zoomOut.addEventListener('click', () => { this.zoom = this.#zoom / 1.25; });
    zoomIn.addEventListener('click', () => { this.zoom = this.#zoom * 1.25; });
    zoomFit.addEventListener('click', () => this.fitZoom());
    zoomSlider.addEventListener('input', () => { this.zoom = zoomSlider.value / 100; });

    zoomField.append(zoomOut, zoomIn, zoomFit, zoomSlider, zoomLabel);

    // labels toggle
    const labelField = addField('Labels');
    const labelsToggle = document.createElement('input');
    labelsToggle.type = 'checkbox';
    labelsToggle.checked = this.#showLabels;
    labelsToggle.addEventListener('change', () => { this.showLabels = labelsToggle.checked; });
    labelField.appendChild(labelsToggle);
    const labelsHint = document.createElement('span');
    labelsHint.textContent = 'Show sprite & state labels (overlay only)';
    labelsHint.style.color = '#666';
    labelField.appendChild(labelsHint);

    const sep1 = document.createElement('div');
    sep1.className = 'sse-sep';
    panel.appendChild(sep1);

    // paddings
    const statePadField = addField('State pad Y');
    const statePad = document.createElement('input');
    statePad.type = 'number'; statePad.min = 0; statePad.value = this.#statePadding;
    statePad.addEventListener('change', () => { this.padding = +statePad.value; });
    statePadField.appendChild(statePad);

    const padXField = addField('Sprite pad X');
    const padX = document.createElement('input');
    padX.type = 'number'; padX.min = 0; padX.value = this.#spritePaddingX;
    padX.addEventListener('change', () => { this.#spritePaddingX = Math.max(0, +padX.value || 0); });
    padXField.appendChild(padX);

    const padYField = addField('Sprite pad Y');
    const padY = document.createElement('input');
    padY.type = 'number'; padY.min = 0; padY.value = this.#spritePaddingY;
    padY.addEventListener('change', () => { this.#spritePaddingY = Math.max(0, +padY.value || 0); });
    padYField.appendChild(padY);

    const sep2 = document.createElement('div');
    sep2.className = 'sse-sep';
    panel.appendChild(sep2);

    // buttons
    const buttons = document.createElement('div');
    buttons.className = 'sse-buttons';

    const autoLayoutBtn = document.createElement('button');
    autoLayoutBtn.textContent = 'Auto layout';
    autoLayoutBtn.title = 'Rearrange sprites into efficient rows';
    autoLayoutBtn.addEventListener('click', () => this.autoLayout());

    const saveBtn = document.createElement('button');
    saveBtn.textContent = 'Save';
    saveBtn.addEventListener('click', () => this.saveToFile());

    const loadBtn = document.createElement('button');
    loadBtn.textContent = 'Load';
    this.#loadInput = document.createElement('input');
    this.#loadInput.type = 'file';
    this.#loadInput.accept = '.json,application/json';
    this.#loadInput.style.display = 'none';
    this.#loadInput.addEventListener('change', () => {
      const file = this.#loadInput.files[0];
      if (file) this.loadFromFile(file).catch(err => alert(`Failed to load: ${err.message}`));
      this.#loadInput.value = '';
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.textContent = 'Delete selected';
    deleteBtn.addEventListener('click', () => {
      const sprite = this.#selectedSprite;
      if (!sprite) { this.#flashStatus('Nothing selected.'); return; }
      if (window.confirm(`Delete sprite "${sprite.name}" and its ${sprite.states.size} state(s)?`))
        this.removeSprite(sprite.name);
    });

    buttons.append(autoLayoutBtn, saveBtn, loadBtn, deleteBtn);
    panel.appendChild(buttons);
  }

  // ----- properties box -----

  #field(labelText, parent) {
    const field = document.createElement('div');
    field.className = 'sse-field';
    const label = document.createElement('label');
    label.textContent = labelText;
    field.appendChild(label);
    parent.appendChild(field);
    return field;
  }

  #numberInput(parent, value, min, onChange) {
    const input = document.createElement('input');
    input.type = 'number';
    if (min != null) input.min = min;
    input.value = value;
    input.addEventListener('change', () => onChange(+input.value, input));
    parent.appendChild(input);
    return input;
  }

  #textInput(parent, value, onChange) {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;
    input.addEventListener('change', () => onChange(input.value, input));
    parent.appendChild(input);
    return input;
  }

  #selectInput(parent, value, options, onChange) {
    const select = document.createElement('select');
    options.forEach(opt => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      if (opt.value === value) o.selected = true;
      select.appendChild(o);
    });
    select.addEventListener('change', () => onChange(select.value));
    parent.appendChild(select);
    return select;
  }

  #renderProperties() {
    const box = this.#propsBox;
    box.textContent = '';
    const title = this.#propsBox.parentElement.querySelector('h3');
    const sel = this.getSelection();

    if (!sel.sprite) {
      if (title) title.textContent = 'Sheet';
      this.#renderSheetProperties(box);
      return;
    }

    if (title) title.textContent = 'Sprite';
    this.#renderSpriteProperties(box, sel.sprite);

    if (sel.state) {
      const sep = document.createElement('div');
      sep.className = 'sse-sep';
      box.appendChild(sep);
      this.#renderStateProperties(box, sel.state);
    }
  }

  #renderSheetProperties(box) {
    const nameField = this.#field('Name', box);
    this.#textInput(nameField, this.#name, value => {
      if (!value.trim()) return;
      this.#name = value.trim();
      this.#dispatch('change');
    });

    const wField = this.#field('Width', box);
    this.#numberInput(wField, this.#width, 1, (value, input) => {
      if (!this.requestResize(value, this.#height)) input.value = this.#width;
    });

    const hField = this.#field('Height', box);
    this.#numberInput(hField, this.#height, 1, (value, input) => {
      if (!this.requestResize(this.#width, value)) input.value = this.#height;
    });

    const info = document.createElement('div');
    info.className = 'sse-status';
    info.textContent = `${this.#sprites.size} sprite(s). Click a sprite to select it; drag to move.`;
    box.appendChild(info);
  }

  #renderSpriteProperties(box, sprite) {
    const nameField = this.#field('Sprite name', box);
    this.#textInput(nameField, sprite.name, (value, input) => {
      const newName = value.trim();
      if (!newName || newName === sprite.name) { input.value = sprite.name; return; }
      if (this.#sprites.has(newName)) {
        alert(`A sprite named "${newName}" already exists.`);
        input.value = sprite.name;
        return;
      }
      this.#sprites.delete(sprite.name);
      sprite.name = newName;
      this.#sprites.set(newName, sprite);
      this.#renderProperties();
      this.#renderSheet();
      this.#dispatch('change');
    });

    const sizeField = this.#field('Size', box);
    this.#numberInput(sizeField, sprite.width, 1, value => {
      sprite.width = Math.max(1, Math.round(value) || 1);
      this.#renderSheet();
      this.#dispatch('change');
    });
    this.#numberInput(sizeField, sprite.height, 1, value => {
      sprite.height = Math.max(1, Math.round(value) || 1);
      this.#renderSheet();
      this.#dispatch('change');
    });

    const originField = this.#field('Origin', box);
    this.#numberInput(originField, sprite.origin[0], 0, value => {
      sprite.origin = [Math.max(0, Math.round(value) || 0), sprite.origin[1]];
      this.#dispatch('change');
    });
    this.#numberInput(originField, sprite.origin[1], 0, value => {
      sprite.origin = [sprite.origin[0], Math.max(0, Math.round(value) || 0)];
      this.#dispatch('change');
    });
  }

  #renderStateProperties(box, state) {
    const nameField = this.#field('State name', box);
    this.#textInput(nameField, state.name, (value, input) => {
      const sprite = this.#selectedSprite;
      const newName = value.trim();
      if (!newName || newName === state.name) { input.value = state.name; return; }
      if (sprite.states.has(newName)) {
        alert(`A state named "${newName}" already exists on this sprite.`);
        input.value = state.name;
        return;
      }
      // re-key the states map, preserving order
      const old = [...sprite.states.entries()];
      sprite.states.clear();
      old.forEach(([key, st]) => {
        if (key === state.name) { state.name = newName; sprite.states.set(newName, st); }
        else sprite.states.set(key, st);
      });
      this.#renderProperties();
      this.#renderSheet();
      this.#dispatch('change');
    });

    const fpsField = this.#field('Frame rate', box);
    this.#numberInput(fpsField, state.frameRate, 0, value => {
      state.frameRate = Math.max(0, +value || 0);
      this.#dispatch('change');
    });

    const typeField = this.#field('Type', box);
    this.#selectInput(typeField, state.type,
      Object.values(SpriteState.TYPE).map(t => ({ value: t, label: t })),
      value => { state.type = value; this.#dispatch('change'); });

    const easingField = this.#field('Easing', box);
    this.#selectInput(easingField, state.easing,
      Object.values(SpriteState.EASING).map(e => ({ value: e, label: e })),
      value => { state.easing = value; this.#dispatch('change'); });
  }
}