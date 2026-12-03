
export default class Scrubber {
  #frames = [];
  #frameSet;
  #frameCounter;
  #currentFrame = 0;
  #editor = null;
  #grid = null;
  #noUpdate = false;
  
  constructor(editor) {
    this.#editor = editor;
    this.#grid = editor.grid;

    this.#frameSet = document.querySelector('#frames div.scroller');
    this.#frameCounter = document.getElementById('frame-number');

    editor.addHandler(this, 'updatePreview', () => { if (!this.frozen) this.saveFrame(this.#currentFrame, this.grid.previewImage); });
    this.addFrame();
  }

  get frozen() {
    return this.#noUpdate;
  }

  set frozen(f) {
    this.#noUpdate = f;
  }

  get spriteEditor() {
    return this.#editor;
  }

  get grid() {
    return this.#grid;
  }

  get currentFrame() {
    return this.#currentFrame;
  }

  get frameCount() {
    return this.#frames.length;
  }

  get frames() {
    return this.#frames;
  }

  /**
   * Set the current frame number (the frame pointer) and
   * updates the display;
   */
  set currentFrame(num) {
    this.#currentFrame = num;
    this.#setToFrame(num);
    this.#updateFrames();
  }

  /**
   * Move the frame pointer to the next frame and
   * refresh the grid with the frame's content
   */
  nextFrame() {
    this.#currentFrame = this.#currentFrame < this.#frames.length - 1 ? this.#currentFrame + 1 : this.#currentFrame;
    this.#highlightCurrentFrame();
    this.#setToFrame(this.#currentFrame);
  }

  /**
   * Move the frame pointer to the previous frame and
   * refresh the grid with the frame's content
   */
  previousFrame() {
    this.#currentFrame = this.#currentFrame !== 0 ? this.#currentFrame - 1 : this.#currentFrame;
    this.#highlightCurrentFrame();
    this.#setToFrame(this.#currentFrame);
  }

  /**
   * Save a frame to the slot number given
   * @param {number} num - The frame number
   * @param {ImageData} image - The image to store at the given frame number
   */  
  saveFrame(num, image) {
    if (this.#frames[num]) {
      this.#frames[num].image = image;
    } else {
      this.#frames[num] = {
        width: this.grid.cellsX,
        height: this.grid.cellsY,
        image: image
      }
    }

    if (image) {
      // copy into the frame's canvas
      const canvas = this.#frameSet.querySelector('div.frame.current-frame canvas');
      canvas.getContext('2d').putImageData(image, 0, 0);
    }
  }

  /**
   * Retrieve the frame at the given index
   * @param {number} num - The frame number
   * @returns {Object} An object with `width`, `height`, and `image`
   */
  getFrame(num) {
    if (!num || num < 0 || num > this.#frames.length - 1) { return null; }
    return this.#frames[num || this.#currentFrame];
  }

  /**
   * Adds a new frame to the end of the animation
   * and moves the frame pointer to it.
   */
  addFrame() {
    this.spriteEditor.triggerHandler('addFrame');

    this.#frames.length++;
    this.#currentFrame = this.#frames.length - 1;
    this.#frames[this.#currentFrame] = {
      width: this.grid.cellsX,
      height: this.grid.cellsY,
      image: null
    };
    this.#updateFrames();
    this.grid.clear();
  }

  /**
   * Insert a frame at the given frame number, moving frames to the right.
   * @param {number} num - The frame at which to insert
   */
  insertFrame(num) {
    this.frozen = true;
    this.spriteEditor.triggerHandler('insertFrame', num);

    this.#frames.splice(num, 0, {
        width: this.grid.cellsX,
        height: this.grid.cellsY,
        image: null
    });
    this.saveFrame(num);
    this.currentFrame = num;
    this.frozen = false;
  }

  /**
   * Copy the selected frame and add it to the end of the animation
   */
  copyFrame() {
    this.#frames.length++;
    this.#currentFrame = this.#frames.length - 1;
    this.#frames[this.#currentFrame] = {
      width: this.grid.cellsX,
      height: this.grid.cellsY,
      image: null
    };
    this.#updateFrames();
    this.grid.updatePreview();
  }

  /**
   * Delete the frame at the given index
   * @param {number} num - The frame to delete
   */
  deleteFrame() {
    if (this.#currentFrame === 0) return;
    if (this.#okayToDelete(this.#currentFrame)) {
      this.spriteEditor.triggerHandler('deleteFrame', this.#currentFrame + 1);
      this.#frames.splice(this.#currentFrame, 1);

      if (this.#currentFrame > this.#frames.length - 1)
        this.currentFrame = this.#frames.length - 1;
      else 
        this.#updateFrames(); // prevent double update
    }
  }

  saveAnimation() {
    
  }

  //------------------------------------------------------

  /**
   * Move the frame pointer outline to the current frame
   */
  #highlightCurrentFrame() {
    const current = this.#frameSet.querySelector('div.frame.current-frame');
    if (current)
      current.classList.remove('current-frame');
    this.#frameSet.querySelectorAll('div.frame').item(this.#currentFrame).classList.add('current-frame');
    this.#frameCounter.textContent = `Frame: ${this.#currentFrame + 1}/${this.#frames.length}`;
  }

  #setToFrame(num) {
    if (num < 0 || num > this.#frames.length - 1) return;
    this.frozen = true;
    const prevFrame = this.#currentFrame;
    if (this.#frames[num] && this.#frames[num].image)
      this.grid.loadContentsFromImage(this.#frames[num].image, false);
    this.#currentFrame = num;
    this.#highlightCurrentFrame();

    // skinning? keep skinning
    if (this.grid.onionSkin !== null)
      this.grid.onionSkin = this.#currentFrame;

    this.spriteEditor.triggerHandler('frame', this.#currentFrame, prevFrame);
    this.frozen = false;
  }

  #updateFrames() {
    this.#frameSet.innerHTML = '';
    this.#frames.forEach((frame, idx) => {
      const out = document.createElement('canvas');
      out.classList.add('bg-checkerboard-16');
      const ctx = out.getContext('2d', {
        alpha: true,
        colorType: 'float16'
      });
      out.width = this.grid.cellsX;
      out.height = this.grid.cellsY;
      ctx.imageSmoothingEnabled = false;
      if (frame.image !== null)
        ctx.putImageData(frame.image, 0, 0);

      const f = document.createElement("div");
      f.classList.add('frame');
      if (this.currentFrame === idx)
        f.classList.add('current-frame');
      f.appendChild(out);

      const fNum = document.createElement("div");
      fNum.classList.add('frame-number');
      fNum.textContent = idx + 1;
      f.appendChild(fNum);

      this.#frameSet.appendChild(f);
      f.addEventListener('click', (e) => {
        this.#setToFrame(idx - 1);
      });

      idx++;
    }); 
    this.#frameCounter.textContent = `Frame: ${this.#currentFrame + 1}/${this.#frames.length}`;
  }

  #okayToOverwrite(frame) {
    return window.confirm(`Are you sure you want to overwrite frame ${frame}?`);
  }

  #okayToDelete(frame) {
    return window.confirm(`Are you sure you want to delete frame ${frame}?`);
  }
}