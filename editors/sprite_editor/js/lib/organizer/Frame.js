import TrackItem from './TrackItem.js';
import FrameLayer from './FrameLayer.js';

export default class Frame extends TrackItem {
  static #needsRefresh = [];
  static #waiting = null;

  #width;
  #height;
  #frameFPS = 30;
  #frameNum;
  #frameImage;
  #layerImage;
  #layers = [];
  #activeLayer = 0;
  #group = null;
  #combinedImage = null;
  #layersMgr = null;
  #scratch = null;

  constructor(organizer, idx, width, height, spriteName, color) {
    super(organizer, idx, TrackItem.Frame, spriteName, color);
    this.#layersMgr = organizer.layersOrganizer;
    this.#width = width;
    this.#height = height;

    // scratch canvas for generating different views of the frame
    this.#scratch = new OffscreenCanvas(width, height);
    
    // add a new layer
    this.addLayer();

    this.organizer.spriteEditor.addHandler(this, 'gridResized', (cellsX, cellsY) => {
      this.#width = cellsX;
      this.#height = cellsY;
      this.#scratch.width = cellsX;
      this.#scratch.height = cellsY;
    });
  }

  /**
   * The layers organizer
   * @Returns {LayersOrganizer}
   */
  get layersMgr() {
    return this.#layersMgr;
  }

  /**
   * Set the associated layers manager for this frame
   * @param {LayersOrganizer} mgr - The layers organizer
   */
  set layersMgr(mgr) {
    this.#layersMgr = mgr;
  }

  /**
   * Set the frame group (animation state) this frame is a part of
   * @param {FrameGroup} group - The frame group
   */
  set group(group) {
    this.#group = group;
  }

  /**
   * Get the group this frame is associated with
   * @returns {FrameGroup} The frame group
   */
  get group() {
    return this.#group;
  }

  /**
   * Sets the index of this frame within a group.
   * @param {number} num - The frame number
   */
  set frameNum(num) {
    this.#frameNum = num;
  }

  /**
   * Get this frame's number within a frame group
   * @returns {number} The frame number
   */
  get frameNum() {
    return this.#frameNum;
  }

  /**
   * Get the width of the frame
   * @returns {number} The width of the frame in pixels
   */
  get width() {
    return this.#width;
  }

  /**
   * Get the height of the frame
   * @returns {number} The height of the frame in pixels
   */
  get height() {
    return this.#height;
  }

  /**
   * Get the image for the active layer _only_
   * @returns {ImageData} The layer's raw image data array
   */
  get activeLayerImageData() {
    return this.#layers[this.#activeLayer].rawImageData;
  }

  /**
   * Used to update the layer image when edits are propagated
   * @param {ImageData} image - The image data array
   */
  updateActiveLayerImageData(image) {
    if (this.#layers.length > 0)
      this.#layers[this.#activeLayer].setThumbnail(image);
    setTimeout(async() => await this.redrawImages(), 0);
  }

  /**
   * Get the alpha-friendly bitmap image for the active frame
   * @returns {ImageBitmap} An image bitmap containing alpha channels
   */
  get activeLayerImageBitmap() {
    return this.#layerImage;
  }

  /**
   * Get the image displayed in the editor preview. This is an
   * image made up of all but the visible layers.
   * @returns {ImageData}
   */
  get editorPreviewImage() {
    return this.#combinedImage;
  }

  /**
   * Get the image displayed in the workspace organizer. This is an
   * image made up of all the layers, regardless of visibility.
   * @returns {ImageData}
   */
  get workspaceImage() {
    return this.#frameImage;
  }

  /**
   * Set the frame's playback rate
   * @param {number} framesPerSecond - The frame rate in frames per second
   */
  set fps(framesPerSecond) {
    this.#frameFPS = framesPerSecond;
  }

  /**
   * Get the frame's playback rate
   * @returns {number} The playback speed in frames per second
   */
  get fps() {
    return this.#frameFPS;
  }

  /**
   * Get the active layer for the frame
   * @returns {FrameLayer} The active layer
   */
  get activeLayer() {
    return this.#layers[this.#activeLayer];
  }

  /**
   * Set the active layer of the frame by specifying the `FrameLayer`
   * @param {FrameLayer} layer - the layer to make active
   */
  set activeLayer(layer) {
    this.#activeLayer = this.#layers.indexOf(layer);
    if (this.organizer.grid && this.activeLayerImageData) {
      // with a grid reference, and the image data for the active layer,
      // update the grid content array to edit the layer's data
      const newGridContent = this.organizer.grid.getContentArrayFrom(this.activeLayerImageData);
      this.organizer.grid.setContentArray(newGridContent);
    } else if (!this.activeLayerImageData) {
      // without image data, we clear the grid but don't trigger an internal redraw
      this.organizer.grid.clear(false);
      // we do the draw ourselves to prevent event triggering
      this.organizer.grid.draw();
    }
  }

  /**
   * Sets the active layer by index
   * @param {number} idx - The layer index
   */
  set activeLayerNum(idx) {
    this.activeLayer = this.#layers[idx];
  }

  /**
   * Get the active layer index
   * @returns {number} The index of the active layer
   */
  get activeLayerNum() {
    return this.#activeLayer;
  }

  /**
   * Get the collection of layers in the frame
   * @returns {Array<FrameLayer>} The layers
   */
  get layers() {
    return this.#layers;
  }

  /**
   * Set the collection of layers
   * @param {Array<FrameLayer>} layers - An array of frame layers
   */
  set layers(layers) {
    this.#layers = layers;
    layers.forEach(layer => { 
      // assign the layers to this frame
      layer.frame = this;
    });
  }

  getLayerIndex(layer) {
    return this.#layers.indexOf(layer);
  }

  getLayerAt(idx) {
    return this.#layers[idx];    
  }

  get firstLayer() {
    return this.getLayerAt(0);
  }

  get lastLayer() {
    return this.getLayerAt(this.#layers.length - 1);
  }

  /**
   * Frames have exactly one frame
   * @returns {number} 1
   */
  get count() { return 1; }

  set selected(state) {
    super.selected = state;
    this.setSelected(state);
  }

  /**
   * Returns whether or not the frame is selected
   * @returns {boolean}
   */
  get selected() {
    return super.selected;
  }

  /**
   * Empty the layers for the frame
   */
  clearLayers() {
    this.#layers = [];
  }

  /**
   * Add a layer to the frame
   */
  addLayer(layer = null) {
    // set the current active frame in the layers manager
    const name = layer ? layer.name : `Layer ${this.#layers.length + 1}`;
    if (!layer)
      layer = new FrameLayer(name, this);

    layer.frame = this;
    this.#layers.push(layer);

    // FIXME: clear the undo buffer when we add a new frame. We need 
    //        a way to store events that aren't just pixel editing
    this.organizer.spriteEditor.triggerHandler('clearUndoBuffer');
  }

  /**
   * Insert a layer into the frame's layer
   * @param {FrameLayer} layer - The layer to insert
   * @param {*} at - The insertion point
   */
  insertLayer(layer, at) {
    this.#layers.splice(at, 0, layer);
    layer.frame = this;
    this.organizer.spriteEditor.triggerHandler('clearUndoBuffer');
  }

  /**
   * Delete a layer from the frame's layers
   * @param {FrameLayer} layer - The layer to delete (defaults to the active layer)
   * @returns 
   */
  deleteLayer(layer = this.activeLayer) {
    if (this.#layers.length === 1) return;

    // find the layer
    const idx = this.#layers.indexOf(layer);
    if (idx !== -1) {
      // remove the layer
      this.#layers.splice(idx, 1);
      this.spriteEditor.triggerHandler('clearUndoBuffer');

      // select the first layer in the frame
      this.firstLayer.selected = true;
    }
  }

  /**
   * Copy the layer, adding it to the end of the current frame's layers
   * and select it
   * @param {FrameLayer} layer - The layer to copy
   * @returns {FrameLayer} The newly created copy
   */
  copyLayer(layer = this.activeLayer) {
    const newLayer = FrameLayer.from(layer);
    this.addLayer(newLayer)
    return newLayer;
  }  

  mergeLayers() {
    if (window.confirm('Merge layers into one?')) {
      
    }
  }

  /**
   * Set this frame's selected status
   * @param {boolean} shiftHeld - Whether or not the shift key is held down
   */
  setSelected(state) {
    if (!this.element) return;

    if (state)
      this.element.classList.add('selected');
    else
      this.element.classList.remove('selected');

    if (this.organizer.selectedGroup && this.organizer.selectedGroup !== this.group)
      this.organizer.selectedGroup.selected = false;

    if (this.group) {
      this.organizer.trackIndex = this.group.trackIndex;
      this.group.frameIndex = this.trackIndex;
    } else
      this.organizer.trackIndex = this.trackIndex;

    // update selection
    this.#layersMgr.spriteEditor.triggerHandler('frameSelection', this.organizer.selected);

    // shift allows group selection
    if (!this.groupSelection) {

      if (!this.group)
        this.organizer.counterElement.textContent = `"${this.spriteName}" - Track index: ${this.trackIndex + 1}`;
      else
        this.organizer.counterElement.textContent = `"${this.spriteName} :: ${this.group.name}" - Frame ${this.trackIndex + 1} of ${this.group.frames.length}`;

      // freeze the organizer so it doesn't fire events
      this.organizer.frozen = true;

      // Make this frame the active frame in the layer manager
      // and select the first layer of the frame
      this.#layersMgr.frame = this;
      
      if (this.activeLayer && !this.activeLayer.isSelected) {
        this.activeLayer.selected = true;
      }

      // unfreeze the organizer
      this.organizer.frozen = false;

      // update the layer manager
      this.#layersMgr.update();

      // update the grid
      this.organizer.grid.setContentArray(this.organizer.grid.getContentArrayFrom(this.activeLayerImageData));
    } else
      this.organizer.counterElement.textContent = `${this.organizer.selected.length} frame${this.organizer.selected.length > 1 ? 's' : ''} selected`;
  }

  /**
   * Resets the editor preview image, forcing regeneration
   * the next time images are refreshed for the frame.
   */
  clearEditorPreviewImage() {
    this.#combinedImage = null;
  }

  /**
   * Get an `ImageBitmap` for the provided `ImageData`
   * @param {ImageData} imgData - Converts image data into an `ImageBitmap`
   * @returns {ImageBitmap} An image bitmap preserving alpha
   */
  async bitmapFromImageData(imgData) {
    if (imgData)
      imgData = await createImageBitmap(imgData, 0, 0, this.width, this.height);

    return imgData;
  }

  /**
   * Generates an image from the layers in the frame, optionally with visibility honored.
   * @param {boolean} ignoreVisibility - `true` to ignore layer visibility
   * @returns {ImageData}
   */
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

  /**
   * Redraws all of the images that are used in various parts
   * of the user interface to represent the frame. 
   */
  async redrawImages() {
    if (!this.element) return;

    // ImageData
    this.#combinedImage = await this.getLayeredImage();
    this.#frameImage = await this.getLayeredImage(true);

    // ImageBitmap
    if (this.activeLayer)
      this.#layerImage = await this.activeLayer.getBitmap();

    // update the frame's image
    this.element.querySelector('canvas').getContext('2d', {alpha: true}).putImageData(this.#frameImage, 0, 0);
  }

  /**
   * Draw the frame content
   * @param {HTMLElement} container - The container element for the frame
   */
  draw(container) {
    if (this.group)
      container.classList.add('group-frame');
    else 
      container.classList.add('frame');

    if (this.selected)
      container.classList.add('selected');
    
    if (!this.group)
      this.drawSpriteName(container);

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

    container.addEventListener('click', (e) => {
      this.groupSelection = e.shiftKey;
      if (!this.groupSelection) this.organizer.clearSelections();
      this.selected = !this.selected;
      e.stopPropagation();
    });
  }

  /**
   * Get an oject for saving to the IndexedDB
   * @returns {Object} A simplified object representing the frame
   */
  getSaveState() {
    const obj = super.getSaveState();
    return { ...obj,
      width: this.width,
      height: this.height,
      fps: this.fps,
      layers: this.layers.map(layer => { return layer.getSaveState(); })
    };
  }

  /**
   * Clone a `Frame` from another
   * @param {Frame} frame - The frame to clone
   * @param {number} index - The index where the clone will be placed (defaults to zero)
   * @returns {Frame} A new frame cloned from the source frame
   */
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

  /**
   * Rebuild a `Frame` from a save state object that was stored in the IndexedDB.
   * @param {Object} frame 
   * @param {LayersOrganizer} organizer 
   * @returns {Frame} The reconstructed frame
   */
  static fromSaveState(frame, organizer) {
    let layers = [];
    if (frame.layers.length > 0) {
      // copy the layers
      layers = frame.layers.map(layer => {
        const newLayer = FrameLayer.fromSaveState(layer);
        if (layer.imageData)
            newLayer.rawImageData = new ImageData(layer.imageData.data, layer.imageData.width, layer.imageData.height);
        return newLayer;
      });
    }

    const newFrame = new Frame(organizer, frame.trackIndex, frame.width, frame.height, frame.spriteName, frame.trackColor);
    if (layers.length !== 0)
      newFrame.layers = layers;

    // queue frames needing refresh
    Frame.#needsRefresh.push(newFrame);
    if (Frame.#waiting)
      clearTimeout(Frame.#waiting);
    
    Frame.#waiting = setTimeout(async () => {
      while (Frame.#needsRefresh.length > 0)
        await Frame.#needsRefresh.shift().redrawImages();
      Frame.#waiting = null;
    }, 10);

    return newFrame;
  }
}

