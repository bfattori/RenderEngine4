import Grid from './lib/app/Grid.js';
import ColorUtil from './lib/app/ColorUtil.js';

import DefaultToolbarButton from './lib/toolbar/DefaultToolbarButton.js';
import Filters from './lib/filters/Filters.js';
import Plugins from './lib/app/Plugins.js';
import Scrubber from './lib/app/FrameOrganizer.js';
import Layers from './lib/app/Layers.js';

import EditorFiles from './lib/app/EditorFiles.js';

export default class SpriteEditor {
  static #instance = null;

  #previewCtx;
  #previewEl;
  #editorEl;
  #grid;
  #scrubber;
  #filters;
  #plugins;
  #layers;
  #editingText = false;
  #actionHandlers = new Map();

  #settings = {};
  #fileSystem;

  #previousColors = [];
  #init = false;

  #currentSelection = null;

  static getInstance(editorEl, previewEl) {
    if (SpriteEditor.#instance === null)
      SpriteEditor.#instance = new SpriteEditor(editorEl, previewEl);

    return SpriteEditor.#instance;
  }

  /**
   * Create a Sprite Editor instance
   * @param {HTMLCanvasElement} editorEl - The editor canvas
   * @param {HTMLCanvasElement} previewEl - The preview canvas
   */
  constructor(editorEl, previewEl) {
    this.#init = false;
    this.#editorEl = editorEl;
    this.#previewEl = previewEl;
    this.#previewCtx = previewEl.getContext('2d', {
      alpha: true,
      colorType: 'float16'     
    });

    this.#previewCtx.imageSmoothingEnabled = false;
    this.#grid = new Grid(this, editorEl.width, editorEl.height, 32, 32, editorEl);
    
    this.#setupEvents();

    // load filters
    this.#filters = new Filters(this);
    this.#filters.loadFilters();

    // animation scrubber
    this.#scrubber = new Scrubber(this);

    // load plugins
    this.#plugins = new Plugins(this);
    this.#plugins.loadDefaults();

    // initialize the layers
    this.#layers = new Layers(this);
    this.#layers.addLayer();

    this.#fileSystem = new EditorFiles(this);

    // get everything ready
    this.#bindUI();
    this.refreshPreview();

    // force a new swatch
    this.#setForegroundColor(document.getElementById('fg').value, document.getElementById('fg-alpha').value);
    this.#init = true;
  }

  get initialized() {
    return this.#init;
  }

  get settings() {
    this.triggerHandler('saveSettings');
    return this.#settings;
  }

  set settings(settings) {
    this.#settings = settings;
    this.triggerHandler('loadSettings', settings);
  }

  getSetting(setting) {
    return this.#settings[setting];
  }

  saveSetting(setting, value) {
    this.#settings[setting] = value;
  }

  async restoreWorkspace() {
    try {
      const workspace = await this.#fileSystem.loadWorkspace();

      //if (workspace.settings.restoreWorkspace) {
        this.settings = workspace.settings;
        this.#grid.contentArray = workspace.gridContent;
        this.#scrubber.fromWorkspace(workspace.frameOrganizer);
        this.settings = workspace.settings;
      //}
    } catch (ex) {
      console.info('No workspace saved', ex);
    }

  }

  /**
   * Static method to get the grid associated with the SpriteEditor instance
   */
  static get grid() {
    return SpriteEditor.getInstance().grid;
  }

  /**
   * Get the grid associated with the SpriteEditor
   */
  get grid() {
    return this.#grid;
  }

  get scrubber() {
    return this.#scrubber;
  }

  get plugins() {
    return this.#plugins;
  }

  get filters() {
    return this.#filters;
  }

  set selection(value) {
    this.#currentSelection = value;
    this.grid.selection = value;
  }

  get selection() {
    return this.#currentSelection;
  }

  get isEditingText() {
    return this.#editingText;
  }

  set isEditingText(state) {
    this.#editingText = state;
  }

  getSaveState() {
    return this.settings;
  }

  /**
   * Refresh the preview display
   */
  refreshPreview() {
    this.#previewEl.width = this.#grid.cellsX;
    this.#previewEl.height = this.#grid.cellsY;
    this.#previewCtx.imageSmoothingEnabled = false;
    this.#previewCtx.clearRect(0, 0, this.#previewEl.width, this.#previewEl.height);
    this.#previewCtx.drawImage(this.#grid.previewCanvas, 0, 0, this.#previewEl.width, this.#previewEl.height);
  }

  resizePreview(width, height) {
    this.#previewEl.width = width;
    this.#previewEl.height = height;
    this.refreshPreview();
  }

  async loadPlugin(pluginFile) {
    const pluginClass = await import(new URL(`./plugins/app/${pluginFile}`, import.meta.url));
    const plugin = new pluginClass.default();
    this.plugins.addAppPlugin(plugin);
    console.info(`Loaded "${pluginFile}"`);
  }

  //--------------------------------------------------------------
  // Event handlers
  //--------------------------------------------------------------

  #setupEvents() {
    [ /* general */
      'cut', 'copy', 'paste', 'undo', 'redo', 'captureUndo', 'frame',
      'mouseDown', 'mouseUp', 'mouseLeave', 'mouseMove', 'contextMenu', 
      'keyDown', 'keyUp', 'keyPress', 'preDraw', 'selection',
      'loadSettings', 'saveSettings',

      /* editor actions */
      'zoomIn', 'zoomOut', 'zoomReset', 'clearGrid', 'updatePreview',
      'loadSprite', 'spriteLoaded', 'saveSprite', 'spriteSaved',
      
      /* filters */
      'beforeFilter', 'filtered', 
      
      /* scrubber */
      'trackAdd', 'trackCopy', 'trackDelete', 'trackInsert', 'group', 'ungroup',
      'smMove', 'smLeave', 'smContextMenu', 'smUp', 'smDown'

    ].forEach(e => this.addEventType(e));
  }

  addEventType(type) {
    if (!this.#actionHandlers.get(type))
      this.#actionHandlers.set(type, []);
  }

  /**
   * Register an event handler to call on a button.
   * @param {any} obj - The target for the event
   * @param {String} handlerName - The handler to attach to
   * @param {*} fn - The function to call when the event is triggered
   */
  addHandler(obj, handlerName, fn) {
    const handlers = this.#actionHandlers.get(handlerName);
    if (obj instanceof DefaultToolbarButton)
      handlers.push({ t:'b', p: obj, f: fn });
    else 
      handlers.push({ t:'a', p: obj, f: fn });
    
    handlers.sort((a, b) => {
      if (a.t === 'a' || b.t === 'a') { return 0; }
      return ((b.p.options.priority || 0.5) - (a.p.options.priority || 0.5))
    });

    this.#actionHandlers.set(handlerName, handlers);
  }

  /**
   * Trigger an event handler on the SpriteEditor.
   * @param {String} handlerName - The name of the handler to trigger
   * @param  {...any} args - The arguments to pass to the event handler
   */
  triggerHandler(handlerName, ... args) {
    const handlers = this.#actionHandlers.get(handlerName);
    let prevent = false;
    if (handlers) {
      handlers.forEach(h => {
        if ((h.t === 'a') ||
          (handlerName === 'selection' || h.p.isEnabled || (h.p.options.always && h.p.options.always.includes(handlerName)))) 
            prevent = prevent || !!h.f(...args); 
      });

      return prevent;
    }
  }

  //-------------------------------------------------------------
  // Private methods
  //-------------------------------------------------------------

  /**
   * Load a sprite into the Grid
   * @param {Event} e - File event
   * @returns 
   */
  async #loadSprite(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const bmp = await createImageBitmap(file);
      const off = document.createElement('canvas');
      off.width = this.#grid.cellsX;
      off.height = this.#grid.cellsY;
      const octx = off.getContext('2d', {
        alpha: true,
        colorType: 'float16'
      });
      octx.imageSmoothingEnabled = false;
      octx.drawImage(bmp, 0, 0, off.width, off.height);
      this.#grid.loadContentsFromImage(octx.getImageData(0, 0, off.width, off.height));
      bmp.close();
      this.refreshPreview();
    } catch (err) {
      console.error('Failed to load image:', err);
    } finally {
      e.target.value = '';
    }
  }

  /**
   * Set the foreground painting color
   * @param {String} color - The color value
   * @param {number} alpha - The alpha value
   */
  #setForegroundColor(color, alpha) {
    this.#grid.foregroundColor = ColorUtil.setAlpha(alpha, color);
    this.#makePreviousColorBox(this.#grid.foregroundColor);
  }

  /**
   * Set the background erasing color
   * @param {String} color - The color value
   * @param {number} alpha - The alpha value
   */
  #setBackgroundColor(color, alpha) {
    this.#grid.backgroundColor = ColorUtil.setAlpha(alpha, color);
  }

  /**
   * 
   * @param {String} color - The color value
   * @returns 
   */
  #makePreviousColorBox(color) {
    //color = ColorUtil.color8Hex(color);
    if (this.#previousColors.includes(color)) return;

    const prevColors = document.getElementById('previous-colors');
    const newSwatch = document.createElement('div');
    newSwatch.classList.add('color-swatch','bg-checkerboard-8');

    const fg = document.createElement('div');
    fg.classList.add('fg');
    fg.style.background = `${color}`;
    newSwatch.appendChild(fg);

    prevColors.appendChild(newSwatch);
    newSwatch.addEventListener('click', () => {
      document.getElementById('fg').value = ColorUtil.stripAlpha(color);
      this.#grid.foregroundColor = color;
    });

    this.#previousColors.push(color);
  }

  #switchTab(label, tab) {
    const tabHeaders = label.parentElement;
    const tabs = tabHeaders.parentElement;
    
    const visTabs = tabs.querySelectorAll('div.tab.visible');
    visTabs.forEach(visTab => {
      if (tabs === tab) {
        visTab.classList.remove('visible');
      }
    });
    const selectedLabel = tabHeaders.querySelector('label.selected');
    selectedLabel.classList.remove('selected');

    label.classList.add('selected');
    document.getElementById(label.htmlFor).classList.add('visible');
  }

  /**
   * Wire up the user interface elements.
   */
  #bindUI() {
    // ---- colors ----
    const fgInput = document.getElementById('fg');
    fgInput.title = fgInput.value;
    const bgInput = document.getElementById('bg');
    bgInput.title = bgInput.value;

    const fgAlpha = document.getElementById('fg-alpha');
    const bgAlpha = document.getElementById('bg-alpha');

    fgInput.addEventListener('change', () => { this.#setForegroundColor(fgInput.value, fgAlpha.value); fgInput.title = fgInput.value; });
    bgInput.addEventListener('change', () => { this.#setBackgroundColor(bgInput.value, bgAlpha.value); bgInput.title = bgInput.value; });

    // ---- grid size ----
    // const cellsInput = document.getElementById('cells');
    // document.getElementById('applyCells').addEventListener('click', () => {
    //   const n = parseInt(cellsInput.value, 10);
    //   if (n >= 1) {
    //     this.#grid.setCells(n, n);
    //     this.refreshPreview();
    //   }
    // });

    // ---- load sprite ----
    document.getElementById('load').addEventListener('change', (e) => { this.#loadSprite(e); });

    // ---- hover readout ----
    const hoverEl = document.getElementById('color-callout');
    this.#editorEl.addEventListener('mousemove', () => {
      if (this.#grid.hoveredX === null) {
        hoverEl.innerHTML = 'hover: &mdash;';
      } else {
        hoverEl.textContent =
          `hover: (${this.#grid.hoveredX}, ${this.#grid.hoveredY})  ` +
          (this.#grid.hoveredColor !== null ? this.#grid.hoveredColor : 'background');
      }
    });
    this.#editorEl.addEventListener('mouseleave', () => { hoverEl.innerHTML = 'hover: &mdash;'; });

    // ---- preview sizes ----
    const previewSizes = document.querySelectorAll('#preview-sizes button');
    previewSizes.forEach(el => {
      el.addEventListener('click', () => {
        this.#previewEl.style.width = `${el.id.substring(5)}px`;
        this.#previewEl.style.height = `${el.id.substring(5)}px`;
      });
    });

    //-------- tabs -------------
    document.querySelectorAll('.tabs').forEach(tab => {
      tab.querySelectorAll('div.tab-headers label').forEach(label => {
        label.addEventListener('click', () => this.#switchTab(label, tab));
      });
    });

    //=======================
    // Keyboard handlers

    window.addEventListener('keydown', (e) => {
      if (this.isEditingText) return;

      this.plugins.triggerHotkeys(e);
      if (this.triggerHandler('keyDown', e.key, e.code, { ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey }))
        e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { 
      if (this.isEditingText) return;

      if (this.triggerHandler('keyUp', e.key, e.code))
        e.preventDefault();
    });
    window.addEventListener('keypress', (e) => { 
      if (this.isEditingText) return;

      if (this.triggerHandler('keyPress', e.key, e.code))
        e.preventDefault();
    });
  }
};

