
import FrameLayer from '../organizer/FrameLayer.js';

export default class LayersOrganizer {
  #editor = null;
  #layersEl = null;
  #selected = null;
  #currentFrame = null;

  constructor(editor) {
    this.#editor = editor;
    this.#layersEl = document.getElementById('layer-select');
    this.#wireUI();
  }

  /**
   * Set the active frame in the layers organizer
   * @param {Frame} frame - The frame
   */
  set frame(frame) {
    this.#currentFrame = frame;
  }

  /**
   * Get the active frame in the layers organizer
   * @returns {Frame} The active frame
   */
  get frame() {
    return this.#currentFrame;
  }

  get spriteEditor() {
    return this.#editor;
  }

  /**
   * Get the layers in the layers organizer
   * @returns {Map} The layers
   */
  get layers() {
    return this.frame.layers;
  }

  /**
   * Set the selected layer (only one at a time)
   * @param {FrameLayer} layer - The selected layer
   */
  set selectedLayer(layer) {
    // unmark whatever is currently selected
    if (this.#selected)
      this.#selected.selected = false;

    // inform the layer it is selected, then rememebr the layer
    this.#selected = layer;
  }

  /**
   * Get the selected layer
   * @returns {FrameLayer} The selected layer or `null`
   */
  get selectedLayer() {
    return this.#selected;
  }

  /**
   * Clear the layer organizer's content
   */
  clear() {
    this.#layersEl.innerHTML = '';    
  }

  /**
   * Get the layers in the organizer
   * @returns {Array<FrameLayer>} The layers in the organizer
   */
  getLayers() {
    return this.frame.layers;
  } 

  /**
   * Redraw our view
   */
  update() {
    this.#layersEl.innerHTML = '';

    this.#currentFrame.layers.forEach(layer => {
      layer.render(this.#layersEl);
    });
  }

  /**
   * Wire up the user interface elements
   * @private
   */
  #wireUI() {
    document.getElementById('add-layer').addEventListener('click', () => { this.frame.addLayer(); this.update(); });
    document.getElementById('remove-layer').addEventListener('click', () => { this.frame.deleteLayer(); this.update(); });
    document.getElementById('copy-layer').addEventListener('click', () => { this.frame.copyLayer(this.selectedLayer); this.update(); })
    document.getElementById('merge-layers').addEventListener('click', () => { this.frame.mergeLayers(); this.update(); })
    document.getElementById('layer-transparency-amt').addEventListener('input', (e) => { this.selectedLayer.transparency = e.target.value; })
  }
}