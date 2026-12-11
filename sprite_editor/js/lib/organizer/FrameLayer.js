
export default class FrameLayer {
  #name;
  #transparency = 100;
  #selected = false;
  #optEl = null;
  #layersOrg = null;
  #visible = true;

  #rawImage = null;
  #thumbnail = null;

  #linkedFrame = null;

  static from(layer) {
    const l = new FrameLayer(`${layer.name} (copy)`);
    l.transparency = layer.transparency;
    l.setThumbnail(layer.thumbnail);
    l.frame = layer.frame;
    return l;
  }

  static fromSaveState(layer) {
    const l = new FrameLayer(layer.name);
    l.setThumbnail(layer.image);
    l.transparency = layer.transparency;
    return l;
  }

  constructor(name = 'Layer', organizer) {
    this.#name = name === 'Layer' && organizer ? `${name} ${organizer.layers.size + 1}` : name;
    this.#layersOrg = organizer;
  }

  set layersOrganizer(organizer) {
    this.#layersOrg = organizer;
  }

  get layersOrganizer() {
    return this.#layersOrg;
  }

  set frame(frame) {
    this.#linkedFrame = frame;
  }

  get frame() {
    return this.#linkedFrame;
  }

 setThumbnail(image) {
    this.rawImageData = image;
    if (this.thumbnail && image) {
      const left = 30 - Math.floor(image.width / 2);
      this.thumbnail.getContext('2d', { alpha: true }).putImageData(image, left, 0);
    }
  }

  get thumbnail() {
    return this.#thumbnail;
  }

  set rawImageData(image) {
    this.#rawImage = image;
  }

  get rawImageData() {
    return this.#rawImage;
  }

  set name(name) {
    this.#name = name;
  }

  get name() {
    return this.#name;
  }

  set transparency(val) {
    this.#transparency = val;
  }

  get transparency() {
    return this.#transparency;
  }

  set isVisible(state) {
    this.#visible = state;
    const showEl = this.#optEl.querySelector('span.show-layer');
    if (!state)
      showEl.classList.add('hidden');
    else
      showEl.classList.remove('hidden');
    
    setTimeout(async () => {
      this.layersOrganizer.spriteEditor.organizer.frozen = true;
      this.layersOrganizer.spriteEditor.triggerHandler('updatePreview');
      this.layersOrganizer.spriteEditor.organizer.frozen = false;
    }, 0);
  }

  get isVisible() {
    return this.#visible;
  }

  set isEditingText(state) {
    this.spriteEditor.isEditingText = state;
  }

  get isEditingText() {
    return this.spriteEditor.isEditingText;
  }

  set selected(state) {
    this.#selected = state;
    
    if (this.frame && state) {
      this.frame.activeLayer = this;
      this.frame.activeLayerImage = this.rawImageData;
    }

    if (this.#optEl)
      if (state) 
        this.#optEl.classList.add('selected');
      else
        this.#optEl.classList.remove('selected');
  }

  get isSelected() {
    return this.#selected;
  }

  getSaveState() {
    return {
      image: this.rawImageData,
      name: this.name,
      transparency: this.transparency,
      isSelected: this.isSelected
    };
  }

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

    if (this.rawImageData) {
      const left = 30 - Math.floor(this.rawImageData.width / 2)
      this.#thumbnail.getContext('2d', {alpha:true}).putImageData(this.rawImageData, left, 0);
    }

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
        this.#layersOrg.selectedLayer = this;
    });
    
    layersContainer.appendChild(this.#optEl);
  }
}