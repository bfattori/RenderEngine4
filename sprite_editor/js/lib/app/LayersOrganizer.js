
import FrameLayer from '../organizer/FrameLayer.js';

export default class LayersOrganizer {
  #layers = new Map();
  #editor = null;
  #layersEl = null;
  #selected = null;
  #currentFrame = null;

  constructor(editor) {
    this.#editor = editor;
    this.#layersEl = document.getElementById('layer-select');

    this.#editor.addHandler(this, 'updatePreview', () => {
        this.#updateSelectedLayer(); 
    });
    this.#wireUI();
  }

  set frame(frame) {
    this.#currentFrame = frame;
  }

  get frame() {
    return this.#currentFrame;
  }

  get spriteEditor() {
    return this.#editor;
  }

  get layers() {
    return this.#layers;
  }

  getLayerIndex(layer) {
    return this.frame.layers.indexOf(layer);
  }

  getLayerAt(idx) {
    return this.frame.layers[idx];    
  }

  get firstLayer() {
    return this.getLayerAt(0);
  }

  get lastLayer() {
    return this.getLayerAt(this.frame.layers.length - 1);
  }

  set selectedLayer(layer) {
    layer.selected = true;

    if (this.#selected)
      this.#selected.selected = false;

    this.#selected = layer;
  }

  get selectedLayer() {
    return this.#selected;
  }

  clear() {
    if (this.frame)
      this.frame.clearLayers();
  }

  newLayer(idx = 0) {
    const name = `Layer ${idx + 1}`;
    const newLayer = new FrameLayer(name, this);
    return newLayer;
  }

  deleteLayer(layer = this.selectedLayer) {
    if (this.frame.layers.length === 1) return;
    
    this.frame.deleteLayer(layer);
    this.firstLayer.selected = true;
  }

  getLayers() {
    return this.frame.layers;
  } 

  #updateSelectedLayer(layer = this.selectedLayer) {
    if (layer)
      layer.setThumbnail(this.spriteEditor.grid.previewImage)
  }

  update() {
    this.#layersEl.innerHTML = '';

    this.#currentFrame.layers.forEach(layer => {
      layer.render(this.#layersEl);
    });
  }

  #wireUI() {
    document.getElementById('add-layer').addEventListener('click', () => { this.frame.addLayer(); });
    document.getElementById('remove-layer').addEventListener('click', () => { this.frame.deleteLayer(); });
    document.getElementById('copy-layer').addEventListener('click', () => { this.frame.copyLayer(this.selectedLayer); })
    document.getElementById('layer-transparency-amt').addEventListener('change', (e) => { this.frame.activeLayer.transparency = e.target.value; })
  }
}