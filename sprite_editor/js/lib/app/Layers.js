

class Layer {
  #name;
  #preview;
  #transparency = 100;
  
  static fromSaveState(layer) {
    const l = new Layer(layer.name);
    l.preview = layer.preview;
    l.transparency = layer.transparency;
    return l;
  }

  constructor(name) {
    this.#name = name;
  }

  async updatePreview(image) {
    this.#preview = await createImageBitmap(image);
  }

  get preview() {
    return this.#preview;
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

  set isEditingText(state) {
    this.spriteEditor.isEditingText = state;
  }

  get isEditingText() {
    return this.spriteEditor.isEditingText;
  }

  getSaveState() {
    return {
      image: this.preview,
      name: this.name,
      transparency: this.transparency
    };
  }

  render(layerSelect) {
    const opt = document.createElement('div');
    opt.classList.add('layer-row')
    
    const showLayer = document.createElement('span');
    showLayer.classList.add('show-layer');

    const img = document.createElement('img');
    img.classList.add('swatch');
    img.style.backgroundColor = '#000';

    const name = document.createElement('span');
    name.classList.add('layer-name');
    name.textContent = this.#name;
    
    const transparency = document.createElement('span');
    transparency.classList.add('layer-meta');
    transparency.textContent = `${this.#transparency}%`;

    opt.appendChild(showLayer);
    opt.appendChild(img);
    opt.appendChild(name);
    opt.appendChild(transparency);
    
    layerSelect.appendChild(opt);
  }
}

export { Layer };

export default class Layers {
  #layers = new Map();
  #editor = null;
  #layerEl = null;
  #selected = null;

  constructor(spriteEditor) {
    this.#editor = spriteEditor;
    this.#layerEl = document.getElementById('layer-select');

    this.#wireUI();
  }

  get spriteEditor() {
    return this.#editor;
  }

  get layers() {
    return this.#layers;
  }

  set selectedLayer(layer) {
    this.#selected = layer;
  }

  get selectedLayer() {
    return this.#selected;
  }

  addLayer() {
    const name = `Layer ${this.#layers.size + 1}`;
    this.#layers.set(name, new Layer(name));
    this.update();
  }

  deleteLayer(layer) {
    this.#layers.delete(layer.name);
    this.update();
  }

  getLayers() {
    return Array.from(this.#layers.values());
  } 

  update() {
    this.#layerEl.innerHTML = '';

    this.#layers.forEach(layer => {
      layer.render(this.#layerEl);
    });
  }

  #wireUI() {
    document.getElementById('add-layer').addEventListener('click', () => { this.addLayer(); });
    document.getElementById('remove-layer').addEventListener('click', () => { this.deleteLayer(this.selectedLayer); })
  }
}