
import FrameLayer from '../organizer/FrameLayer.js';
import ColorUtil from '../app/ColorUtil.js';

export default class LayersOrganizer {
  #editor = null;
  #layersEl = null;
  #selected = null;
  #currentFrame = null;
  #dragLayer = null;
  #dragPos = [0,0];
  #dragItem = null;
  #dropAt = null
  #workspaceOrg;

  constructor(editor) {
    this.#editor = editor;
    this.#layersEl = document.getElementById('layer-select');
    this.#wireUI();
  }

  set workspaceOrganizer(org) {
    this.#workspaceOrg = org;
  }

  get workspaceOrganizer() {
    return this.#workspaceOrg;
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

    // rememebr the layer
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

  mouseDown(event) {
    const selected = this.selectedLayer;
    if (event.target === selected.element) {
      this.#dragLayer = selected;
      this.#dragPos = [event.clientX, event.clientY];
    }
    event.preventDefault();
  }

  mouseLeave() {
    if (this.#dragItem && this.#dropAt) { 
      if (this.#dropAt.frame) {
        this.workspaceOrganizer.trackElement.querySelectorAll('.drop-here').forEach(e => e.classList.remove('drop-here'));
      } else if (this.#dropAt.target) {
        this.#layersEl.querySelectorAll('.layer-row').forEach(e => e.classList.remove('drop-below','drop-above'));
      }
      this.#dropAt = null;
    } 
  }

  mouseMove(event) {
    if (!this.#dragItem && this.#dragLayer && event.target === this.#dragLayer.element) {
      const curPos = [event.clientX, event.clientY];
      if (ColorUtil.distance(this.#dragPos, curPos) > 10) {
        const cloned = this.#dragLayer.element.cloneNode(true);
        this.#dragItem = document.createElement('div');
        this.#dragItem.classList.add('dragging');
        this.#dragItem.appendChild(cloned);
        this.#dragItem.style.left = `${event.clientX + 2}px`;
        this.#dragItem.style.top = `${event.clientY + 2}px`;
        document.body.appendChild(this.#dragItem);
      }
    }

    if (this.#dragItem) {
      const posRelWorkspace = this.workspaceOrganizer.trackElement.compareDocumentPosition(event.target);
      const posRelLayers = this.#layersEl.compareDocumentPosition(event.target);
      if ((posRelWorkspace & Node.DOCUMENT_POSITION_CONTAINED_BY) > 0) {
        this.workspaceOrganizer.trackElement.querySelectorAll('.drop-here').forEach(e => e.classList.remove('drop-here'));
        const targetFrame = this.workspaceOrganizer.frames.find(e => (event.target.compareDocumentPosition(e.element) & Node.DOCUMENT_POSITION_CONTAINS) > 0);
        if (targetFrame) {
          targetFrame.element.classList.add('drop-here');
          this.#dropAt = {
            frame: targetFrame
          };
        }
      } else if (event.target !== this.#dragLayer.element && (posRelLayers & Node.DOCUMENT_POSITION_CONTAINED_BY) > 0) {
        this.#layersEl.querySelectorAll('.layer-row').forEach(e => e.classList.remove('drop-below','drop-above'));
        const posRelTarget = event.target.compareDocumentPosition(this.#dragLayer.element);
        event.target.classList.add((posRelTarget & Node.DOCUMENT_POSITION_FOLLOWING) > 0 ? 'drop-above' : 'drop-below');
        this.#dropAt = {
          pos: posRelTarget,
          target: event.target
        }
      } else {
        this.workspaceOrganizer.trackElement.querySelectorAll('.drop-here').forEach(e => e.classList.remove('drop-here'));
        this.#layersEl.querySelectorAll('.layer-row').forEach(e => e.classList.remove('drop-below', 'drop-above'));
      }

      this.#dragItem.style.left = `${event.clientX + 2}px`;
      this.#dragItem.style.top = `${event.clientY + 2}px`;
    }

    event.stopPropagation();
  }

  mouseUp(event) {
    // can we drop here?
    if (this.#dragItem && this.#dropAt) {
      // remove the selected layer
      const layer = this.selectedLayer; 

      if (this.#dropAt.frame) {
        this.frame.deleteLayer(layer);
        this.#dropAt.frame.addLayer(layer);
        this.#dropAt.frame.element.classList.remove('drop-here');
      } else if (this.#dropAt.target === event.target) {
        // find the layer where to drop at
        const targetLayer = this.frame.layers.find(layer => layer.element === this.#dropAt.target),
          targetLayerIdx = targetLayer ? this.frame.layers.indexOf(targetLayer) : -1;

        this.frame.deleteLayer(layer);
        if (targetLayerIdx !== -1 && this.#dropAt.pos === Node.DOCUMENT_POSITION_FOLLOWING) {
          this.frame.insertLayer(layer, targetLayerIdx);
        } else if (targetLayer) {
          this.frame.insertLayer(layer, targetLayerIdx + 1);
        }
      }

      this.#dragItem.remove();
      this.update();
    }

    this.#dragItem = null;
    this.#dragLayer = null;
    this.#dragPos = [0,0];
    this.#layersEl.querySelectorAll('.layer-row').forEach(e => e.classList.remove('drop-below','drop-above'));
  }

  /**
   * Wire up the user interface elements
   * @private
   */
  #wireUI() {
    document.getElementById('add-layer').addEventListener('click', () => { this.frame.addLayer(); this.update(); });
    document.getElementById('remove-layer').addEventListener('click', () => { this.frame.deleteLayer(); this.update(); });
    document.getElementById('copy-layer').addEventListener('click', () => { this.frame.copyLayer(this.selectedLayer); this.update(); });
    document.getElementById('merge-layers').addEventListener('click', () => { this.frame.mergeLayers(); this.update(); });
    document.getElementById('layer-transparency-amt').addEventListener('input', (e) => { this.selectedLayer.transparency = e.target.value; });

    this.#layersEl.addEventListener('mousedown', (e) => { this.mouseDown(e); });
    this.#layersEl.addEventListener('mouseleave', () => { this.mouseLeave(); });

    window.addEventListener('mousemove', (e) => { this.mouseMove(e); });
    
    this.#editor.addHandler(this, 'mouseUp', (target, ignoreX, ignoreY, e) => { this.mouseUp(e); });
    this.#editor.addHandler(this, 'smLeave', () => { this.mouseLeave(); });
  }
}