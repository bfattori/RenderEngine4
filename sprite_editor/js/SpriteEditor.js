import EditorConfig from './lib/app/EditorConfig.js';

import ColorUtil from './lib/app/ColorUtil.js';
import DefaultToolbarButton from './lib/toolbar/DefaultToolbarButton.js';

import Grid from './lib/app/Grid.js';
import Filters from './lib/filters/Filters.js';
import Plugins from './lib/app/Plugins.js';
import Organizer from './lib/app/Organizer.js';
import Layers from './lib/app/Layers.js';

export default class SpriteEditor {
  static #instance = null;

  #previewCtx;
  #previewEl;
  #editorEl;
  #grid;
  #organizer;
  #filters;
  #plugins;
  #layers;
  #editingText = false;
  #actionHandlers = new Map();

  #settings = {
    showGridLines: true,
    gridX: 32,
    gridY: 32
  };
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

    // workspace organizer
    this.#organizer = new Organizer(this);

    // load filters
    this.#filters = new Filters(this);
    this.#filters.loadFilters();

    // initialize the layers
    this.#layers = new Layers(this);
    this.#layers.addLayer();

    // initialize the storage in IndexedDB
    this.#fileSystem = new EditorConfig(this);

    // load plugin manager - most of the app functionality is plugins you'll find
    this.#plugins = new Plugins(this);

    // get everything ready
    this.#bindUI();
    this.refreshPreview();

    // force an initial palette entry of the foreground color
    this.#setForegroundColor(document.getElementById('fg').value, document.getElementById('fg-alpha').value);
    this.#init = true;
  }

  get initialized() {
    return this.#init;
  }

  /**
   * This is called by `EditorFiles` when the workspace is being autosaved.
   * It triggers the 'saveSettings' event, causing listeners to update the settings object,
   * then returns the settings object.
   * @returns {Object} The updated settings object
   */
  get settings() {
    this.triggerHandler('saveSettings');
    return this.#settings;
  }

  /**
   * Is this called when the workspace is loaded from IndexedDB so
   * the application has time to prepare.
   * @param {Object} settings - The workspace settings
   */
  set settings(settings) {
    this.#settings = settings;
    this.triggerHandler('loadSettings', settings);
  }

  /**
   * Retrieve a single setting by name.
   * @param {String} setting - The name of the setting
   * @returns {any} The value of the setting
   */
  getSetting(setting) {
    return this.#settings[setting];
  }

  /**
   * Store a setting in the settings object. A setting must be serializable to IndexedDB.
   * @param {String} setting - Setting name
   * @param {any} value - The value to store with the setting
   */
  saveSetting(setting, value) {
    this.#settings[setting] = value;
  }

  /**
   * Called after the SpriteEditor has been constructed, to load the workspace
   * from IndexedDB. If no workspace is found, it will start empty.
   */
  async restoreWorkspace() {
    try {
      const workspace = await this.#fileSystem.loadWorkspace();
      this.settings = {...this.#settings, ...workspace.settings};
      this.#initSettings();

      this.#grid.contentArray = workspace.gridContent;
      this.#organizer.fromWorkspace(workspace.frameOrganizer);
      this.paletteColors = workspace.palette || [];
    } catch (ex) {
      console.info('No workspace saved', ex);
    }

  }

  #initSettings() {
    document.getElementById('grid-lines').checked = this.getSetting('showGridLines');
    document.getElementById('grid-size-x').value = this.getSetting('gridX');
    document.getElementById('grid-size-y').value = this.getSetting('gridY');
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

  get organizer() {
    return this.#organizer;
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

  get paletteColors() {
    return this.#previousColors;
  }

  set paletteColors(colors) {
    if (colors)
      colors.forEach(color => this.#makePreviousColorBox(color));
  }

  getSaveState() {
    return this.#settings;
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
      
      /* organizer */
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
          (['selection', 'loadSettings', 'saveSettings'].includes(handlerName) || h.p.isEnabled || (h.p.options.always && h.p.options.always.includes(handlerName)))) 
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
    
    const visTabs = tabs.querySelectorAll(':scope > div.tab.visible');
    visTabs.forEach(visTab => {
      if (visTab.parentElement === tabs) {
        visTab.classList.remove('visible');
      }
    });
    const selectedLabel = tabs.querySelector('.tab-headers > label.selected');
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
    const cellsXInput = document.getElementById('grid-size-x');
    const cellsYInput = document.getElementById('grid-size-y');
    document.getElementById('grid-apply-size').addEventListener('click', () => {
      if (window.confirm('Apply grid size?  This will clear the current Workspace!')) {
        const x = parseInt(cellsXInput.value, 10);
        const y = parseInt(cellsYInput.value, 10);
        if (x >= 1 && y >= 1) {
          this.#grid.setCells(x, y);
          this.refreshPreview();
        }
      }
    });

    // ---- grid lines ----
    document.getElementById('grid-lines').addEventListener('click', (e) => {
      this.saveSetting('showGridLines', e.target.checked);
      this.grid.draw();
    });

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

