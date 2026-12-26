/**
 * TileSheetBrowser
 * ----------------
 * The right-hand panel showing the tile library, grouped by tile sheet.
 * Each sheet renders as a header followed by a grid of tiles with the tile
 * name below each tile. Tiles can be dragged from here into the editor grid
 * (dataTransfer carries the sheet + tile name; the editor validates the drop).
 *
 * A "hide" button collapses the browser and shows a vertical tab on the right
 * edge of the screen reading "TileSheet Browser"; clicking the tab restores it.
 * Selecting a tile shows its info (name, top-left position, size, sheet)
 * below the browser.
 */
export default class TileSheetBrowser {
  #tmEditor;
  #editor;
  #panel;
  #body;
  #info;
  #tab;
  #fileInput;
  #hidden = false;
  #onTileSelected = null;

  constructor(tileMapEditor, mapEditor, container) {
    this.#tmEditor = tileMapEditor;
    this.#editor = mapEditor;

    this.#panel = document.createElement('aside');
    this.#panel.id = 'tileSheetBrowser';

    const header = document.createElement('div');
    header.className = 'tsb-header';
    const title = document.createElement('span');
    title.textContent = 'Tile Sheets';
    title.className = 'tsb-title';

    const loadBtn = document.createElement('button');
    loadBtn.textContent = 'Load TileSheet…';
    loadBtn.title = 'Load tile sheet JSON files';
    loadBtn.addEventListener('click', () => this.#fileInput.click());

    const hideBtn = document.createElement('button');
    hideBtn.textContent = '✕';
    hideBtn.title = 'Hide TileSheet Browser';
    hideBtn.addEventListener('click', () => this.hide());

    header.append(title, loadBtn, hideBtn);

    this.#body = document.createElement('div');
    this.#body.className = 'tsb-body';

    this.#info = document.createElement('div');
    this.#info.className = 'tsb-info';
    this.#info.innerHTML = '<em>Select a tile to see its details.</em>';

    this.#fileInput = document.createElement('input');
    this.#fileInput.type = 'file';
    this.#fileInput.accept = '.json,application/json';
    this.#fileInput.multiple = true;
    this.#fileInput.style.display = 'none';
    this.#fileInput.addEventListener('change', () => {
      for (const file of this.#fileInput.files) this.#loadTileSheetFile(file);
      this.#fileInput.value = '';
    });

    this.#panel.append(header, this.#body, this.#info, this.#fileInput);
    container.appendChild(this.#panel);

    // Vertical tab, shown when the browser is hidden.
    this.#tab = document.createElement('div');
    this.#tab.id = 'browserTab';
    this.#tab.textContent = 'TileSheet Browser';
    this.#tab.addEventListener('click', () => this.show());
    document.body.appendChild(this.#tab);
    this.#tab.hidden = true;
  }

  get tileMapEditor() {
    return this.#tmEditor;
  }

  get element() {
    return this.#panel;
  }

  /** Register a callback fired when a tile is selected/clicked. */
  set onTileSelected(fn) {
    this.#onTileSelected = fn;
  }

  async #loadTileSheetFile(file) {
    try {
      const text = await file.text();
      await this.addTileSheet(file.name, JSON.parse(text));
    } catch (err) {
      this.#renderError(`Failed to load "${file.name}": ${err.message}`);
    }
  }

  /**
   * Load a tile sheet document. Accepts a parsed JSON object.
   */
  async addTileSheet(fileName, sheetJson) {
    try {
      const record = await this.#editor.addTileSheet(fileName, sheetJson);
      this.#renderSheet(record);
      return record;
    } catch (err) {
      this.#renderError(err.message);
      throw err;
    }
  }

  #renderError(message) {
    const div = document.createElement('div');
    div.className = 'tsb-error';
    div.textContent = message;
    this.#body.appendChild(div);
  }

  #renderSheet(record) {
    // Replace an existing section for the same sheet name if reloaded.
    const existing = this.#body.querySelector(`[data-sheet="${CSS.escape(record.name)}"]`);
    if (existing) existing.remove();

    const section = document.createElement('section');
    section.className = 'tsb-sheet';
    section.dataset.sheet = record.sheet;

    const header = document.createElement('h3');
    header.className = 'tsb-sheet-name';
    header.textContent = `${record.name} (${record.json.tileSize[0]}×${record.json.tileSize[1]})`;
    section.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'tsb-tile-grid';

    for (const [tileName, descriptor] of record.tiles) {
      grid.appendChild(this.#createTileElement(tileName, descriptor, record));
    }
    section.appendChild(grid);
    this.#body.appendChild(section);
  }

  #createTileElement(tileName, descriptor, record) {
    const wrap = document.createElement('div');
    wrap.className = 'tsb-tile';
    wrap.draggable = true;
    wrap.title = `Drag "${descriptor.name}" into the grid`;

    // Thumbnail drawn from the sheet bitmap.
    const thumb = document.createElement('canvas');
    const scale = Math.min(48 / descriptor.w, 48 / descriptor.h, 2);
    thumb.width = Math.max(1, Math.round(descriptor.w * scale));
    thumb.height = Math.max(1, Math.round(descriptor.h * scale));
    const ctx = thumb.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (record.image) {
      ctx.drawImage(record.image, descriptor.sx, descriptor.sy, descriptor.w, descriptor.h,
        0, 0, thumb.width, thumb.height);
    }

    const label = document.createElement('span');
    label.className = 'tsb-tile-label';
    label.textContent = tileName;

    wrap.append(thumb, label);

    wrap.addEventListener('dragstart', (e) => {
      this.tileMapEditor.mapEditor.dropTile = descriptor;
      e.dataTransfer.setData('application/x-tilemap-tile',
        JSON.stringify({ tileId: descriptor.id }));
      e.dataTransfer.effectAllowed = 'copy';
      this.#selectTile(descriptor, record);
    });

    wrap.addEventListener('click', () => this.#selectTile(descriptor, record));

    return wrap;
  }

  #selectTile(descriptor, record) {
    this.#info.innerHTML = '';
    const rows = [
      ['Name', descriptor.id],
      ['Top-left', `[${descriptor.sx}, ${descriptor.sy}]`],
      ['Size', `${descriptor.w} × ${descriptor.h} px`],
      ['Tile sheet', record.name],
    ];
    const dl = document.createElement('dl');
    for (const [k, v] of rows) {
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      dl.append(dt, dd);
    }
    this.#info.appendChild(dl);
    if (this.#onTileSelected) this.#onTileSelected(descriptor.name, descriptor);
  }

  hide() {
    this.#hidden = true;
    this.#panel.hidden = true;
    this.#tab.hidden = false;
    document.dispatchEvent(new CustomEvent('tilemap:browser-toggled'));
  }

  show() {
    this.#hidden = false;
    this.#panel.hidden = false;
    this.#tab.hidden = true;
    document.dispatchEvent(new CustomEvent('tilemap:browser-toggled'));
  }

  get hidden() {
    return this.#hidden;
  }
}