
export default class FrameLayer {
  #name;
  #transparency = 100;
  #selected = false;
  #optEl = null;
  #visible = true;

  #rawImage = null;
  #thumbnail = null;

  #linkedFrame = null;
  #imgBitmap;

  constructor(name = 'Layer') {
    this.#name = name;
  }

  /**
   * Associate a frame with the layer
   * @param {Frame} frame - The frame
   */
  set frame(frame) {
    this.#linkedFrame = frame;
  }

  /**
   * Get the associated frame for this layer
   * @returns {Frame}
   */
  get frame() {
    return this.#linkedFrame;
  }

  /**
   * Get a reference to the layer manager
   * @returns {LayersOrganizer}
   */
  get layersOrganizer() {
    return this.frame?.layersMgr;
  }

  /**
   * Set the thumbnail image for the layer
   * @param {ImageData} image - The image for the frame's thumbnail
   */
  setThumbnail(image) {
    this.rawImageData = image;
    if (this.thumbnail && image) {
      this.thumbnail.getContext('2d', { alpha: true }).putImageData(image, 0, 0);
    }
  }

  /**
   * Get the thumbnail image for the layer
   * @returns {ImageData}
   */
  get thumbnail() {
    return this.#thumbnail;
  }

  /**
   * Set the raw image data for the layer
   * @param {ImageData} image - The image data
   */
  set rawImageData(image) {
    this.#rawImage = image;
  }

  /**
   * Get the raw image data for the layer
   * @returns {ImageData} 
   */
  get rawImageData() {
    return this.#rawImage;
  }

  clearBitmap() {
    if (this.#imgBitmap)
      this.#imgBitmap.close();
    
    this.#imgBitmap = null;
  }

  async getBitmap() {
    if (!this.#imgBitmap && this.rawImageData && this.isVisible) {
      this.#imgBitmap = await createImageBitmap(this.rawImageData);
    }
    return this.#imgBitmap;
  }  

  /**
   * Set the layer's name
   * @param {String} name
   */
  set name(name) {
    this.#name = name;
  }

  /**
   * Get the layer's name
   * @returns {String}
   */
  get name() {
    return this.#name;
  }

  /**
   * Set the transparency level of the layer
   * @param {number} val - The transparency level
   */
  set transparency(val) {
    this.#transparency = val;
    if (this.#optEl) {
      this.#optEl.querySelector('span.layer-meta').textContent = `${val}%`;
      if (this.tBump)
        clearTimeout(this.tBump);
      
      this.tBump = setTimeout(() => {
        this.frame.spriteEditor.grid.draw();
      }, 200);
    }
  }

  /**
   * Get the layer's transparency
   * @returns {number}
   */
  get transparency() {
    return this.#transparency;
  }

  /**
   * Set the visibility of the layer
   * @param {boolean} state - The visibility state
   */
  set isVisible(state) {
    this.#visible = state;
    const showEl = this.#optEl.querySelector('span.show-layer');
    if (!state)
      showEl.classList.add('hidden');
    else
      showEl.classList.remove('hidden');
    
    if (this.frame?.spriteEditor?.grid)
      this.frame.spriteEditor.grid.draw();

    setTimeout(async () => {
      this.layersOrganizer.spriteEditor.organizer.frozen = true;
      await this.frame.redrawImages();
      this.layersOrganizer.spriteEditor.triggerHandler('updatePreview');
      this.layersOrganizer.spriteEditor.organizer.frozen = false;
    }, 0);
  }

  /**
   * Get the state of visibility for the layer
   * @returns {boolean}
   */
  get isVisible() {
    return this.#visible;
  }

  /**
   * Set the state of text editing
   */
  set isEditingText(state) {
    this.spriteEditor.isEditingText = state;
  }

  /**
   * Is text editing happening?
   */
  get isEditingText() {
    return this.spriteEditor.isEditingText;
  }

  /**
   * Make this layer selected in the layer organizer
   * @param {boolean} state - The selected state
   */
  set selected(state) {
    this.#selected = state;
   
    if (state && this.layersOrganizer && this.layersOrganizer.selectedLayer !== this)
      this.layersOrganizer.selectedLayer = this;

    if (this.frame && state && (!this.frame.activeLayer || this.frame.activeLayer !== this)) {
      // update the linked frame
      this.frame.activeLayer = this;
      this.frame.activeLayerImageData = this.rawImageData;
    }

    // if the layer has been drawn to the organizer, update the class
    if (this.#optEl && state) {
      this.#optEl.classList.add('selected');
      document.getElementById('layer-transparency-amt').value = this.transparency;
    } else if (this.#optEl)
      this.#optEl.classList.remove('selected');
  }

  /**
   * Returns `true` if the layer is the selected layer
   */
  get isSelected() {
    return this.#selected;
  }

  /**
   * Render the layer into the layer organizer
   * @param {HTMLElement} layersContainer - The layer organizer
   */
  render(layersContainer) {
    this.#optEl = document.createElement('div');
    this.#optEl.classList.add('layer-row');
    if (this.isSelected)
      this.#optEl.classList.add('selected');
    
    const showLayer = document.createElement('span');
    showLayer.classList.add('show-layer');
    if (!this.isVisible)
      showLayer.classList.add('hidden');

    this.#thumbnail = document.createElement('canvas');
    this.#thumbnail.width = this.frame.width;
    this.#thumbnail.height = this.frame.height;
    this.#thumbnail.classList.add('swatch','bg-checkerboard-16');

    if (this.rawImageData)
      this.#thumbnail.getContext('2d', {alpha:true}).putImageData(this.rawImageData, 0, 0);

    const name = document.createElement('span');
    name.classList.add('layer-name');
    name.textContent = this.#name;
    
    const transparency = document.createElement('span');
    transparency.classList.add('layer-meta');
    transparency.textContent = `${this.#transparency}%`;

    this.#optEl.appendChild(showLayer);
    this.#optEl.appendChild(this.#thumbnail);
    this.#optEl.appendChild(name);
    this.#optEl.appendChild(transparency);

    this.#optEl.addEventListener('click', (e) => {
      if (e.target === showLayer) {
        this.isVisible = !this.isVisible;
        e.stopPropagation();
      } else if (!this.isSelected)
        this.selected = true;
    });
    
    layersContainer.appendChild(this.#optEl);
  }

  /**
   * Get a save state object to put into IndexedDB
   * @returns {Object} A simplified state to save
   */
  getSaveState() {
    return {
      image: this.rawImageData,
      name: this.name,
      transparency: this.transparency,
      isSelected: this.isSelected
    };
  }

  /**
   * Clone a layer from a source layer.
   * @param {FrameLayer} layer - The layer to clone
   * @returns {FrameLayer} the cloned frame layer
   */
  static from(layer) {
    const l = new FrameLayer(`${layer.name} (copy)`);
    l.transparency = layer.transparency;
    l.setThumbnail(layer.thumbnail.getContext('2d',{alpha:true}).getImageData(0, 0, layer.frame.width, layer.frame.height));
    l.frame = layer.frame;
    return l;
  }

  /**
   * Rebuilds a frame layer from data stored in IndexedDB
   * @param {Object} layer - The stored object
   * @returns {FrameLayer} The reconstructed frame layer
   */
  static fromSaveState(layer) {
    const l = new FrameLayer(layer.name);
    l.setThumbnail(layer.image);
    l.transparency = layer.transparency;
    return l;
  }  
}