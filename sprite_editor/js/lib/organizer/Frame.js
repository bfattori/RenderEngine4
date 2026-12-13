import TrackItem from './Item.js';
import FrameLayer from './FrameLayer.js';

export default class Frame extends TrackItem {
  #group = null;
  #width;
  #height;
  #frameFPS = 30;
  #frameNum;
  #frameImage;
  #layerImage;
  #layers = [];
  #activeLayer = 0;
  #combinedImage = null;
  #layersMgr = null;

  #scratch = null;

  static from(frame, index = 0) {
    let layers = [];
    if (frame.layers.length > 0) {
      // copy the layers
      layers = frame.layers.map(layer => {
        const newLayer = new FrameLayer(layer.name);
        newLayer.rawImageData = new ImageData(layer.rawImageData.data, frame.width, frame.height);
        return newLayer;
      });
    }
    
    const newFrame = new Frame(frame.organizer, index, frame.width, frame.height, frame.spriteName, frame.color);
    newFrame.layers = layers;
    newFrame.group = frame.group;
    newFrame.fps = frame.fps;
    newFrame.frameNum = frame.frameNum;
    return newFrame;
  }

  static fromSaveState(frame, organizer) {
    let layers = [];
    if (frame.layers.length > 0) {
      // copy the layers
      layers = frame.layers.map(layer => {
        const newLayer = FrameLayer.fromSaveState(layer);
        // if (layer.imageData)
        //   newLayer.rawImageData = new ImageData(layer.imageData.data, layer.imageData.width, layer.imageData.height);
        return newLayer;
      });
    }

    const newFrame = new Frame(organizer, frame.trackIndex, frame.width, frame.height, frame.spriteName, frame.trackColor);
    if (layers.length !== 0)
      newFrame.layers = layers;

    return newFrame;
  }

  constructor(organizer, idx, width, height, spriteName, color) {
    super(organizer, idx, TrackItem.Frame, spriteName, color);
    this.#layersMgr = organizer.layersOrganizer;
    this.#width = width;
    this.#height = height;
    this.#scratch = new OffscreenCanvas(width, height);
    this.addLayer();

    this.organizer.spriteEditor.addHandler(this, 'gridResized', (cellsX, cellsY) => {
      this.#width = cellsX;
      this.#height = cellsY;
      this.#scratch.width = cellsX;
      this.#scratch.height = cellsY;
    });
  }

  get layersMgr() {
    return this.#layersMgr;
  }

  set layersMgr(mgr) {
    this.#layersMgr = mgr;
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

  get activeLayerImage() {
    return this.#layers[this.#activeLayer].rawImageData;
  }

  set activeLayerImage(image) {
    this.#combinedImage = null;
    if (this.#layers.length > 0)
      this.#layers[this.#activeLayer].setThumbnail(image);
    setTimeout(async() => await this.redrawImage(), 0);
  }

  get layerImage() {
    return this.#layerImage;
  }

  get workspaceImage() {
    return this.#combinedImage;
  }

  get frameImage() {
    return this.#frameImage;
  }

  set fps(framesPerSecond) {
    this.#frameFPS = framesPerSecond;
  }

  get fps() {
    return this.#frameFPS;
  }

  get activeLayer() {
    return this.#layers[this.#activeLayer];
  }

  set activeLayer(layer) {
    this.#activeLayer = this.#layers.indexOf(layer);
    if (this.organizer.grid && this.activeLayerImage) {
      this.organizer.grid.setContentArray(this.organizer.grid.getContentArrayFrom(this.activeLayerImage));
    } else if (!this.activeLayerImage) {
      this.organizer.grid.clear(false);
      this.organizer.grid.draw();
    }
  }

  set activeLayerNum(idx) {
    this.#activeLayer = idx;
  }

  get activeLayerNum() {
    return this.#activeLayer;
  }

  get layers() {
    return this.#layers;
  }

  set layers(layers) {
    this.#layers = layers;
    layers.forEach(layer => { 
      layer.frame = this;
      layer.layersOrganizer = this.layersMgr;
    });
  }

  clearLayers() {
    this.#layers = [];
  }

  addLayer() {
    this.#layersMgr.frame = this;
    const layer = this.#layersMgr.newLayer(this.#layers.length);
    layer.frame = this;
    this.#layers.push(layer);

    this.organizer.spriteEditor.triggerHandler('clearUndoBuffer');
    this.#layersMgr.update();
    this.#layersMgr.selectedLayer = layer;
  }

  insertLayer(layer, at) {
    this.#layers.splice(at, 0, layer);
    layer.frame = this;
    this.organizer.spriteEditor.triggerHandler('clearUndoBuffer');
    this.#layersMgr.update();
  }

  deleteLayer(layer = this.activeLayer) {
    const idx = this.#layers.indexOf(layer);
    this.#layers.splice(idx, 1);
    this.organizer.spriteEditor.triggerHandler('clearUndoBuffer');
    this.#layersMgr.update();
  }

  copyLayer(layer = this.activeLayer) {
    const newLayer = FrameLayer.from(layer);
    newLayer.layersOrganizer = this;
    newLayer.frame = this;
    this.#layers.push(newLayer)
    this.organizer.spriteEditor.triggerHandler('clearUndoBuffer');
    this.#layersMgr.update();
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

      this.#layersMgr.frame = this;
      this.#layersMgr.selectedLayer = this.#layers[0];

      if (this.activeLayer.rawImageData) 
        this.organizer.grid.loadContentsFromImage(this.activeLayer.rawImageData, false);
      else
        this.organizer.grid.clear();
      this.organizer.frozen = false;

      if (!this.group)
        this.organizer.trackIndex = this.trackIndex;

      this.#layersMgr.update();
    }
  }

  clearWorkspaceImage() {
    this.#combinedImage = null;
  }

  async bitmapFromImageData(imgData) {
    return await createImageBitmap(imgData, 0, 0, this.width, this.height);
  }

  async getLayeredImage(ignoreVisibility = false) {
    const ctx = this.#scratch.getContext('2d', {alpha: true, willReadFrequently: true});
    ctx.clearRect(0, 0, this.width, this.height);
    for (let i = 0; i < this.#layers.length; i++) {
      const layer = this.#layers[i];
      if ((ignoreVisibility || layer.isVisible) && layer.rawImageData) {
        const bitmap = await this.bitmapFromImageData(layer.rawImageData);
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
      }
    }
    
    return ctx.getImageData(0, 0, this.width, this.height);
  }

  async redrawImage() {
    if (!this.element) return;

    this.#combinedImage = await this.getLayeredImage();
    this.#frameImage = await this.getLayeredImage(true);
    this.#layerImage = await this.bitmapFromImageData(this.activeLayerImage);
    this.element.querySelector('canvas').getContext('2d', {alpha: true}).putImageData(this.#frameImage, 0, 0);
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
    if (this.#combinedImage)
      ctx.putImageData(this.#combinedImage, 0, 0);
    
    container.appendChild(out);

    if (this.group) {
      const fNum = document.createElement("div");
      fNum.classList.add('frame-number');
      fNum.textContent = this.trackIndex + 1;
      container.appendChild(fNum);
    }

    if (!this.group) {
      const label = document.createElement('div');
      label.classList.add('frame-spacer');
      container.appendChild(label);
    }
  }
}

