import TileDrawing from './TileDrawing.js';
import MapSerializers from './Serializers.js';

/**
 * MapEditor
 * -------------
 * A sprite-based tile map layout editor. It is *not* a pixel editor: tiles
 * themselves come from TileSheet files and all canvas drawing is delegated to
 * {@link TileDrawing}. The editor is responsible for:
 *
 *  - the world grid (which cell holds which tile),
 *  - selection (click, drag-rectangle, shift-click),
 *  - the three map types: platformer, overhead, isometric,
 *  - zoom + scrolling of a world larger than the viewport,
 *  - drag & drop of tiles from the TileSheet browser, with validation,
 *  - triggers, actions, states and scripts (data + basic CRUD),
 *  - loading / saving tile map JSON files.
 *
 * Notes on the original starting shape (changes made):
 *  - `#viewport` was missing as a private field (added).
 *  - There were two `viewportHeight` setters (the second was meant to be
 *    `worldHeight`).
 *  - A few template-literal / syntax typos were fixed.
 *  - `world` is stored as world[y][x]; each cell holds `null` or a tile
 *    descriptor `{ name, cellW, cellH }`. Tiles larger than one cell must be
 *    an integer multiple of the default tile size on both axes.
 */
export default class MapEditor {
  static VERSION = 1;
  static DEFAULT_CELLS_X = 25;
  static DEFAULT_CELLS_Y = 18;
  static DEFAULT_TILE_SIZE = [32, 32];
  static MAP_TYPES = ['platformer', 'overhead', 'isometric'];
  static MIN_ZOOM = 0.1;
  static MAX_ZOOM = 4;

  #editor;               // reference back to the main Editor

  #grid;                 // #map-editor root element
  #scroll;               // scrollable viewport element
  #canvas;               // drawing surface
  #drawing;              // TileDrawing instance
  #statusBar;

  #world;                // world[y][x] = null | tile descriptor
  #viewport = [25, 18];  // always-visible cells [x, y]

  #name;
  #type;
  #tileSize;             // default tile (cell) size [w, h]
  #tileSheets = new Map();   // sheetName -> {json, image, tiles: Map}
  #tilesByName = new Map();  // tileName -> {name, sheet, sx, sy, w, h, cellW, cellH}

  #selection = [];       // [{x, y, w, h}] committed selection regions
  #dragStart = null;     // {x, y} cell where a drag-selection began
  #dragging = false;
  #pendingDropTile = null; // tile descriptor being dragged over the grid
  #dragCells = null;
  #dragImage = null;

  #triggers = [];
  #actions = [];
  #actors = [];
  #states = [];
  #scripts = [];

  #backgroundTile = null;

  #onChange = null;      // () => void, fired after any mutation
  #onStatus = null;      // (message, isError) => void

  #dirty = false;
  #copyBlankTiles = false;

  /**
   * @param {TileMapEditor} tileMapEditor - The tile map editor instance
   * @param {object} options
   * @param {string} options.name
   * @param {'platformer'|'overhead'|'isometric'} options.type
   * @param {[number,number]} options.tileSize  default tile size [w, h]
   * @param {[number,number]} options.world     world size in cells [cols, rows]
   * @param {[number,number]} options.viewport  visible cells [x, y]
   * @param {HTMLElement} options.container     element to build into (#editorContainer)
   */
  constructor(tileMapEditor, options = {}) {
    this.#editor = tileMapEditor;
    MapSerializers.editor = this;

    const {
      name = 'Untitled Map',
      type = 'platformer',
      tileSize = [...MapEditor.DEFAULT_TILE_SIZE],
      world = [MapEditor.DEFAULT_CELLS_X, MapEditor.DEFAULT_CELLS_Y],
      viewport = [MapEditor.DEFAULT_CELLS_X, MapEditor.DEFAULT_CELLS_Y],
      container = document.getElementById('editorContainer'),
    } = options;

    this.#name = name;
    this.#type = MapEditor.MAP_TYPES.includes(type) ? type : 'platformer';
    this.#tileSize = [tileSize[0], tileSize[1]];
    this.#viewport = [viewport[0], viewport[1]];

    // The world model must exist before anything reads worldWidth/worldHeight.
    this.#world = Array.from({ length: world[1] }, () => new Array(world[0]).fill(null));

    // ---- build the editor view ----
    this.#grid = document.createElement('div');
    this.#grid.id = 'map-editor';
    this.#grid.style.width = `${this.#tileSize[0] * this.#viewport[0]}px`;
    this.#grid.style.height = `${this.#tileSize[1] * this.#viewport[1]}px`;

    this.#scroll = document.createElement('div');
    this.#scroll.className = 'editor-scroll';
    this.#scroll.tabIndex = 0;

    this.#canvas = document.createElement('canvas');
    this.#canvas.className = 'editor-canvas';

    this.#statusBar = document.createElement('div');
    this.#statusBar.className = 'editor-status';
    this.#statusBar.textContent = 'Ready.';

    this.#scroll.appendChild(this.#canvas);
    this.#grid.appendChild(this.#scroll);
    this.#grid.appendChild(this.#statusBar);
    container.appendChild(this.#grid);

    this.#drawing = new TileDrawing(this, this.#canvas);
    this.#drawing.setTileResolver((tileName) => this.#resolveTileImage(tileName));
    this.#syncDrawingConfig();

    // give the main editor access to the tiles in the map editor
    this.#editor.setTileResolver((tileName) => this.#resolveTileImage(tileName));

    this.#bindEvents();
    this.#updateWorld();
  }

  // ============================================================ accessors

  get hasMap() {
    return this.#dirty;
  }

  get tileMapEditor() {
    return this.#editor;
  }

  get filesLocation() {
    return 'samples/';
  }

  set backgroundTile(tileId) {
    this.#backgroundTile = this.resolveTile(tileId);
    this.#drawing.setBackgroundTile(this.#world, this.#backgroundTile);
  }

  get backgroundTile() {
    return this.#backgroundTile;
  }

  get copyEmpty() {
    return this.#copyBlankTiles;
  }

  set copyEmpty(state) {
    this.#copyBlankTiles = state;
  }

  get viewportWidth() {
    return this.#viewport[0];
  }

  set viewportWidth(x) {
    this.#viewport[0] = Math.max(1, x | 0);
    this.#updateWorld();
  }

  get viewportHeight() {
    return this.#viewport[1];
  }

  set viewportHeight(y) {
    this.#viewport[1] = Math.max(1, y | 0);
    this.#updateWorld();
  }

  get worldWidth() {
    return this.#world ? this.#world[0].length : 0;
  }

  set worldWidth(x) {
    this.#resizeWorld(Math.max(1, x | 0), this.#world.length);
  }

  get worldHeight() {
    return this.#world ? this.#world.length : 0;
  }

  set worldHeight(y) {
    this.#resizeWorld(this.worldWidth, Math.max(1, y | 0));
  }

  get name() {
    return this.#name;
  }

  set name(name) {
    this.#name = name;
    this.#notify();
  }

  get type() {
    return this.#type;
  }

  set type(type) {
    if (!MapEditor.MAP_TYPES.includes(type)) {
      this.#status(`Unknown map type "${type}"; keeping "${this.#type}".`, true);
      return;
    }
    this.#type = type;
    this.#syncDrawingConfig();
    this.#updateWorld();
    this.#notify();
  }

  get defaultTileSize() {
    return [...this.#tileSize];
  }

  set defaultTileSize(size) {
    if (Array.isArray(size))
      this.#tileSize = [size[0], size[1]];
    else
      this.#tileSize = [size, size];

    this.#syncDrawingConfig();
    this.#updateWorld();
    this.#notify();
  }

  get zoom() {
    return this.#drawing.zoom;
  }

  set zoom(z) {
    this.#drawing.zoom = Math.max(MapEditor.MIN_ZOOM, Math.min(MapEditor.MAX_ZOOM, z));
    this.#updateWorld();
    this.#notify();
  }

  get selection() {
    return this.#selection.map((r) => ({ ...r }));
  }

  get triggers() { return this.#triggers; }
  get actions() { return this.#actions; }
  get states() { return this.#states; }
  get scripts() { return this.#scripts; }

  // ============================================================ callbacks

  /** Register a callback fired after any world/data mutation. */
  set onChange(fn) { this.#onChange = fn; }
  /** Register a status-line callback: (message, isError) => void */
  set onStatus(fn) { this.#onStatus = fn; }

  // ============================================================ tiles

  /** All loaded tile descriptors, keyed by tile name. */
  get tiles() {
    return this.#tilesByName;
  }

  get tileSheets() {
    return this.#tileSheets;
  }

  set dropTile(tile) {
    this.#pendingDropTile = tile;
  }

  get dropTile() {
    return this.#pendingDropTile;
  }

  saveWorkspace() {
    return this.toJSON();
  }

  #simplify() {
    const simplified = {}, rel = this.tileMapEditor.editorUrl + 'samples/';
    for (let name of this.#tileSheets.keys()) {
      simplified[name] = this.#tileSheets.get(name).file.replace(rel, '');
    }
    return simplified;
  }

  /**
   * Register a TileSheet (parsed JSON). Loads its bitmap and indexes its tiles.
   * @param {object} sheetJson a tileSheet:true document
   * @returns {Promise<object>} the registered sheet record
   */
  async addTileSheet(fileName, sheetJson) {
    if (!sheetJson || sheetJson.tileSheet !== true) {
      throw new Error('Not a tile sheet: missing "tileSheet": true');
    }
    const sheetName = sheetJson.name || `sheet_${this.#tileSheets.size}`;
    const record = {
      json: sheetJson,
      name: sheetName,
      file: `${this.tileMapEditor.editorUrl}${this.filesLocation}${fileName}`,
      mapId: sheetJson.mapId || sheetName,
      image: null,
      tiles: new Map(),
    };
    const img = new Image();
    img.src = sheetJson.bitmap.image;
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error(`Failed to load tile sheet bitmap: ${sheetJson.bitmap.image}`));
    });
    record.image = img;
    const [tw, th] = sheetJson.tileSize;
    for (const [tileName, [sx, sy]] of Object.entries(sheetJson.tiles)) {
      const tileId = `${record.mapId}.${tileName}`;
      const descriptor = {
        id: tileId,
        name: tileName,
        sheet: record.name,
        sheetId: record.mapId,
        sx, sy,
        w: tw, h: th,
        cellW: tw / this.#tileSize[0],
        cellH: th / this.#tileSize[1],
      };
      record.tiles.set(tileName, descriptor);
      this.#tilesByName.set(tileId, descriptor);
    }
    this.#tileSheets.set(record.mapId, record);
    this.#notify();
    return record;
  }

  /** Resolve a tile descriptor by name. */
  resolveTile(name) {
    return this.#tilesByName.get(name) || null;
  }

  /** Look up the sheet bitmap + source rect for drawing. */
  #resolveTileImage(tileName) {
    const descriptor = this.#tilesByName.get(tileName);
    if (!descriptor) return null;
    const sheet = this.#tileSheets.get(descriptor.sheetId);
    if (!sheet || !sheet.image) return null;
    return { img: sheet.image, sx: descriptor.sx, sy: descriptor.sy, w: descriptor.w, h: descriptor.h };
  }

  /**
   * Check whether a tile can occupy the grid given the default tile size.
   * @returns {{valid: boolean, reason?: string}}
   */
  checkTileFit(descriptor) {
    if (!descriptor) return { valid: false, reason: 'No tile specified.' };
    const [cellW, cellH] = this.#tileSize;
    const cw = descriptor.w / cellW;
    const ch = descriptor.h / cellH;
    if (!Number.isInteger(cw) || !Number.isInteger(ch)) {
      return {
        valid: false,
        reason: `Tile "${descriptor.name}" is ${descriptor.w}×${descriptor.h}px; grid cells are ${cellW}×${cellH}px. ` +
          `Tile dimensions must be whole multiples of the default tile size on both axes ` +
          `(got ${cw.toFixed(2)}×${ch.toFixed(2)} cells).`,
      };
    }
    return { valid: true };
  }

  /**
   * Place a tile so that it covers cells [cellX, cellY] .. +cellW/cellH.
   * The anchor is clamped so the tile stays inside the world.
   * @param {object|string} tile tile descriptor or tile name
   * @returns {boolean} whether the tile was placed
   */
  addTile(tile, cellX, cellY, noCommit = false) {
    this.#dirty = true;
    const descriptor = typeof tile === 'string' ? this.resolveTile(tile) : tile;
    if (!descriptor) {
      this.#status('Cannot place tile: unknown tile.', true);
      return false;
    }
    const fit = this.checkTileFit(descriptor);
    if (!fit.valid) {
      this.#status(fit.reason, true);
      return false;
    }
    const spanX = descriptor.w / this.#tileSize[0];
    const spanY = descriptor.h / this.#tileSize[1];
    const x = Math.max(0, Math.min(this.worldWidth - Math.ceil(spanX), cellX | 0));
    const y = Math.max(0, Math.min(this.worldHeight - Math.ceil(spanY), cellY | 0));
    for (let dy = 0; dy < spanY; dy++) {
      for (let dx = 0; dx < spanX; dx++) {
        this.#world[y + dy][x + dx] = descriptor;
      }
    }
    if (!noCommit) {
      this.tileMapEditor.triggerHandler('addTile', tile, x, y);
      this.#status(`Placed "${descriptor.name}" at (${x}, ${y}).`);
      this.#notify();
    }
    return true;
  }

  /** Remove the tile covering a single cell (whole tile if it spans cells). */
  removeTile(cellX, cellY) {
    if (cellX < 0 || cellY < 0 || cellY >= this.worldHeight || cellX >= this.worldWidth) return false;
    const tile = this.#world[cellY][cellX];
    if (!tile) return false;
    const spanX = tile.w / this.#tileSize[0];
    const spanY = tile.h / this.#tileSize[1];
    // Find the tile's anchor by scanning up/left from the cell.
    let ax = cellX, ay = cellY;
    while (ax > 0 && this.#world[cellY][ax - 1] === tile) ax--;
    while (ay > 0 && this.#world[ay - 1][Math.min(ax, this.worldWidth - 1)] === tile) ay--;
    for (let dy = 0; dy < spanY; dy++) {
      for (let dx = 0; dx < spanX; dx++) {
        const yy = ay + dy, xx = ax + dx;
        if (yy < this.worldHeight && xx < this.worldWidth) this.#world[yy][xx] = null;
      }
    }
    this.tileMapEditor.triggerHandler('removeTile', tile, cellX, cellY);
    this.#notify();
    return true;
  }

  fillWithTile(tile, region) {
    for (let y = region.y; y < region.y + region.h; y++)
      for (let x = region.x; x < region.x + region.w; x++)
        this.addTile(tile, x, y, true);

    this.tileMapEditor.triggerHandler('fillTiles', tile, region);
    this.#status(`Created "${tile.name}" in area (${region.x}, ${region.y}, ${region.x + region.w}, ${region.y + region.h}).`);
    this.#notify();
  }

  getTileAt(cellX, cellY) {
    if (cellY < 0 || cellX < 0 || cellY >= this.worldHeight || cellX >= this.worldWidth) return null;
    return this.#world[cellY][cellX];
  }

  /** Remove every tile inside the current selection regions. */
  removeSelected() {
    if (!this.#selection.length) return 0;
    let removed = 0;
    const seen = new Set();
    for (const region of this.#selection) {
      for (let y = region.y; y < region.y + region.h; y++) {
        for (let x = region.x; x < region.x + region.w; x++) {
          const tile = this.getTileAt(x, y);
          if (tile && !seen.has(tile)) {
            seen.add(tile);
            this.removeTile(x, y);
            removed++;
          }
        }
      }
    }
    this.#status(`Removed ${removed} tile(s).`);
    this.tileMapEditor.triggerHandler('deleteSelection', seen);
    this.#notify();
    return removed;
  }

  clearWorld() {
    for (const row of this.#world) row.fill(null);
    this.#selection = [];
    this.#dirty = false;
    this.tileMapEditor.triggerHandler('clearMap');
    this.#notify();
  }

  /**
   * Reset the editor to a fresh map (new world, name, type, tile size).
   * Loaded tile sheets are kept.
   */
  reset(options = {}) {
    const {
      name = 'Untitled Map',
      type = 'platformer',
      tileSize = [...MapEditor.DEFAULT_TILE_SIZE],
      world = [MapEditor.DEFAULT_CELLS_X, MapEditor.DEFAULT_CELLS_Y],
      viewport = [MapEditor.DEFAULT_CELLS_X, MapEditor.DEFAULT_CELLS_Y],
    } = options;
    this.#dirty = false;
    this.#name = name;
    this.#type = MapEditor.MAP_TYPES.includes(type) ? type : 'platformer';
    this.#tileSize = [tileSize[0], tileSize[1]];
    this.#viewport = [viewport[0], viewport[1]];
    this.#world = Array.from({ length: world[1] }, () => new Array(world[0]).fill(null));
    this.#selection = [];
    this.#drawing.setSelectionRegions(this.#selection);
    this.#syncDrawingConfig();
    this.#updateWorld();
    this.#status('New map.');
    this.tileMapEditor.triggerHandler('reset', options);
    this.#notify();
  }

  // ============================================================ selection

  /** Replace the selection with a single cell. */
  selectCell(cellX, cellY, additive = false) {
    if (cellX < 0 || cellY < 0 || cellY >= this.worldHeight || cellX >= this.worldWidth) return;
    if (additive) {
      // Shift-click only adds its own outline if the cell is not already
      // inside an existing selection region's bounding rectangle.
      const inside = this.#selection.some(
        (r) => cellX >= r.x && cellX < r.x + r.w && cellY >= r.y && cellY < r.y + r.h
      );
      if (!inside) this.#selection.push({ x: cellX, y: cellY, w: 1, h: 1 });
    } else {
      this.#selection = [{ x: cellX, y: cellY, w: 1, h: 1 }];
    }
    this.#drawing.setSelectionRegions(this.#selection);
    this.tileMapEditor.triggerHandler('selection', 'cell', this.#selection)
    this.#notify();
  }

  /** Replace the selection with a rectangle (used when a drag ends). */
  selectRegion(isFill, region) {
    this.#selection = [region];
    if (isFill)
      this.fillWithTile(this.getTileAt(this.#dragStart.x, this.#dragStart.y), region);

    this.#drawing.setSelectionRegions(this.#selection);
    this.tileMapEditor.triggerHandler('selection', 'region', this.#selection);
    this.#notify();
  }

  clearSelection() {
    this.#selection = [];
    this.#drawing.setSelectionRegions(this.#selection);
    this.#notify();
  }

  /** Unique selected cell coords. */
  getSelectedCells() {
    const cells = [];
    const seen = new Set();
    for (const r of this.#selection) {
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          const key = `${x},${y}`;
          if (!seen.has(key)) {
            seen.add(key);
            cells.push([x, y]);
          }
        }
      }
    }
    return cells;
  }

  inSelection([x, y]) {
    if (!this.#selection) return false;
    let inRegion = false;
    this.#selection.forEach(s => {
      inRegion = inRegion || (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
    });
    return inRegion;
  }

  // ============================================================ world

  #resizeWorld(newW, newH) {
    const next = Array.from({ length: newH }, (_, y) =>
      Array.from({ length: newW }, (_, x) => (this.#world[y] ? this.#world[y][x] ?? null : null))
    );
    this.#world = next;
    // Drop selection regions that fall outside the new world.
    this.#selection = this.#selection.filter(
      (r) => r.x < newW && r.y < newH
    );
    this.#drawing.setSelectionRegions(this.#selection);
    this.#updateWorld();
    this.tileMapEditor.triggerHandler('resizeMap', newW, newH)
    this.#notify();
  }

  #syncDrawingConfig() {
    this.#drawing.configure({
      type: this.#type,
      tileSize: this.#tileSize,
      world: [this.worldWidth || 1, this.worldHeight || 1],
    });
  }

  /** Resize the canvas + scroll area to match world/viewport/zoom. */
  #updateWorld() {
    const [pxW, pxH] = this.#drawing.pixelSize();
    this.#canvas.style.width = `${pxW}px`;
    this.#canvas.style.height = `${pxH}px`;
    // Viewport box: viewport cells at current zoom, but never smaller than
    // the visible container (which fills the editor area).
    //this.#scroll.style.width = `${Math.max(1, this.#viewport[0] * this.#tileSize[0] * this.zoom)}px`;
    this.#scroll.style.width = '100%';
    this.#scroll.style.height = `${Math.max(1, this.#viewport[1] * this.#tileSize[1] * this.zoom)}px`;
    this.#grid.style.width = '100%';
    this.#grid.style.height = '100%';
    this.#drawing.draw(this.#world);
  }

  /** Zoom so the entire world fits inside the viewport. */
  zoomToFit() {
    const rect = this.#scroll.getBoundingClientRect();
    const [tw, th] = this.#tileSize;
    let z;
    if (this.#type === 'isometric') {
      const sum = this.worldWidth + this.worldHeight;
      z = Math.min(rect.width / (sum * tw * 0.5), rect.height / (sum * th * 0.5));
    } else {
      z = Math.min(rect.width / (this.worldWidth * tw), rect.height / (this.worldHeight * th));
    }
    this.zoom = Math.max(MapEditor.MIN_ZOOM, Math.min(MapEditor.MAX_ZOOM, z));
    this.tileMapEditor.triggerHandler('fitZoom', this.zoom);
    this.#status(`Zoom ${Math.round(this.zoom * 100)}% (fit world).`);
  }

  // ============================================================ triggers etc.

  addTrigger(trigger) { this.#triggers.push(trigger); this.#notify(); return trigger; }
  addAction(action) { this.#actions.push(action); this.#notify(); return action; }
  addState(state) { this.#states.push(state); this.#notify(); return state; }
  addScript(script) { this.#scripts.push(script); this.#notify(); return script; }

  // ============================================================ save / load

  /**
   * Serialize the map. Format mirrors the platformer tile map document:
   * tileMap/version/definition with sizes, config, triggers, and a compact
   * `map.tiles` layout ({tileName: [[x,y], ...]}).
   */
  toJSON() {
    // serialize the layout
    const serializer = MapSerializers.get(this.#type);
    const layout = serializer.generateLayout(this.worldWidth, this.worldHeight, this.#world);
    const sheets = {};
    this.#tileSheets.forEach((v, k) => {
      sheets[k] = this.tileMapEditor.getRelativeUrl(v.file);
    });

    return {
      tileMap: true,
      version: MapEditor.VERSION,
      definition: {
        name: this.#name,
        type: this.#type,
        sizes: {
          world: [this.worldWidth, this.worldHeight],
          viewport: [this.#viewport[0], this.#viewport[1]],
        },
        config: {
          tileSize: this.#tileSize,
          tileSheets: sheets,
          backgroundTile: this.#backgroundTile?.id
        },
        triggers: this.#triggers,
        actions: this.#actions,
        states: this.#states,
        scripts: this.#scripts,
        map: layout
      },
    };
  }

  /** Save the map as a JSON file (browser download). */
  save(filename) {
    this.tileMapEditor.triggerHandler('saveMap');
    const json = this.toJSON();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `${this.#name.replace(/\s+/g, '_')}.tilemap.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.tileMapEditor.triggerHandler('mapSaved', json);
    this.#status(`Saved ${a.download}.`);
    return json;
  }

  async loadTileSheets(config) {
    // re-load tile sheets
    const keys = Object.keys(config.tileSheets);
    const rel = this.tileMapEditor.editorUrl + 'samples/';
    const sheets = [];
    for (let key of keys) {
      const sheetPath = config.tileSheets[key].split('/');
      const sheetUrl = sheetPath[sheetPath.length - 1];
      const {default: tileSheet} = await import(new URL(sheetUrl, rel), {with: {type: 'text'}});
      sheets.push(this.tileMapEditor.tileBrowser.addTileSheet(sheetUrl, JSON.parse(tileSheet)));
    }
    return await Promise.all(sheets);
  }

  /**
   * Load a tile map document (parsed JSON). Tiles are placed by name, so the
   * referenced tile sheets must be loaded first (addTileSheet).
   */
  async load(json) {
    if (!json || json.tileMap !== true) throw new Error('Not a tile map document.');
    const def = json.definition || {};

    this.tileMapEditor.triggerHandler('loadMap', json);

    this.#name = def.name || this.#name;
    if (def.type) this.#type = def.type;
    const sizes = def.sizes || {};
    if (sizes.world) {
      this.#world = Array.from({ length: sizes.world[1] }, () =>
        new Array(sizes.world[0]).fill(null)
      );
    }
    if (sizes.viewport) this.#viewport = [sizes.viewport[0], sizes.viewport[1]];

    await this.loadTileSheets(def.config);
    if (def.config.backgroundTile)
      this.backgroundTile = def.config.backgroundTile;

    const map = def.map || {};
    if (map.tileSize) this.#tileSize = [map.tileSize[0] ?? map.tileSize, map.tileSize[1] ?? map.tileSize];
    this.#syncDrawingConfig();

    if (Array.from(Object.keys(map)).length > 0) {
      const deserializer = MapSerializers.get(this.#type);
      deserializer.resolveLayout(map, sizes.world[0], sizes.world[1], this.#world, (tileId) => { return this.resolveTile(tileId); });
    }

    this.#triggers = def.triggers || [];
    this.#actions = def.actions || [];
    this.#states = def.states || [];
    this.#scripts = def.scripts || [];
    this.#selection = [];
    this.#drawing.setSelectionRegions(this.#selection);
    this.#updateWorld();
    this.#notify();
    this.#status(`Loaded map "${this.#name}"`);

    this.tileMapEditor.triggerHandler('mapLoaded');
  }

  /** Fetch and load a tile map JSON file from a URL. */
  async loadFromFile(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
    return this.load(await res.json());
  }

  // ============================================================ events

  #bindEvents() {
    const canvas = this.#canvas;

    // --- mouse: selection + drag-select rectangle ---
    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || this.#canvas.draggable) return;
      this.#scroll.focus({ preventScroll: true });
      const [cx, cy] = this.#cellFromEvent(e);
      this.#dragStart = { x: cx, y: cy };
      this.#dragging = false;
      if (!e.shiftKey) this.selectCell(cx, cy, false);
      e.preventDefault();
    });

    canvas.addEventListener('mousemove', (e) => {
      const [cx, cy] = this.#cellFromEvent(e);
      this.#status(`cell (${cx}, ${cy})` + (this.getTileAt(cx, cy) ? ` — ${this.getTileAt(cx, cy).name}` : ''));
      let shouldUpdateGrid = false;

      if (!(e.buttons & 1) && this.#selection) {
        if (this.inSelection(this.#cellFromEvent(e))) {
          this.#drawing.setHover(this.getSelectedCells(), true, true);
          this.#canvas.draggable = true;
          shouldUpdateGrid = true;
        } else if (this.#drawing.hover !== null) {
          this.#drawing.setHover(null);
          this.#canvas.draggable = false;
          shouldUpdateGrid = true;
        }
      } else if (this.#dragStart && (e.buttons & 1)) {
        const x0 = Math.min(this.#dragStart.x, cx);
        const y0 = Math.min(this.#dragStart.y, cy);
        const x1 = Math.max(this.#dragStart.x, cx);
        const y1 = Math.max(this.#dragStart.y, cy);
        if (!this.#dragging && (x1 !== x0 || y1 !== y0)) this.#dragging = true;
        if (this.#dragging) {
          if (this.#drawing.hover)  // clear hover before highlight select
            this.#drawing.setHover(null);

          // ctrl+shift will copy the origin tile across the entire region
          this.#drawing.setDragRegion((e.shiftKey && e.ctrlKey), { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
          shouldUpdateGrid = true;
        }
      }

      if (shouldUpdateGrid)
        this.#drawing.draw(this.#world);
    });

    canvas.addEventListener('mouseup', (e) => {
      if (e.button !== 0 || this.#canvas.draggable || !this.#dragStart) return;
      const [cx, cy] = this.#cellFromEvent(e);
      if (this.#dragging) {
        const x0 = Math.min(this.#dragStart.x, cx);
        const y0 = Math.min(this.#dragStart.y, cy);
        const x1 = Math.max(this.#dragStart.x, cx);
        const y1 = Math.max(this.#dragStart.y, cy);
        this.selectRegion((e.ctrlKey && e.shiftKey), { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
      } else if (e.shiftKey) {
        this.selectCell(cx, cy, true);
      }

      if (this.#selection) {
        this.#dragCells = this.getSelectedCells();
        this.#drawing.genDragImage(this.#world, this.worldWidth, this.worldHeight, this.#dragCells,
          (data) => {
            this.#dragImage = new Image();
            this.#dragImage.src = data;
          });
      }

      this.#dragStart = null;
      this.#dragging = false;
      this.#canvas.draggable = false;
      this.#drawing.setDragRegion(null);
      this.#drawing.draw(this.#world);
    });

    canvas.addEventListener('mouseleave', () => {
      this.#drawing.setDragRegion(null);
      this.#drawing.setHover(null);
      this.#canvas.draggable = false;
      this.#drawing.draw(this.#world);
    });

    // --- zoom: ctrl/cmd + wheel ---
    this.#scroll.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return; // plain wheel scrolls
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      this.zoom = this.#drawing.zoom * factor;
    }, { passive: false });

    // --- drag & drop of tiles from the TileSheet browser ---
    canvas.addEventListener('dragover', (e) => {
      e.preventDefault(); // allow the drop

      this.#drawing.setHover(this.#cellsForHover(e), e.dataTransfer.types.find(type => {
        return ['application/x-tilemap-tile','application/x-tilemap-selection'].includes(type);
      }));
      this.#drawing.draw(this.#world);
    });

    canvas.addEventListener('dragstart', (e) => {
      if (!this.#dragCells) return;

      e.dataTransfer.setData('application/x-tilemap-selection', JSON.stringify(this.#dragCells));
      e.dataTransfer.setDragImage(this.#dragImage, 20, 20);
    });

    canvas.addEventListener('dragleave', () => {
      this.#drawing.setHover(null);
      this.#drawing.draw(this.#world);
      this.#canvas.draggable = false;
    });

    canvas.addEventListener('drop', (e) => {
      let payload = null;
      try {
        if (e.dataTransfer.types.includes('application/x-tilemap-tile'))
          payload = JSON.parse(e.dataTransfer.getData('application/x-tilemap-tile'));
        else
          payload = JSON.parse(e.dataTransfer.getData('application/x-tilemap-selection'));
      } catch { /* not a tile drag */ }

      this.#drawing.setHover(null);
      this.#drawing.draw(this.#world);
      this.#canvas.draggable = false;

      e.preventDefault();

      if (payload && payload.id) {
        const descriptor = this.resolveTile(payload.id);
        if (!descriptor) {
          this.#status(`Unknown tile "${payload.id}".`, true);
          return;
        }
        const fit = this.checkTileFit(descriptor);
        if (!fit.valid) {
          this.#status(fit.reason, true);
          return; // inform the user why the tile cannot be dropped
        }

        const [cx, cy] = this.#cellFromEvent(e);
        this.addTile(descriptor, cx, cy);
        this.dropTile = null;
      } else if (payload && Array.isArray(payload)) {
        const atCell = this.#cellFromEvent(e);
        const diff = [atCell[0] - payload[0][0], atCell[1] - payload[0][1]];

        // move or copy the cells
        payload.forEach(c => {
          if (this.#copyBlankTiles || this.#world[c[1]][c[0]] !== null)
            this.#world[c[1] + diff[1]][c[0] + diff[0]] = this.#world[c[1]][c[0]];

          if (!e.ctrlKey)
            this.#world[c[1]][c[0]] = null;
        });

        // move the selection with the tiles
        this.#selection.forEach((sel, i) => {
          this.#selection[i].x += diff[0];
          this.#selection[i].y += diff[1];
        });

        // move where drag tiles is now
        this.#dragCells.forEach((c, i) => {
          this.#dragCells[i][0] += diff[0];
          this.#dragCells[i][1] += diff[1];
        })

      } else {
        this.#status('Cannot drop here.', true);
        return;
      }

      this.#drawing.draw(this.#world);
    });

    // --- delete key ---
    this.#scroll.addEventListener('keydown', (e) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const cells = this.getSelectedCells();
      if (!cells.length) return;
      e.preventDefault();
      if (cells.length > 1 && !confirm(`Remove tiles from ${cells.length} selected cells?`)) return;
      this.removeSelected();
      this.#drawing.draw(this.#world);
    });
  }

  #cellFromEvent(e) {
    const rect = this.#canvas.getBoundingClientRect();
    const [fx, fy] = this.#drawing.screenToCell(e.clientX - rect.left, e.clientY - rect.top);
    return [Math.floor(fx), Math.floor(fy)];
  }

  #cellsForHover(e) {
    const [cx, cy] = this.#cellFromEvent(e);
    if (cx < 0 || cy < 0 || cy >= this.worldHeight || cx >= this.worldWidth) return [];
    return [[cx, cy]];
  }

  #status(message, isError = false) {
    this.#statusBar.textContent = message;
    this.#statusBar.classList.toggle('error', isError);
    if (this.#onStatus) this.#onStatus(message, isError);
  }

  #notify() {
    if (this.#onChange) this.#onChange();
  }
}