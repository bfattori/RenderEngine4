export default class SpriteState {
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