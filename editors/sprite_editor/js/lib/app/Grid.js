import ColorUtil from './ColorUtil.js';

/**
 * Grid - a pixel-editor grid backed by the Canvas API.
 *
 * The Grid is a magnified view of a small image (typically a sprite).
 * Each grid cell represents exactly one pixel of the final output image.
 *
 * Interaction:
 *   - Hover over a cell: exposed via `hoveredX`, `hoveredY`, `hoveredColor`
 *     (hoveredColor is null when the cell is background).
 *   - Left click / left drag: fills the cell with the foreground color.
 *   - Right click / right drag: clears the cell (background color).
 *
 * Output:
 *   - `previewCanvas` / `previewImage`: a 1:1 image of the grid contents
 *     (cellsX x cellsY pixels, one pixel per cell).
 *
 * Colors are stored as any CSS color string (e.g. "#ff8800"). A cell that
 * has not been painted holds the sentinel Grid.BACKGROUND_COLOR.
 */
export default class Grid {
  /** Sentinel value stored in a cell that has not been painted. */
  static BACKGROUND_COLOR = -1;

  /** Smallest cell size (px) allowed when zooming out. */
  static MIN_CELL_SIZE = 2;

  /** Largest cell size (px) allowed when zooming in. */
  static MAX_CELL_SIZE = 512;

  static ACTIONS = {
    none: 0,
    painting: 1,
    erasing: 2,
    loading: 3,
    saving: 4,
    zoomIn: 5,
    zoomOut: 6,
    filling: 7,
    selecting: 8
  };


  // ---- geometry -------------------------------------------------------
  #cellsX = 32;
  #cellsY = 32;
  #gridWidth = 500;
  #gridHeight = 500;
  #cellSizeX = 0;
  #cellSizeY = 0;

  // ---- contents & colors ---------------------------------------------
  #cellContents = [];
  #foregroundColor = 'rgba(255,255,255,1)';
  #backgroundColor = 'rgba(0,0,0,0)';

  // ---- canvas & preview -----------------------------------------------
  #canvas = null;
  #ctx = null;
  #preview = null; // 2d context of the offscreen preview canvas
  #scratch = null;

  // ---- mouse state ------------------------------------------------------
  #hoverX = null;
  #hoverY = null;
  #hoverColor = null;
  #painting = null; // 'fill' | 'clear' | null (while a button is held down)
  #brushSize = 1;

  #currentAction = Grid.ACTIONS.none;
  #editorInst;

  // selections and skinning
  #selection = null;
  #skinFrame = null;
  #skinPrev = null;
  #skinNext = null;

  #drawCursor = true;

  /**
   * Create a new grid with the given display size and the number of cell
   * divisions along x and y. Optionally attach a canvas immediately.
   */
  constructor(spriteEditor, gridWidth = 500, gridHeight = 500, cellsX = 32, cellsY = 32, canvas = null) {
    this.#editorInst = spriteEditor;
    this.#gridWidth = gridWidth;
    this.#gridHeight = gridHeight;
    this.setCells(cellsX, cellsY);
    if (canvas) this.attachCanvas(canvas);
  }

  /**
   * Get the SpriteEditor for this Grid
   */
  get editor() {
    return this.#editorInst;
  }

  saveWorkspace() {
    return {
      cells: [this.#cellsX, this.#cellsY],
      dimensions: [this.#gridWidth, this.#gridHeight],
      data: this.#rle(this.#cellContents)
    };
  }

  fromWorkspace(grid) {
    this.#gridWidth = grid.dimensions[0];
    this.#gridHeight = grid.dimensions[1];
    this.setCells(... grid.cells);
    this.#elr(grid.data);
  }

  // =====================================================================
  // Geometry
  // =====================================================================

  get cellsX() {
    return this.#cellsX;
  }

  get cellsY() {
    return this.#cellsY;
  }

  /**
   * Set the number of cells in the grid. Changing it also clears the
   * contents of the grid.
   */
  setCells(cX, cY) {
    this.#cellsX = Math.max(1, Math.floor(cX));
    this.#cellsY = Math.max(1, Math.floor(cY));
    this.#cellSizeX = this.#gridWidth / this.#cellsX;
    this.#cellSizeY = this.#gridHeight / this.#cellsY;

    this.#editorInst.triggerHandler('gridResized', this.#cellsX, this.#cellsY, this.#cellSizeX, this.#cellSizeY);

    this.initialize();
    this.draw();
  }

  // =====================================================================
  // Colors (settable at runtime)
  // =====================================================================

  set brushSize(size) {
    this.#brushSize = size;
  }

  get brushSize() {
    return this.#brushSize;
  }

  /** The color used when a cell is filled (left click). */
  get foregroundColor() {
    return this.#foregroundColor;
  }

  set foregroundColor(value) {
    if (typeof value === 'string' && value.length > 0) {
      this.#foregroundColor = value;
      this.draw();
    }
  }

  /** The color shown in "cleared" cells (right click). */
  get backgroundColor() {
    return this.#backgroundColor;
  }

  set backgroundColor(value) {
    if (typeof value === 'string' && value.length > 0) {
      this.#backgroundColor = value;
      this.draw();
    }
  }

  // =====================================================================
  // Contents
  // =====================================================================

  get contentArray() {
    return this.#cellContents;
  }

  set contentArray(array) {
    this.#cellContents = array;
    this.#redraw();
  }

  setContentArray(array) {
    if (array)
      this.#cellContents = array;
    else
      this.clear();
    this.#redraw(false);
  }

  get hasImage() {
    return this.#cellContents.find(e => e !== Grid.BACKGROUND_COLOR);
  }

  // =====================================================================
  // Hover state (updated on mousemove)
  // =====================================================================

  /** X coordinate (column) of the cell under the cursor, or null. */
  get hoveredX() {
    return this.#hoverX;
  }

  /** Y coordinate (row) of the cell under the cursor, or null. */
  get hoveredY() {
    return this.#hoverY;
  }

  /**
   * Color of the cell under the cursor, or null when the cell is
   * background (or the cursor is outside the grid).
   */
  get hoveredColor() {
    return this.#hoverColor;
  }

  get selection() {
    return this.#selection;
  }

  set selection(value) {
    this.#selection = value;
  }

  get cursorVisible() {
    return this.#drawCursor;
  }

  set cursorVisible(state) {
    this.#drawCursor = state;
  }

  // =====================================================================
  // Actions
  // =====================================================================
  set action(action) {
    this.#currentAction = action;
  }

  get action() {
    return this.#currentAction;
  }

  // =====================================================================
  // Contents
  // =====================================================================

  get onionSkin() {
    return this.#skinFrame;
  }

  set onionSkin(frame) {
    this.#skinFrame = frame;
    this.draw();
  }

  async setPreviousOnionSkin(skin) {
    this.#skinPrev = skin ? await createImageBitmap(skin) : null;
  }

  async setNextOnionSkin(skin) {
    this.#skinNext = skin ? await createImageBitmap(skin) : null;
  }

  get previousOnionSkin() {
    return this.#skinPrev;
  }

  get nextOnionSkin() {
    return this.#skinNext;
  }

  /**
   * Get the stored color of a cell. Returns Grid.BACKGROUND_COLOR for
   * unpainted cells, and null for out-of-bounds coordinates.
   */
  getCellColor(x, y) {
    if (!this.#inBounds(x, y)) return null;
    return this.#cellContents[y][x];
  }

  /**
   * Fill a cell with the given color. Out-of-bounds calls are ignored.
   */
  fillCell(x, y, color, noCommit) {
    if (!this.#inBounds(x, y)) return;
    if (color === Grid.BACKGROUND_COLOR) {
      this.clearCell(x, y);
      return;
    }
    this.#cellContents[y][x] = color;
    if (!noCommit)
      this.#redraw();
  }

  /**
   * Fill a cell with the current foreground color.
   */
  paintCell(x, y, noCommit = false, color = this.#foregroundColor) {
    this.fillCell(x, y, color, noCommit);
  }

  /**
   * Set the cell to the background color.
   */
  clearCell(x, y, noCommit = false) {
    if (!this.#inBounds(x, y)) return;
    this.#cellContents[y][x] = Grid.BACKGROUND_COLOR;
    if (!noCommit)
      this.#redraw();
  }

  /**
   * Clear all of the cells back to the background color.
   */
  clear(redraw = true) {
    this.#cellContents = Array.from({ length: this.#cellsY }, () =>
      new Array(this.#cellsX).fill(Grid.BACKGROUND_COLOR)
    );
    this.editor.triggerHandler('clearGrid');
    if (redraw) {
      this.#redraw();
    }
  }

  /**
   * Convert ImageData, a Canvas, or an ImageBitmap to a 2D array of color strings, one per cell.
   * @param {ImageData|Canvas|ImageBitmap} source - The source of the image data
   * @returns {Array<Array<string>>} - A 2D array of color strings representing the source contents
   */
  getContentArrayFrom(source) {
    if (!source) return null;
    let imgData = source;
    let contentArray = Array.from({ length: this.#cellsY }, () =>
      new Array(this.#cellsX).fill(Grid.BACKGROUND_COLOR)
    );
    if (!imgData.data) {
      if (imgData instanceof ImageBitmap) {
        const tc = new OffscreenCanvas(source.width, source.height);
        const tctx = tc.getContext('2d', {
          alpha: true,
          colorType: 'float16'
        });
        tctx.drawImage(imgData, 0, 0);
        imgData = tctx.getImageData(0, 0, source.width, source.height);
        //source.close();
      } else
        // Accept a canvas element as well as a raw ImageData object.
        imgData = source.getContext('2d', {
          alpha: true,
          colorType: 'float16'
        }).getImageData(0, 0, source.width, source.height);
    }

    const w = Math.min(imgData.width, this.#cellsX);
    const h = Math.min(imgData.height, this.#cellsY);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * imgData.width + x) * 4;
        contentArray[y][x] = this.#rgbaToHex(
          imgData.data[i],
          imgData.data[i + 1],
          imgData.data[i + 2],
          imgData.data[i + 3]
        );
      }
    }

    return contentArray;
  }

  /**
   * Load the contents of the grid from image data (an ImageData object, or
   * any canvas element). Pixels outside the grid are ignored, and fully
   * transparent pixels are treated as background.
   */
  loadContentsFromImage(source, doClear = true) {
    this.editor.triggerHandler('loadSprite', source);
    if (doClear) this.clear();
    if (source)
      this.#cellContents = this.getContentArrayFrom(source);

    this.editor.triggerHandler('spriteLoaded');

    // Update the grid and preview with the new image.
    this.#redraw();
  }

  // =====================================================================
  // Preview (the 1:1 "output image")
  // =====================================================================

  /** The offscreen canvas holding the 1:1 preview image. */
  get previewCanvas() {
    return this.#preview ? this.#preview.canvas : null;
  }

  /** The preview context */
  get previewContext() {
    return this.#preview;
  }

  /**
   * The preview image that represents what is being edited in the Grid:
   * cellsX x cellsY ImageData, one pixel per grid cell.
   */
  get previewImage() {
    return this.#preview.getImageData(0, 0, this.#cellsX, this.#cellsY);
  }

  /**
   * Export the preview as a data URL (e.g. for a PNG download link).
   */
  toDataURL() {
    this.editor.triggerHandler('saveSprite');

    const out = document.createElement('canvas');
    out.width = this.#cellsX;
    out.height = this.#cellsY;
    out.getContext('2d', {
      alpha: true,
      colorType: 'float16'
    }).putImageData(this.previewImage, 0, 0);
    const dataUrl = out.toDataURL('image/png');

    this.editor.triggerHandler('spriteSaved');
    return dataUrl;
  }

  // =====================================================================
  // Drawing
  // =====================================================================

  /**
   * Initialize the grid before use.
   */
  initialize() {
    this.createPreview();
    this.clear();
  }

  /**
   * Create a new preview offscreen canvas.
   */
  createPreview() {
    let previewCanvas;
    if (typeof OffscreenCanvas !== 'undefined') {
      previewCanvas = new OffscreenCanvas(this.#cellsX, this.#cellsY);
    } else {
      previewCanvas = document.createElement('canvas');
      previewCanvas.width = this.#cellsX;
      previewCanvas.height = this.#cellsY;
    }
    this.#preview = previewCanvas.getContext('2d', {
        alpha: true,
        colorType: 'float16',
        willReadFrequently: true
      });
  }

  /**
   * Draw the entire grid on its canvas: cell contents, grid lines, and the
   * hover highlight.
   */
  async draw() {
    if (!this.#ctx) return;

    this.editor.triggerHandler('preDraw');

    const ctx = this.#ctx;
    const canvas = this.#canvas;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const sCtx = this.#scratch.getContext('2d', {alpha:true});

    let frame = null;
    if (this.editor?.organizer?.selected && this.editor?.organizer?.selected.length === 1) {
      frame = this.editor.organizer.selected[0];
    }

    if (this.previousOnionSkin) {
      ctx.save();
      ctx.globalAlpha = 0.40;
      ctx.drawImage(this.previousOnionSkin, 0, 0, this.#gridWidth, this.#gridHeight);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = '#ff000088'
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.restore();
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;

    // draw layers *before* the active layer
    if (frame && frame.activeLayerNum > 0) {
      ctx.save();
      ctx.scale(16,16);
      for (let idx = 0; idx < frame.activeLayerNum; idx++) {
        ctx.globalAlpha = (frame.layers[idx].transparency / 100);
        const l = frame.layers[idx];
        if (l.isVisible && l.getBitmap())
          ctx.drawImage(l.getBitmap(), 0, 0);
      }
      ctx.restore();
    }

    // draw the frame's active layer (if it's visible)
    if (frame && frame.activeLayer.isVisible) {
      ctx.save();
      ctx.globalAlpha = (frame.activeLayer.transparency / 100);
      this.drawContentsToGrid();
      ctx.restore();
    }

    // draw layers *after* the active layer
    ctx.globalCompositeOperation = 'source-over';
    if (frame && frame.activeLayerNum < frame.layers.length - 1) {
      ctx.save();
      ctx.scale(16,16);
      for (let idx = frame.activeLayerNum + 1; idx < frame.layers.length; idx++) {
        ctx.globalAlpha = (frame.layers[idx].transparency / 100);
        const l = frame.layers[idx];
        if (l.isVisible && l.getBitmap())
          ctx.drawImage(l.getBitmap(), 0, 0);
      }
      ctx.restore();
    }

    if (this.nextOnionSkin) {
      sCtx.clearRect(0,0,canvas.width,canvas.height);
      sCtx.save();
      sCtx.drawImage(this.nextOnionSkin, 0, 0, this.#gridWidth, this.#gridHeight);
      sCtx.globalCompositeOperation = 'source-atop';
      sCtx.fillStyle = '#0000ff88'
      sCtx.fillRect(0,0,canvas.width,canvas.height);
      sCtx.restore();

      ctx.globalAlpha = 0.75;
      ctx.drawImage(this.#scratch, 0, 0);
    }

    ctx.imageSmoothingEnabled = true;

    // Grid lines.
    if (this.editor.getSetting('showGridLines')) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= this.#cellsX; x++) {
        const px = Math.round(x * this.#cellSizeX) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, this.#gridHeight);
      }
      for (let y = 0; y <= this.#cellsY; y++) {
        const py = Math.round(y * this.#cellSizeY) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(this.#gridWidth, py);
      }
      ctx.stroke();
    }


    // Hover highlight: a high-contrast double outline.
    if (this.#hoverX !== null && this.#drawCursor) {
      const half = Math.floor(this.#brushSize / 2)
      const hx = (this.#hoverX - half) * this.#cellSizeX;
      const hy = (this.#hoverY - half) * this.#cellSizeY;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
      ctx.strokeRect(hx + 1.5, hy + 1.5, this.#cellSizeX * this.#brushSize - 3, this.#cellSizeY * this.#brushSize - 3);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.strokeRect(hx + 1.5, hy + 1.5, this.#cellSizeX * this.#brushSize - 3, this.#cellSizeY * this.#brushSize - 3);
    }

    // Selection highlight: a high-contrast outline
    if (this.#selection !== null) {
      const { topLeft, bottomRight } = this.#selection;
      const sx = topLeft[0] * this.#cellSizeX;
      const sy = topLeft[1] * this.#cellSizeY;
      const sw = (bottomRight[0] - topLeft[0] + 1) * this.#cellSizeX;
      const sh = (bottomRight[1] - topLeft[1] + 1) * this.#cellSizeY;
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 255, 0, 1.0)';
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = 5;
      ctx.strokeRect(sx + 1, sy + 1, sw - 2, sh - 2);
    }

    ctx.restore();
  }

  /**
   * Draw the contents of the grid to the canvas display of the grid.
   */
  drawContentsToGrid(data = this.#cellContents) {
    if (!this.#ctx) return;
    const ctx = this.#ctx;

    // Overdraw by 1px so anti-aliased gaps never show between cells.
    const w = Math.ceil(this.#cellSizeX);
    const h = Math.ceil(this.#cellSizeY);

    ctx.save();
    for (let y = 0; y < this.#cellsY; y++) {
      for (let x = 0; x < this.#cellsX; x++) {
        const content = data[y][x];
        ctx.fillStyle = content === Grid.BACKGROUND_COLOR
          ? this.#backgroundColor
          : content;
        ctx.fillRect(x * this.#cellSizeX, y * this.#cellSizeY, w, h);
      }
    }
    ctx.restore();
  }

  /**
   * Redraw the preview image with the contents of the grid (1px per cell).
   */
  updatePreview() {
    if (!this.#preview) return;
    this.#preview.clearRect(0, 0, this.#cellsX, this.#cellsY);
    for (let y = 0; y < this.#cellsY; y++) {
      for (let x = 0; x < this.#cellsX; x++) {
        let fill = this.#cellContents[y][x];
        if (fill === Grid.BACKGROUND_COLOR) fill = this.#backgroundColor;

        this.#preview.fillStyle = fill;
        this.#preview.fillRect(x, y, 1, 1);
      }
    }
    this.editor.triggerHandler('updatePreview');
  }

  /** Redraw both the on-screen grid and the 1:1 preview. */
  #redraw(update = true) {
    this.draw();
    if (update)
      this.updatePreview();
    if (this.editor.initialized)
      this.editor.refreshPreview();
  }

  refreshGrid() {
    this.#redraw();
  }

  // =====================================================================
  // Clipboard/Selection
  // =====================================================================

  copySelection(tL, bR) {
    const copiedCells = [];
    tL = tL || this.#selection.topLeft;
    bR = bR || this.#selection.bottomRight;
    for (let y = tL[1]; y < bR[1] + 1; y++) {
      for (let x = tL[0]; x < bR[0] + 1; x++) {
        copiedCells.push(this.getCellColor(x, y));
      }
    }
    return copiedCells;
  }

  clearSelection() {
    for (let y = this.#selection.topLeft[1]; y <= this.#selection.bottomRight[1]; y++) {
      for (let x = this.#selection.topLeft[0]; x <= this.#selection.bottomRight[0]; x++) {
        this.clearCell(x, y);
      }
    }
  }

  pasteSelection(clipboard, offsX = this.hoveredX, offsY = this.hoveredY) {
    if (clipboard) {
      let posX = offsX, fullWidth = posX + clipboard.width;
      clipboard.copy.forEach(color => {
        this.fillCell(offsX, offsY, color);
        offsX++;
        if (offsX === fullWidth) {
          offsX = posX;
          offsY++;
        }
      });
    }
  }

  pasteCells(selection, cells) {
    if (selection === null) {
      this.setContentArray(cells);
    } else {
      for (let y = selection.topLeft[1]; y < selection.bottomRight[1]; y++)
        for (let x = selection.topLeft[0]; x < selection.bottomRight[0]; x++)
          this.fillCell(x, y, cells[y - selection.topLeft[1]][x - selection.topLeft[0]], true);
    }
  }

  // =====================================================================
  // Zoom
  // =====================================================================

  /**
   * Zoom by a factor. factor > 1 zooms in (bigger cells, more detail),
   * factor < 1 zooms out. The cell count (and therefore the size of the
   * output image) does not change. Returns true if the zoom was applied.
   */
  zoom(factor = 1) {
    if (!(factor > 0)) return false;

    const maxW = Math.min(this.#cellsX * Grid.MAX_CELL_SIZE, this.#canvas ? this.#canvas.width : Infinity);
    const maxH = Math.min(this.#cellsY * Grid.MAX_CELL_SIZE, this.#canvas ? this.#canvas.height : Infinity);
    const minW = this.#cellsX * Grid.MIN_CELL_SIZE;
    const minH = this.#cellsY * Grid.MIN_CELL_SIZE;

    this.#gridWidth = Math.min(maxW, Math.max(minW, this.#gridWidth * factor));
    this.#gridHeight = Math.min(maxH, Math.max(minH, this.#gridHeight * factor));
    this.#cellSizeX = this.#gridWidth / this.#cellsX;
    this.#cellSizeY = this.#gridHeight / this.#cellsY;

    this.draw();
    return true;
  }

  /** Zoom in by 25%. */
  zoomIn(factor = 1.25) {
    this.editor.triggerHandler('zoomIn', factor);
    return this.zoom(factor);
  }

  /** Zoom out by 20%. */
  zoomOut(factor = 0.8) {
    this.editor.triggerHandler('zoomOut', factor);
    return this.zoom(factor);
  }

  /** Reset the zoom so the grid fills the attached canvas again. */
  resetZoom() {
    if (!this.#canvas) return false;
    this.#gridWidth = this.#canvas.width;
    this.#gridHeight = this.#canvas.height;
    this.#cellSizeX = this.#gridWidth / this.#cellsX;
    this.#cellSizeY = this.#gridHeight / this.#cellsY;

    this.editor.triggerHandler('zoomReset');

    this.draw();
    return true;
  }

  // =====================================================================
  // 90 degree rotation
  // =====================================================================

  // 90 degrees clockwise (returns a new grid; works on rectangular grids too)
  rotate90CW() {
    const rows = this.cellsY;
    const cols = this.cellsX;
    const rotated = Array.from({ length: cols }, () => new Array(rows));

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        rotated[x][rows - 1 - y] = this.contentArray[y][x];
      }
    }
    this.contentArray = rotated;
    this.#redraw();
  }

  // 90 degrees counter-clockwise
  rotate90CCW() {
    const rows = this.cellsY;
    const cols = this.cellsX;
    const rotated = Array.from({ length: cols }, () => new Array(rows));

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        rotated[cols - 1 - x][y] = this.contentArray[y][x];
      }
    }
    this.contentArray = rotated;
    this.#redraw();
  }

  // =====================================================================
  // Canvas attachment & mouse handling
  // =====================================================================

  /**
   * Attach the grid to a canvas element and enable mouse interaction.
   */
  attachCanvas(canvas) {
    this.detachCanvas();
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d', {
      alpha: true,
      colorType: 'float16',
      willReadFrequently: true
    });

    this.#scratch = new OffscreenCanvas(this.#gridWidth, this.#gridHeight);

    canvas.addEventListener('mousemove', this.#onMouseMove);
    canvas.addEventListener('mousedown', this.#onMouseDown);
    canvas.addEventListener('mouseleave', this.#onMouseLeave);
    canvas.addEventListener('contextmenu', this.#onContextMenu);
    window.addEventListener('mouseup', this.#onMouseUp);

    // Never let the grid display larger than the canvas itself.
    this.#gridWidth = Math.min(this.#gridWidth, canvas.width);
    this.#gridHeight = Math.min(this.#gridHeight, canvas.height);
    this.#cellSizeX = this.#gridWidth / this.#cellsX;
    this.#cellSizeY = this.#gridHeight / this.#cellsY;

    this.draw();
  }

  get mainCanvas() {
    return this.#canvas;
  }

  /**
   * Detach from the canvas and remove all mouse listeners.
   */
  detachCanvas() {
    if (!this.#canvas) return;
    const canvas = this.#canvas;
    canvas.removeEventListener('mousemove', this.#onMouseMove);
    canvas.removeEventListener('mousedown', this.#onMouseDown);
    canvas.removeEventListener('mouseleave', this.#onMouseLeave);
    canvas.removeEventListener('contextmenu', this.#onContextMenu);
    window.removeEventListener('mouseup', this.#onMouseUp);
    this.#canvas = null;
    this.#ctx = null;
  }

  /**
   * Map a mouse event to a grid cell. Returns {x, y} or null when the
   * cursor is outside the grid (also accounts for CSS-scaled canvases).
   */
  #cellAtEvent(e) {
    if (!this.#canvas) return null;
    const rect = this.#canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    const scaleX = this.#canvas.width / rect.width;
    const scaleY = this.#canvas.height / rect.height;
    const px = (e.clientX - rect.left) * scaleX;
    const py = (e.clientY - rect.top) * scaleY;

    if (px < 0 || py < 0 || px >= this.#gridWidth || py >= this.#gridHeight) {
      return null;
    }

    const x = Math.floor(px / this.#cellSizeX);
    const y = Math.floor(py / this.#cellSizeY);
    return this.#inBounds(x, y) ? { x, y } : null;
  }

  #onMouseMove = (e) => {
    const cell = this.#cellAtEvent(e);
    if (!cell) {
      this.#hoverX = null;
      this.#hoverY = null;
      this.#hoverColor = null;
    } else {
      this.#hoverX = cell.x;
      this.#hoverY = cell.y;
      const content = this.#cellContents[cell.y][cell.x];
      this.#hoverColor = content === Grid.BACKGROUND_COLOR ? null : content;
    }

    this.editor.triggerHandler('mouseMove', this.hoveredX, this.hoveredY);
    this.draw();
  };

  #onMouseDown = (e) => {
    const cell = this.#cellAtEvent(e);
    if (!cell) return;
    if (e.button === 0) {
      this.editor.triggerHandler('mouseDown', 'left', this.#hoverX, this.#hoverY);
    } else if (e.button === 2) {
      this.editor.triggerHandler('mouseDown', 'right', this.#hoverX, this.#hoverY);
    } else {
      return;
    }
  };

  #onMouseUp = (e) => {
    this.editor.triggerHandler('mouseUp', e.target, this.#hoverX, this.#hoverY, e);
  };

  #onMouseLeave = (e) => {
    this.#hoverX = null;
    this.#hoverY = null;
    this.#hoverColor = null;

    this.editor.triggerHandler('mouseLeave');
    this.draw();
  };

  #onContextMenu = (e) => {
    e.preventDefault();
    this.editor.triggerHandler('contextMenu', e);
  };

  // =====================================================================
  // Helpers
  // =====================================================================

  #inBounds(x, y) {
    return Number.isInteger(x) && Number.isInteger(y) &&
      x >= 0 && y >= 0 && x < this.#cellsX && y < this.#cellsY;
  }

  /**
   * Convert RGBA bytes to a hex color string. Fully transparent pixels
   * become the background sentinel.
   */
  #rgbaToHex(r, g, b, a) {
    if (a === 0) return Grid.BACKGROUND_COLOR;
    const h = (v) => v.toString(16).padStart(2, '0');
    return `#${h(r)}${h(g)}${h(b)}${h(a)}`;
  }

  #rle(contents) {
    const rle = [];
    for(let y = 0; y < this.cellsY; y++) {
      let len = 0, pix;
      for (let x = 0; x < this.cellsX; x++) {
        if (contents[y][x] === pix) len++;
        else {
          if (pix) {
            const ch = ColorUtil.extractColorChannels(pix);
            rle.push(len);
            rle.push(pix !== -1 ? ColorUtil.rgbaToUint32(... ch) : 0);
          }
          pix = contents[y][x];
          len = 1;
        }
      }
    }
    return rle;
  }

  #elr(contents) {
    if (contents.length === 0) return;

    const elr = [];

    let i = 0;
    while (i < contents.length) {
      const len = contents[i];
      const pix = contents[i + 1];

      elr.fill(pix === 0 ? this.#backgroundColor : ColorUtil.Int32ToRgba(pix), i, len);
      i += 2;
    }

    this.#cellContents = Array.from({ length: this.#cellsY }, () =>
      new Array(this.#cellsX).fill(Grid.BACKGROUND_COLOR)
    );

    for (let y = 0; y < this.cellsY; y++)
      for (let x = 0; x < this.cellsX; x++)
        this.#cellContents[y][x] = elr.shift();
  }
}
