import EditorConfig from './app/EditorConfig.js';
import MapEditor from './app/MapEditor.js';
import TileSheetBrowser from './app/TileSheetBrowser.js';
import WindowManager from './app/WindowManager.js';
import Plugins from './app/Plugins.js';

// toolbars
import DefaultToolbarButton from './toolbar/DefaultToolbarButton.js';
import mapEditorButtons from './toolbar/MapEditorButtons.js';

export default class TileMapEditor {
  static #instance = null;
  static #editorUrl;

  #editorEl;
  #browserEl;
  #windowsEl;

  #mapEditor;
  #tileBrowser;
  #windowManager;
  #pluginManager;
  #editorConfig;
  #readyPromise;
  #editingText = false;
  #tileResolver = null;

  #actionHandlers = new Map();
  #externalEditors = new Map();

  static getInstance() {
    return self.mapEditor;
  }

  static start(editorEl, browserEl, windowsEl, editorBaseURL = null) {
    if (editorBaseURL !== null) {
      const base = '/editors/tilemap_editor';
      const ind = editorBaseURL.indexOf(base);
      TileMapEditor.#editorUrl = `${editorBaseURL.substring(0, ind + base.length)}/`;
    }

    if (TileMapEditor.#instance === null)
      TileMapEditor.#instance = new TileMapEditor(editorEl, browserEl, windowsEl);

    self.mapEditor = TileMapEditor.#instance;
  }

  static get editorUrl() {
    return TileMapEditor.#editorUrl;
  }

  constructor(editorContainer, tileBrowserContainer, windowsContainer) {
    new Promise((res) => {
      this.#readyPromise = res;
    }).then(() => {
       setTimeout(async () => { await this.#initialize(); }, 50);
    });

    // initialize the storage in IndexedDB
    this.#editorConfig = new EditorConfig(this);

    this.#editorEl = editorContainer;
    this.#browserEl = tileBrowserContainer;
    this.#windowsEl = windowsContainer;

    this.#setupEvents()
  }

  get editorUrl() {
    return TileMapEditor.#editorUrl;
  }

  getRelativeUrl(url, rel = TileMapEditor.editorUrl) {
    if (url.startsWith('./')) return url;
    return url.replace(rel, './');
  }

  getLibUrl(url) {
    return `${TileMapEditor.editorUrl}src/${url}`;
  }

  get libUrl() {
    return `${TileMapEditor.editorUrl}src/`;
  }

  getSrcUrl(url) {
    return `${TileMapEditor.editorUrl}src/${url}`;
  }

  getAbsoluteUrl(url) {
    return `${TileMapEditor.editorUrl}${url}`;
  }

  get dbReady() {
    return this.#readyPromise;
  }

  get initialized() {
    return !this.#editorConfig.isInitializing;
  }

  get settings() {
    return this.#editorConfig.getSettings();
  }

  get mapEditorElement() {
    return this.#editorEl;
  }

  get mapEditor() {
    return this.#mapEditor;
  }

  get tileBrowserElement() {
    return this.#browserEl;
  }

  get tileBrowser() {
    return this.#tileBrowser;
  }

  get windowsElement() {
    return this.#windowsEl;
  }

  get windowManager() {
    return this.#windowManager;
  }

  get pluginManager() {
    return this.#pluginManager;
  }

  get isEditingText() {
    return this.#editingText;
  }

  set isEditingText(state) {
    this.#editingText = state;
  }

  setTileResolver(resolver) {
    this.#tileResolver = resolver;
  }

  getTile(tileId) {
    return this.#tileResolver ? this.#tileResolver(tileId) : null;
  }

  addExternalEditor(id, editorClass) {
    this.#externalEditors.set(id, editorClass);
  }

  getExternalEditor(id) {
    return this.#externalEditors.get(id);
  }

  /**
   * Retrieve a single setting by name.
   * @param {String} setting - The name of the setting
   * @returns {any} The value of the setting
   */
  getSetting(setting) {
    return this.#editorConfig.getSettings()[setting];
  }

  /**
   * Store a setting in the settings object. A setting must be serializable to IndexedDB.
   * @param {String} setting - Setting name
   * @param {any} value - The value to store with the setting
   */
  saveSetting(setting, value) {
    this.#editorConfig.getSettings()[setting] = value;
    this.#editorConfig.saveSettings();
  }

  saveExtConfig(id, config) {
    this.#editorConfig.storeExtConfig(id, config);
  }

  async getExtConfig(id) {
    return await this.#editorConfig.getExtConfig(id);
  }

  async #initialize() {
    const settings = await this.#editorConfig.loadSettings();
    this.#mapEditor = new MapEditor(this, {
      name: 'Untitled Map',
      type: 'platformer',
      tileSize: [32, 32],
      world: [50, 18],
      viewport: [25, 18],
      container: this.#editorEl
    });

    this.#mapEditor.onChange = () => {
      document.title = `${this.#mapEditor.name} — Tile Map Editor (${this.#mapEditor.type})`;
    };

    this.#tileBrowser = new TileSheetBrowser(this, this.#mapEditor, this.#browserEl);
    this.#windowManager = new WindowManager(this, this.#windowsEl);
    this.#pluginManager = new Plugins(this);

    // load toolbar buttons
    mapEditorButtons();

    // wire up the user interface
    this.#bindUI();

    if (settings.loadWorkspaceOnStartup) {
      await this.restoreWorkspace();
    } else {
      // init workspace restore on first run for next time around
      this.saveSetting('loadWorkspaceOnStartup', true);
    }

    // start the autosave timer
    if (settings.autoSave)
      setTimeout(async () => await this.saveWorkspace(), (settings.autoSaveInterval * 1000));

    this.#editorConfig.initialized = true;
  }

  async saveWorkspace() {
    await this.#editorConfig.saveWorkspace();
  }

 /**
   * Called after the TileMapEditor has been constructed, to load the workspace
   * from IndexedDB. If no workspace is found, it will start empty.
   * @param {Object} workspace - The workspace to restore from (defaults to the internal storage)
   */
  async restoreWorkspace(workspace) {
    try {
      if (!workspace)
        workspace = await this.#editorConfig.loadWorkspace();

      if (workspace.mapEditor)
        await this.mapEditor.load(workspace.mapEditor);

      return workspace;
    } catch (ex) {
      console.info('No workspace saved', ex);
    }
  }

  async loadPlugin(pluginFile) {
    const pluginClass = await import(new URL(`./plugins/app/${pluginFile}`, import.meta.url));
    const plugin = new pluginClass.default();
    this.pluginManager.addAppPlugin(plugin);
    console.info(`Loaded "${pluginFile}"`);
  }

  #bindUI() {
    this.#editorEl.addEventListener('mousedown', () => {
      this.isEditingText = false;
    });

    //=======================
    // Keyboard handlers

    window.addEventListener('keydown', (e) => {
      if (this.isEditingText) return;

      this.pluginManager.triggerHotkeys(e);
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

//--------------------------------------------------------------
  // Event handlers
  //--------------------------------------------------------------

  #setupEvents() {
    [ /* general */
      'cut', 'copy', 'paste', 'undo', 'redo', 'captureUndo',
      'mouseDown', 'mouseUp', 'mouseLeave', 'mouseMove', 'contextMenu',
      'keyDown', 'keyUp', 'keyPress', 'selection', 'clearSelection',
      'loadSettings', 'saveSettings', 'clearUndoBuffer',

      /* editor actions */
      'zoomIn', 'zoomOut', 'fitZoom', 'clearMap', 'reset', 'resizeMap',
      'deleteSelection', 'loadMap', 'mapLoaded', 'saveMap', 'mapSaved',
      'addTile', 'removeTile', 'fillTiles'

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

    // switch (handlerName) {
    //   case 'updatePreview': this.refreshPreview(); break;
    //   case 'selection': this.storeGridSelection(...args); break;
    // }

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


  // ---------------------------------------------------------------- samples
  async loadFile(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status}`);
      return await res.json();
    } catch {
      alert(
        `Could not fetch ${url}.\n\n` +
        'Browsers block fetch() on file:// pages. Serve this folder over HTTP, e.g.:\n\n' +
        '    python -m http.server 8080\n\n' +
        'then open http://localhost:8080/'
      );
      throw new Error('sample fetch failed');
    }
  }

  async loadMap() {
    const sheet = await this.loadFile('samples/floor_tiles.json');
    await this.tileBrowser.addTileSheet(sheet);
    const map = await this.loadFile('samples/platformer_map.json');
    this.mapEditor.load(map);
  }

  async loadIsoSample() {
    const sheet = await loadSample('samples/iso_tiles.json');
    await browser.addTileSheet(sheet);
    const map = await loadSample('samples/isometric_map.json');
    editor.load(map);
    nameInput.value = editor.name;
    typeSelect.value = editor.type;
  }
}