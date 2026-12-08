import TrackItem from './Item.js';


export default class Frame extends TrackItem {
  #group = null;
  #width;
  #height;
  #image;
  #frameFPS = 30;
  #frameNum;
  #layers = [];

  static from(frame, index = 0) {
    let copy = null;
    if (frame.image) {
      // copy the image
      copy = new ImageData(new Uint8ClampedArray(frame.image.data), frame.width, frame.height, {
        colorSpace: frame.image.colorSpace
      });
    }
    
    const newFrame = new Frame(frame.organizer, index, frame.width, frame.height, copy);
    newFrame.group = frame.group;
    newFrame.fps = frame.fps;
    newFrame.frameNum = frame.frameNum;
    return newFrame;
  }

  static fromSaveState(frame, organizer) {
    const imgData = frame.imageData ? new ImageData(new Uint8ClampedArray(frame.imageData), frame.width, frame.height) : null;
    return new Frame(organizer, frame.trackIndex, frame.width, frame.height, imgData);
  }

  constructor(organizer, idx, width, height, image) {
    super(organizer, idx, TrackItem.Frame);
    this.#width = width;
    this.#height = height;
    this.#image = image;
  }

  set group(group) {
    this.#group = group;
  }

  get group() {
    return this.#group;
  }

  set frameNum(num) {
    this.#frameNum = num;
  }

  get frameNum() {
    return this.#frameNum;
  }

  get width() {
    return this.#width;
  }

  get height() {
    return this.#height;
  }

  get image() {
    return this.#image;
  }

  set image(image) {
    this.#image = image;
    if (image && this.element) {
      const canvas = this.element.firstChild;
      canvas.getContext('2d').putImageData(image, 0, 0);
    }
  }

  set fps(framesPerSecond) {
    this.#frameFPS = framesPerSecond;
  }

  get fps() {
    return this.#frameFPS;
  }

  get layers() {
    return this.#layers;
  }

  set layers(layers) {
    this.#layers = layers;
  }

  getLayer(index) {
    return this.#layers[index];
  }

  updateLayer(index, layer) {
    this.#layers[index] = layer;
  }

  get count() { return 1; }

  set selected(e) {
    super.selected = e;
    if (e)
      if (this.group && !e.fromGroup)
        this.group.selected = e;
      else
        this.setSelected(e.shiftKey);
    else if (this.element)
      this.element.classList.remove('selected');
  }

  get selected() {
    return super.selected;
  }

  getSaveState() {
    const obj = super.getSaveState();
    return { ...obj,
      imageData: this.image ? new Uint8ClampedArray(this.image.data) : null,
      width: this.width,
      height: this.height,
      fps: this.fps,
      layers: this.layers.map(layer => { return layer.getSaveState(); })
    };
  }

  setSelected(shiftHeld) {
    if (!this.element) return;
    this.element.classList.add('selected');

    if (!shiftHeld) {
      if (!this.group)
        this.organizer.counterElement.textContent = `Track index: ${this.trackIndex + 1}`;

      this.organizer.frozen = true;
      if (this.image) 
        this.organizer.grid.loadContentsFromImage(this.image, false);
      else
        this.organizer.grid.clear();
      this.organizer.frozen = false;

      if (!this.group)
        this.organizer.trackIndex = this.trackIndex;
    }
  }

  draw(container) {
    if (this.group)
      container.classList.add('group-frame');
    else 
      container.classList.add('frame');

    if (this.selected)
      container.classList.add('selected');
    
    const out = document.createElement('canvas');
    out.classList.add('bg-checkerboard-16');
    const ctx = out.getContext('2d', {
      alpha: true,
      colorType: 'unorm8'
    });
    out.width = this.#width;
    out.height = this.#height;
    ctx.imageSmoothingEnabled = false;
    if (this.#image)
      ctx.putImageData(this.#image, 0, 0);

    container.appendChild(out);

    if (this.group) {
      const fNum = document.createElement("div");
      fNum.classList.add('frame-number');
      fNum.textContent = this.trackIndex + 1;
      container.appendChild(fNum);
    }
  }
}

