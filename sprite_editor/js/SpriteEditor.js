import EditorConfig from './lib/app/EditorConfig.js';

import ColorUtil from './lib/app/ColorUtil.js';
import DefaultToolbarButton from './lib/toolbar/DefaultToolbarButton.js';

// toolbars
import mainButtons from './lib/toolbar/MainButtons.js';
import organizerButtons from './lib/toolbar/OrganizerButtons.js';
import colorTools from './lib/app/plugins/ColorTools.js';

import Grid from './lib/app/Grid.js';
import Filters from './lib/filters/Filters.js';
import Plugins from './lib/app/Plugins.js';
import WorkspaceOrganizer from './lib/app/Organizer.js';
import LayersOrganizer from './lib/app/LayersOrganizer.js';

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
  #sheetEditor;
  #editingText = false;
  #actionHandlers = new Map();
  #fileSystem;

  #previousColors = [];
  #currentSelection = null;
  #readyPromise;
  #gridSelection = null;

  static getInstance(editorEl, previewEl) {
    if (SpriteEditor.#instance === null)
      SpriteEditor.#instance = new SpriteEditor(editorEl, previewEl);

    return SpriteEditor.#instance;
  }

  static toCells(width, height, selection) {
    let cells = Array.from({ length: height }, () =>
      new Array(width).fill(-1)
    );
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        cells[y][x] = selection[y * width + x];
      }
    }
    return cells;
  }

  static toSelection(width, height, cells) {
    let selection = new Array(width * height).fill(-1);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        selection[y * width + x] = cells[y][x];
      }
    }
    return selection;
  }

  /**
   * Create a Sprite Editor instance
   * @param {HTMLCanvasElement} editorEl - The editor canvas
   * @param {HTMLCanvasElement} previewEl - The preview canvas
   */
  constructor(editorEl, previewEl) {
    this.#editorEl = editorEl;
    this.#previewEl = previewEl;
    this.#previewCtx = previewEl.getContext('2d', {
      alpha: true,
      colorType: 'float16'     
    });

    new Promise((res) => {
      this.#readyPromise = res;
    }).then(() => {
       setTimeout(async () => { await this.initialize(); }, 50);
    });

    this.#previewCtx.imageSmoothingEnabled = false;
    
    this.#setupEvents();

    // initialize the layers organizer
    this.#layers = new LayersOrganizer(this);

    // workspace organizer
    this.#organizer = new WorkspaceOrganizer(this, this.#layers);

    // filters
    this.#filters = new Filters(this);
    
    // initialize the storage in IndexedDB
    this.#fileSystem = new EditorConfig(this);

    // load plugin manager - most of the app functionality is plugins you'll find
    this.#plugins = new Plugins(this);
  }

  get dbReady() {
    return this.#readyPromise;
  }

  get initialized() {
    return !this.#fileSystem.isInitializing;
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

  get layersOrganizer() {
    return this.#layers;
  } 
  
  set spriteSheetEditor(editor) {
    this.#sheetEditor = editor;
  }

  get spriteSheetEditor() {
    return this.#sheetEditor;
  }

  /**
   * Called to tell every listener that the settings were updated,
   * allowing for automation configuration updates.
   * @param {Object} settings - The workspace settings
   */
  set settings(settings) {
     this.triggerHandler('loadSettings', settings);
  }

  set selection(value) {
    this.#currentSelection = value;
    this.grid.selection = value;
  }

  get selection() {
    return this.#currentSelection;
  }

  get gridSelection() {
    return this.#gridSelection;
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

  //-------------------------------------------

  get settings() {
    return this.#fileSystem.getSettings();
  }

  /**
   * Retrieve a single setting by name.
   * @param {String} setting - The name of the setting
   * @returns {any} The value of the setting
   */
  getSetting(setting) {
    return this.#fileSystem.getSettings()[setting];
  }

  /**
   * Store a setting in the settings object. A setting must be serializable to IndexedDB.
   * @param {String} setting - Setting name
   * @param {any} value - The value to store with the setting
   */
  saveSetting(setting, value) {
    this.#fileSystem.getSettings()[setting] = value;
    this.#fileSystem.saveSettings();
  }

  async initialize() {
    const settings = await this.#fileSystem.loadSettings();

    this.#grid = new Grid(this, this.#editorEl.width, this.#editorEl.height, settings.gridX, settings.gridY, this.#editorEl);
    this.#organizer.grid = this.#grid;

    // interface elements
    document.getElementById('grid-lines').checked = settings.showGridLines;
    document.getElementById('grid-size-x').value = settings.gridX;
    document.getElementById('grid-size-y').value = settings.gridY;
    this.#bindUI();

    // load app plugins
    colorTools();

    // load toolbars
    mainButtons();
    organizerButtons();

    // load filters
    this.#filters.loadFilters();

    // restore selected tabs
    if (settings.tabs) {
      Object.keys(settings.tabs).forEach(key => {
        const tabName = settings.tabs[key],
          tabContainer = document.getElementById(key),
          tabs = Array.from(tabContainer.querySelector(':scope > .tab-headers').querySelectorAll('label').values()),
          tab = tabs.find(tab => tab.textContent === tabName);

        this.#switchTab(tab, tabContainer, false);
      });
    }

    if (settings.loadWorkspaceOnStartup) {
      await this.restoreWorkspace();
    } else {
      // force an initial palette entry of the foreground color
      this.#setForegroundColor(document.getElementById('fg').value, document.getElementById('fg-alpha').value);
      
      // add an empty frame
      this.#organizer.addTrackItem();

      // init workspace restore on first run for next time around
      this.saveSetting('loadWorkspaceOnStartup', true);
    }

    // start the autosave timer
    if (settings.autoSave)
      setTimeout(async () => await this.saveWorkspace(), (settings.autoSaveInterval * 1000));

    this.refreshPreview();
    this.#fileSystem.initialized = true;
  }

  async saveWorkspace() {
    await this.#fileSystem.saveWorkspace();
  }

 /**
   * Called after the SpriteEditor has been constructed, to load the workspace
   * from IndexedDB. If no workspace is found, it will start empty.
   * @param {Object} workspace - The workspace to restore from (defaults to the internal storage)
   */
  async restoreWorkspace(workspace) {
    try {
      if (!workspace)
        workspace = await this.#fileSystem.loadWorkspace();
      
      if (workspace) {
        this.#grid.fromWorkspace(workspace.gridContent);
        this.#organizer.fromWorkspace(workspace.frameOrganizer);
        this.paletteColors = workspace.palette || [];
      }
      return workspace;
    } catch (ex) {
      console.info('No workspace saved', ex);
    }
  }

  /**
   * Refresh the preview display
   */
  refreshPreview() {
    setTimeout(async() => {
      const wsImage = this.#organizer.currentFrame ? await this.#organizer.currentFrame.editorPreviewImage : null;
      if (wsImage) {
        const image = await createImageBitmap(wsImage);
        this.#previewEl.width = this.#grid.cellsX;
        this.#previewEl.height = this.#grid.cellsY;
        this.#previewCtx.imageSmoothingEnabled = false;
        this.#previewCtx.clearRect(0, 0, this.#previewEl.width, this.#previewEl.height);
        this.#previewCtx.drawImage(image, 0, 0, this.#previewEl.width, this.#previewEl.height);
      }
    }, 0);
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
      'keyDown', 'keyUp', 'keyPress', 'preDraw', 'selection', 'clearSelection',
      'loadSettings', 'saveSettings', 'clearUndoBuffer',

      /* editor actions */
      'zoomIn', 'zoomOut', 'zoomReset', 'clearGrid', 'updatePreview',
      'loadSprite', 'spriteLoaded', 'saveSprite', 'spriteSaved', 'gridResized',
      
      /* filters */
      'beforeFilter', 'filtered', 
      
      /* organizer */
      'trackAdd', 'trackCopy', 'trackDelete', 'trackInsert', 'group', 'ungroup',
      'smMove', 'smLeave', 'smContextMenu', 'smUp', 'smDown', 'frameSelection',

      /* colors */
      'fgColor', 'bgColor', 'recentSwatch', 'paletteSwatch'

    ].forEach(e => this.addEventType(e));
  }

  addEventTypes(...types) {
    types.forEach(type => this.addEventType(type));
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
    if (!this.initialized) return;

    switch (handlerName) {
      case 'updatePreview': this.refreshPreview(); break;
      case 'selection': this.storeGridSelection(...args); break;
      case 'clearSelection': this.#gridSelection = null; break;
    }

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

  storeGridSelection(topLeft, bottomRight, selection) {
    const tl = [topLeft[0], topLeft[1]], br = [bottomRight[0], bottomRight[1]];
    const cells = SpriteEditor.toCells((br[0] + 1) - tl[0], (br[1] + 1) - tl[1], selection);
    this.#gridSelection = {
      topLeft: topLeft,
      bottomRight: bottomRight,
      width: (bottomRight[0] + 1) - topLeft[0],
      height: (bottomRight[1] + 1) - topLeft [1],
      copy: selection,
      cells: cells
    };
  }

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

  setFgColor(color, alpha) {
    this.#setForegroundColor(color, alpha, false);
  }

  /**
   * Set the foreground painting color
   * @param {String} color - The color value
   * @param {number} alpha - The alpha value
   */
  #setForegroundColor(color, alpha, prop = true) {
    this.#grid.foregroundColor = ColorUtil.setAlpha(alpha, color);
    document.getElementById('fg-color-swatch').style.backgroundColor = this.#grid.foregroundColor;
    this.#makePreviousColorBox(this.#grid.foregroundColor);
    this.#makeRecentColorSwatch(this.#grid.foregroundColor);

    if (prop)
      this.triggerHandler('fgColor', this.#grid.foregroundColor)
  }

  /**
   * Set the background erasing color
   * @param {String} color - The color value
   * @param {number} alpha - The alpha value
   */
  #setBackgroundColor(color, alpha) {
    this.#grid.backgroundColor = ColorUtil.setAlpha(alpha, color);
    document.getElementById('bg-color-swatch').style.backgroundColor = this.#grid.backgroundColor;
    
    this.triggerHandler('bgColor', this.#grid.backgroundColor)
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

    const colorHex = ColorUtil.stripAlpha(color).toUpperCase();

    // update the palette box
    const fg = document.createElement('div');
    fg.classList.add('fg');
    fg.style.background = `${color}`;
    fg.title = `${color}\nHEX ${colorHex}`;
    newSwatch.appendChild(fg);

    const del = document.createElement('div');
    del.classList.add('close','tiny');
    del.textContent = 'x';
    newSwatch.appendChild(del);

    del.addEventListener('click', (e) => { this.#removeColorSwatch(e); });

    prevColors.appendChild(newSwatch);
    newSwatch.addEventListener('click', () => {
      document.getElementById('fg').value = colorHex;
      this.#grid.foregroundColor = color;
      document.getElementById('fg-color-swatch').style.backgroundColor = color;
      document.getElementById('fg-color-swatch').title = color;
      this.#makeRecentColorSwatch(color);

      this.triggerHandler('paletteSwatch', color, colorHex);
    });

    this.#previousColors.push(color);
  }

  #removeColorSwatch(e) {
    const color = e.target.style.backgroundColor;
    const index = this.#previousColors.indexOf(color);
    this.#previousColors.splice(index, 1);
    e.target.parentElement.remove();
    e.stopPropagation();
  }

  #makeRecentColorSwatch(color) {
    const colorHex = ColorUtil.stripAlpha(color).toUpperCase();
    const recentColors = document.getElementById('recent-colors')
    const recentSwatch = document.createElement('div');
    recentSwatch.classList.add('color-swatch','bg-checkerboard-8');

    const rfg = document.createElement('div');
    rfg.classList.add('fg');
    rfg.style.background = `${color}`;
    rfg.title = `${color}\nHEX ${colorHex}`;
    recentSwatch.appendChild(rfg);

    if (recentColors.firstChild)
      recentColors.firstChild.before(recentSwatch);
    else
      recentColors.appendChild(recentSwatch);

    // remove the last child
    if (recentColors.children.length > 6) recentColors.removeChild(recentColors.lastChild);

    recentSwatch.addEventListener('click', () => {
      document.getElementById('fg').value = colorHex;
      document.getElementById('fg-color-swatch').style.backgroundColor = color;
      this.#grid.foregroundColor = color;
      document.getElementById('fg-color-swatch').title = color;
      this.triggerHandler('recentSwatch', color, colorHex);
    });
  }

  #switchTab(label, tab, saveSetting = true) {
    const tabHeaders = label.parentElement;
    const tabs = tabHeaders.parentElement;
    
    const visTabs = tabs.querySelectorAll(':scope > div.tab.visible');
    visTabs.forEach(visTab => {
      if (visTab.parentElement === tab) {
        visTab.classList.remove('visible');
      }
    });
    const selectedLabel = tabs.querySelector('.tab-headers > label.selected');
    selectedLabel.classList.remove('selected');

    label.classList.add('selected');
    document.getElementById(label.htmlFor).classList.add('visible');

    // remember which tab was selected
    if (saveSetting) {
      let selectedTabs = this.getSetting('tabs');
      if (!selectedTabs) selectedTabs = {};

      selectedTabs[tab.id] = label.textContent;
      this.saveSetting('tabs', selectedTabs);
    }

    // special case - if the tab is "Sprite Sheet", or "Sprite Editor" move the organizer too
    if (label.textContent === 'Sprite Sheet') {
      const org = document.getElementById('frame-organizer');
      const removed = org.parentElement.removeChild(org);
      document.getElementById('sheet-organizer').appendChild(removed);
    } else if (label.textContent === 'Sprite Editor') {
      const org = document.getElementById('frame-organizer');
      const removed = org.parentElement.removeChild(org);
      document.getElementById('editor-workspace').appendChild(removed);
    }
  }

  /**
   * Wire up the user interface elements.
   */
  #bindUI() {
    // ---- colors ----
    const fgSwatch = document.getElementById('fg-color-swatch');
    const fgInput = document.getElementById('fg');
    fgInput.title = fgInput.value;
    fgSwatch.style.backgroundColor = fgInput.value;

    const bgSwatch = document.getElementById('bg-color-swatch');
    const bgInput = document.getElementById('bg');
    bgInput.title = bgInput.value;
    bgSwatch.style.backgroundColor = bgInput.value;

    const fgAlpha = document.getElementById('fg-alpha');
    const bgAlpha = document.getElementById('bg-alpha');

    fgSwatch.addEventListener('onclick', (e) => { fgInput.dispatchEvent(e); });
    bgSwatch.addEventListener('onclick', (e) => { bgInput.dispatchEvent(e); });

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
      tab.querySelectorAll(':scope > div.tab-headers label').forEach(label => {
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

