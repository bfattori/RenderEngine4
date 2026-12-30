/**
 * TileDrawing
 * -----------
 * All canvas drawing for the Tile Map Editor lives here. The editor itself
 * never touches pixels -- it delegates rendering to this class.
 *
 * Responsibilities:
 *  - Rendering the grid (orthogonal for platformer/overhead, diamond lattice
 *    for isometric).
 *  - Rendering placed tiles pulled from tile sheet bitmaps.
 *  - Rendering selection outlines (thick blue) and drag-rectangle shading.
 *  - Rendering drag-and-drop hover shading (green = placeable, red = occupied).
 *  - Coordinate conversion between screen pixels and grid cells.
 */
export default class TileDrawing {
  static MAP_TYPES = ['platformer', 'overhead', 'isometric'];

  #dragCanvas;
  #bgCanvas;
  #bgCtx;
  #canvas;
  #ctx;

  #type = 'platformer';
  #tileSize = [32, 32];       // default (grid cell) size [w, h]
  #world = [25, 18];          // world size in cells [cols, rows]
  #zoom = 1;

  #selection = [];            // committed selection regions: {x, y, w, h}
  #dragRegion = null;         // in-progress drag rectangle {x, y, w, h}
  #hover = null;              // {cells: [[x,y], ...], valid: bool}
  #isCreateRun = false;
  #editor = null;

  #bgTile = null;
  #tileResolver = null;       // (tileName) => {img, sx, sy, w, h} | null

  #backgroundColor = '#14161d';
  #gridColor = '#2c3140';
  #gridColorMajor = '#3d4457';
  #selectionFill = 'rgba(64, 144, 255, 0.20)';
  #selectionDragFill = 'rgba(64, 144, 255, 0.30)';
  #selectionStroke = '#2f7bff';
  #hoverValidColor = 'rgba(64, 220, 96, 0.35)';
  #hoverInvalidColor = 'rgba(235, 64, 64, 0.40)';
  #hoverMouseOverColor = 'rgba(139, 188, 255, 0.3)';


  constructor(mapEditor, canvas) {
    this.#editor = mapEditor;
    this.#canvas = canvas;
    this.#bgCanvas = new OffscreenCanvas(canvas.width, canvas.height);
    this.#dragCanvas = document.createElement('canvas');

    this.#ctx = canvas.getContext('2d');
    this.#bgCtx = this.#bgCanvas.getContext('2d', { willReadFrequently: true });
  }

  // ---------------------------------------------------------------- config

  configure({ type, tileSize, world } = {}) {
    if (type !== undefined) this.#type = type;
    if (tileSize !== undefined) this.#tileSize = tileSize;
    if (world !== undefined) this.#world = world;
  }

  set zoom(z) {
    this.#zoom = Math.max(0.1, Math.min(4, z));
  }

  get zoom() {
    return this.#zoom;
  }

  setTileResolver(fn) {
    this.#tileResolver = fn;
  }

  get type() {
    return this.#type;
  }

  setBackgroundTile(world, tile) {
    if (this.#type !== 'isometric') {
      this.#bgTile = tile;
      this.#updateOrthoBackground(world, this.#bgTile);
      this.draw(world);
    }
  }

  // ------------------------------------------------------- transient state

  /** Committed selection regions ({x,y,w,h} in cells). */
  setSelectionRegions(regions) {
    this.#selection = regions;
  }

  /** In-progress drag rectangle (cells), or null. */
  setDragRegion(fillWithTiles, region) {
    this.#isCreateRun = fillWithTiles;
    this.#dragRegion = region;
  }

  /**
   * Hover shading while dragging a tile over the grid.
   * @param {Array<[number,number]>} cells cell coords
   * @param {boolean} valid whether the tile may be placed there
   * @param {boolean} mouseOver whether mouse is over the selection
   */
  setHover(cells, valid, mouseOver = false) {
    this.#hover = cells && cells.length ? { cells, valid, mouseOver } : null;
  }

  get hover() {
    return this.#hover;
  }

  genDragImage(world, worldWidth, worldHeight, dragCells, dragImage) {
    // determine boundary
    let tl = [Number.MAX_VALUE,Number.MAX_VALUE], br = [-100,-100];
    dragCells.forEach(c => {
      if (c[0] < tl[0]) tl[0] = c[0];
      if (c[0] > br[0]) br[0] = c[0];

      if (c[1] < tl[1]) tl[1] = c[1];
      if (c[1] > br[1]) br[1] = c[1];
    });

    // create a canvas matching the current one
    const [width, height] = this.pixelSize();
    const o = this.#dragCanvas;
    o.width = width;
    o.height = height;
    const ctx = o.getContext('2d', {alpha:true, willReadFrequently: true});

    // only render the tiles being copied
    let ourWorld = Array.from({ length: worldHeight }, () => new Array(worldWidth).fill(null));
    dragCells.forEach(c => {
      ourWorld[c[1]][c[0]] = world[c[1]][c[0]];
    });
    this.#drawOrthoTiles(ctx, ourWorld);

    // get the screen coordinates of the cells
    const [tw, th] = this.#tileSize;
    const sTL = this.cellToScreen(tl[0], tl[1]);
    const sBR = this.cellToScreen(br[0] + tw, br[1] + th);

    // extract the image from the canvas
    const x = sTL[0], y = sTL[1], w = sBR[0] - sTL[0], h = sBR[1] - sTL[1];
    const imgData = ctx.getImageData(x,y,w,h);

    // resize the canvas to just hold the image
    o.width = w; o.height = h;
    ctx.clearRect(0,0,w,h);
    ctx.putImageData(imgData, 0, 0);
    o.toBlob((data) => {
      dragImage(URL.createObjectURL(data));
    });
  }

  clearTransient() {
    this.#dragRegion = null;
    this.#hover = null;
  }

  // ------------------------------------------------------ coordinates

  /** Total canvas pixel size for the current world/zoom. */
  pixelSize() {
    const [tw, th] = this.#tileSize;
    const [cols, rows] = this.#world;
    if (this.#type === 'isometric') {
      const tw2 = (tw / 2) * this.#zoom;
      const th2 = (th / 2) * this.#zoom;
      return [(cols + rows) * tw2, (cols + rows) * th2];
    }
    return [cols * tw * this.#zoom, rows * th * this.#zoom];
  }

  /**
   * Screen position (canvas pixels) of a cell's top-left / top corner.
   * Orthogonal: top-left corner of the cell rect.
   * Isometric: top corner of the cell diamond.
   */
  cellToScreen(cellX, cellY) {
    const [tw, th] = this.#tileSize;
    if (this.#type === 'isometric') {
      const tw2 = (tw / 2) * this.#zoom;
      const th2 = (th / 2) * this.#zoom;
      const cols = this.#world[0];
      // Offset so the whole lattice fits in a positive canvas.
      return [(cellX - cellY + cols) * tw2, (cellX + cellY) * th2];
    }
    return [cellX * tw * this.#zoom, cellY * th * this.#zoom];
  }

  /** Convert canvas-pixel coordinates to fractional cell coordinates. */
  screenToCell(px, py) {
    const [tw, th] = this.#tileSize;
    if (this.#type === 'isometric') {
      const tw2 = (tw / 2) * this.#zoom;
      const th2 = (th / 2) * this.#zoom;
      const cols = this.#world[0];
      const a = px / tw2 - cols; // = cellX - cellY
      const b = py / th2;        // = cellX + cellY
      return [(a + b) / 2, (b - a) / 2];
    }
    return [px / (tw * this.#zoom), py / (th * this.#zoom)];
  }

  // --------------------------------------------------------- rendering

  draw(world) {
    const ctx = this.#ctx;
    const [cw, ch] = this.pixelSize();
    if (this.#canvas.width !== Math.ceil(cw) || this.#canvas.height !== Math.ceil(ch)) {
      this.#canvas.width = Math.ceil(cw);
      this.#canvas.height = Math.ceil(ch);
      this.#bgCanvas.width = Math.ceil(cw);
      this.#bgCanvas.height = Math.ceil(ch);
      this.#updateOrthoBackground(world, this.#bgTile);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    ctx.imageSmoothingEnabled = false;
    this.#bgCtx.imageSmoothingEnabled = false;

    if (this.#type === 'isometric') {
      this.#drawIsoGrid(ctx);
      this.#drawIsoTiles(ctx, world);
      this.#drawIsoSelection(ctx);
    } else {
      this.#drawOrthoBg(ctx, this.#bgCtx);
      this.#drawOrthoGrid(ctx);
      this.#drawOrthoTiles(ctx, world);
      this.#drawOrthoSelection(ctx);
    }
  }

  // ----- orthogonal (platformer / overhead) -----

  #drawOrthoBg(ctx, bgCtx) {
    ctx.putImageData(bgCtx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height), 0, 0);
  }

  #drawOrthoGrid(ctx) {
    const [tw, th] = this.#tileSize;
    const [cols, rows] = this.#world;
    ctx.lineWidth = 1;
    for (let x = 0; x <= cols; x++) {
      ctx.strokeStyle = x % 5 === 0 ? this.#gridColorMajor : this.#gridColor;
      const px = Math.round(x * tw * this.#zoom) + 0.5;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, rows * th * this.#zoom);
      ctx.stroke();
    }
    for (let y = 0; y <= rows; y++) {
      ctx.strokeStyle = y % 5 === 0 ? this.#gridColorMajor : this.#gridColor;
      const py = Math.round(y * th * this.#zoom) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(cols * tw * this.#zoom, py);
      ctx.stroke();
    }
  }

  async #updateOrthoBackground(world, bgTile) {
    if (bgTile) {
      const rows = world.length;
      for (let y = 0; y < rows; y++) {
        const row = world[y];
        for (let x = 0; x < row.length; x++)
          this.#drawTileAtCell(this.#bgCtx, bgTile, x, y, /* anchorTopLeft */ true);
      }
    } else
      this.#bgCtx.clearRect(0,0,this.#bgCtx.canvas.width,this.#bgCtx.canvas.height);

  }

  #drawOrthoTiles(ctx, world) {
    if (!world) return;
    const [tw, th] = this.#tileSize;
    const rows = world.length;
    for (let y = 0; y < rows; y++) {
      const row = world[y];
      for (let x = 0; x < row.length; x++) {
        const tile = row[x];
        if (!tile) continue;
        this.#drawTileAtCell(ctx, tile, x, y, /*anchorTopLeft*/ true);
      }
    }
  }

  // ----- isometric -----

  #isoCorner(ctx, i, j) {
    // Corner lattice point C(i, j)
    const [tw, th] = this.#tileSize;
    const tw2 = (tw / 2) * this.#zoom;
    const th2 = (th / 2) * this.#zoom;
    const cols = this.#world[0];
    return [(i - j + cols) * tw2, (i + j) * th2];
  }

  #drawIsoGrid(ctx) {
    const [cols, rows] = this.#world;
    ctx.lineWidth = 1;
    for (let i = 0; i <= cols; i++) {
      ctx.strokeStyle = i % 5 === 0 ? this.#gridColorMajor : this.#gridColor;
      const [x1, y1] = this.#isoCorner(i, 0);
      const [x2, y2] = this.#isoCorner(i, rows);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    for (let j = 0; j <= rows; j++) {
      ctx.strokeStyle = j % 5 === 0 ? this.#gridColorMajor : this.#gridColor;
      const [x1, y1] = this.#isoCorner(0, j);
      const [x2, y2] = this.#isoCorner(cols, j);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  #drawIsoTiles(ctx, world) {
    if (!world) return;
    // Painter's order: back to front (ascending x + y).
    for (let s = 0; s <= world[0] + world.length - 2; s++) {
      for (let x = Math.max(0, s - world.length + 1); x <= Math.min(world[0] - 1, s); x++) {
        const y = s - x;
        const tile = world[y] && world[y][x];
        if (!tile) continue;
        this.#drawTileAtCell(ctx, tile, x, y, false);
      }
    }
  }

  #drawIsoSelection(ctx) {
    ctx.lineWidth = Math.max(2, 3 * this.#zoom);
    ctx.strokeStyle = this.#selectionStroke;
    ctx.fillStyle = this.#selectionFill;
    for (const region of this.#selection) {
      for (let y = region.y; y < region.y + region.h; y++) {
        for (let x = region.x; x < region.x + region.w; x++) {
          this.#strokeDiamond(ctx, x, y);
        }
      }
    }
    if (this.#dragRegion) {
      this.#fillDiamonds(ctx, this.#dragRegion, this.#selectionDragFill);
    }
    if (this.#hover) {
      const color = this.#hover.valid ? this.#hoverValidColor : this.#hoverInvalidColor;
      for (const [x, y] of this.#hover.cells) {
        this.#fillDiamond(ctx, x, y, color);
      }
    }
  }

  #strokeDiamond(ctx, x, y) {
    const [x1, y1] = this.#isoCorner(x, y);
    const [x2, y2] = this.#isoCorner(x + 1, y);
    const [x3, y3] = this.#isoCorner(x + 1, y + 1);
    const [x4, y4] = this.#isoCorner(x, y + 1);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  #fillDiamond(ctx, x, y, color) {
    ctx.fillStyle = color;
    const [x1, y1] = this.#isoCorner(x, y);
    const [x2, y2] = this.#isoCorner(x + 1, y);
    const [x3, y3] = this.#isoCorner(x + 1, y + 1);
    const [x4, y4] = this.#isoCorner(x, y + 1);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = this.#selectionFill;
  }

  #fillDiamonds(ctx, region, color) {
    for (let y = region.y; y < region.y + region.h; y++) {
      for (let x = region.x; x < region.x + region.w; x++) {
        this.#fillDiamond(ctx, x, y, color);
      }
    }
  }

  // ----- shared -----

  /**
   * Draw a tile from its sheet bitmap into the given cell.
   * @param anchorTopLeft orthogonal maps anchor at the cell's top-left;
   *        isometric maps anchor at the cell diamond's bounding box.
   */
  #drawTileAtCell(ctx, tile, cellX, cellY, anchorTopLeft) {
    const [tw, th] = this.#tileSize;
    const resolved = this.#tileResolver ? this.#tileResolver(tile.id) : null;
    const dstX = cellX * tw * this.#zoom;
    const dstY = cellY * th * this.#zoom;
    const dstW = tile.cellW * tw * this.#zoom;
    const dstH = tile.cellH * th * this.#zoom;

    if (resolved && resolved.img) {
      if (this.#type === 'isometric') {
        // Fit the source art into the cell's diamond bounding box.
        const [topX, topY] = this.#isoCorner(cellX, cellY);
        const leftX = this.#isoCorner(cellX, cellY + 1)[0];
        ctx.drawImage(
          resolved.img,
          resolved.sx, resolved.sy, resolved.w, resolved.h,
          leftX, topY, dstW, dstH
        );
      } else {
        ctx.drawImage(
          resolved.img,
          resolved.sx, resolved.sy, resolved.w, resolved.h,
          dstX, dstY, dstW, dstH
        );
      }
    } else {
      // Missing art: draw a placeholder so placement is still visible.
      ctx.fillStyle = 'rgba(255, 0, 255, 0.35)';
      ctx.fillRect(dstX, dstY, dstW, dstH);
      ctx.strokeStyle = '#ff00ff';
      ctx.lineWidth = 1;
      ctx.strokeRect(dstX + 0.5, dstY + 0.5, dstW - 1, dstH - 1);
    }
  }

  #drawOrthoSelection(ctx) {
    // Fill + outline committed selection regions.
    for (const region of this.#selection) {
      const [x, y] = this.cellToScreen(region.x, region.y);
      const w = region.w * this.#tileSize[0] * this.#zoom;
      const h = region.h * this.#tileSize[1] * this.#zoom;
      ctx.fillStyle = this.#selectionFill;
      ctx.fillRect(x, y, w, h);
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = this.#selectionStroke;
    for (const region of this.#selection) {
      const [x, y] = this.cellToScreen(region.x, region.y);
      const w = region.w * this.#tileSize[0] * this.#zoom;
      const h = region.h * this.#tileSize[1] * this.#zoom;
      ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    }
    if (this.#dragRegion) {
      const r = this.#dragRegion;
      const [x, y] = this.cellToScreen(r.x, r.y);
      const w = r.w * this.#tileSize[0] * this.#zoom;
      const h = r.h * this.#tileSize[1] * this.#zoom;
      ctx.fillStyle = this.#selectionDragFill;
      ctx.fillRect(x, y, w, h);
      ctx.lineWidth = 1;
      ctx.strokeStyle = this.#selectionStroke;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
    if (this.#hover) {
      const color = this.#hover.mouseOver ? this.#hoverMouseOverColor : (this.#hover.valid ? this.#hoverValidColor : this.#hoverInvalidColor);
      ctx.fillStyle = color;
      for (const [x, y] of this.#hover.cells) {
        const [px, py] = this.cellToScreen(x, y);
        ctx.fillRect(px, py, this.#tileSize[0] * this.#zoom, this.#tileSize[1] * this.#zoom);
      }
    }
  }
}