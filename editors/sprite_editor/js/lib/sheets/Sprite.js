import SpriteState from './SpriteState.js';

export default class Sprite {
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