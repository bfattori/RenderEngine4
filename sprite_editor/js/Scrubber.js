
export default class Scrubber {
  #frames = [];
  #frameSet;
  #frameCounter;
  #currentFrame = 0;
  #editor = null;
  #grid = null;
  
  constructor(editor) {
    this.#editor = editor;
    this.#grid = editor.grid;

    this.#frameSet = document.getElementById('frames');
    this.#frameCounter = document.getElementById('frame-number');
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

  set currentFrame(num) {
    this.#currentFrame = num;
    this.#setToFrame(num);
  }

  addNewFrame() {
    this.spriteEditor.triggerHandler('addFrame');  
    
    // whatever is in the grid, save it to the current frame
    if (this.grid.hasImage)
      this.#frames.splice(this.#currentFrame, 0, {
        width: this.grid.cellsX,
        height: this.grid.cellsY,
        image: this.grid.previewImage
      });

    this.#currentFrame++;
    this.#updateFrames();

    this.grid.clear();
  }

  copyGridToFrame() {
    let proceed = true;
    if (this.grid.hasImage && !this.#okayToOverwrite())
      proceed = false;

    if (proceed) {
      this.spriteEditor.triggerHandler('copyIntoFrame');
      this.#frames[this.#currentFrame] = {
        width: this.grid.cellsX,
        height: this.grid.cellsY,
        image: this.grid.previewImage
      };

      this.#updateFrames();
    }
  }

  deleteFrame(num) {
    num = num || this.#currentFrame;
    if (num < 0 || num > this.#frames.length || this.#currentFrame === 0) return;
    if (this.#okayToDelete()) {
      this.spriteEditor.triggerHandler('deleteFrame', num);
      this.#frames.splice(num, 1);

      if (num === this.#currentFrame && this.#currentFrame > this.#frames.length - 1)
        this.#currentFrame = this.#frames.length - 1;

      this.#updateFrames();
    }
  }

  #setToFrame(num) {
    if (num < 0 || num > this.#frames.length - 1) return;
    this.grid.loadContentsFromImage(this.#frames[num].image, false);
  }

  #updateFrames() {
    this.#frameSet.innerHTML = '';
    this.#frames.forEach((frame, idx) => {
      const out = document.createElement('canvas');
      out.width = this.grid.cellsX;
      out.height = this.grid.cellsY;
      out.getContext('2d').putImageData(frame.image, 0, 0);

      const f = document.createElement("div");
      f.__frame = 
      f.classList.add('frame');
      f.appendChild(out);

      this.#frameSet.appendChild(f);
      f.addEventListener('click', (e) => {
        this.#setToFrame(idx - 1);
      });

      idx++;
    }); 
    this.#frameCounter.textContent = `Frames: ${this.#frames.length}`;
  }

  #okayToOverwrite() {
    return window.confirm('Are you sure you want to replace the current frame?');
  }

  #okayToDelete() {
    return window.confirm('Are you sure you want to delete the current frame?');
  }
}