# Tile Map Editor

![Tile Map Editor](image.png)

A sprite-based tile map **layout** editor (ES modules, no build step, no dependencies).
It lays out tiles from tile sheets onto a grid and manages triggers, actions,
states and scripts. It deliberately contains **no pixel-editing tools** — tile
artwork is owned by TileSheet files, and all canvas rendering is delegated to a
separate drawing class.

## Run

Browsers block `fetch()` on `file://` pages, so serve the folder over HTTP:

```
python -m http.server 8080
```

Then open <http://localhost:8080/>.

## Files

| File | Responsibility |
| --- | --- |
| `src/tilemap_editor.js` | `TileMapEditor` — world grid model, selection, zoom, drag & drop validation, triggers/actions/states/scripts, JSON load/save |
| `src/tile_drawing.js` | `TileDrawing` — *all* canvas drawing: grid, tiles, selection outlines, drag shading, isometric projection & coordinate conversion |
| `src/tile_sheet_browser.js` | `TileSheetBrowser` — tile library panel (grouped by sheet), drag source, tile info readout, hide/show vertical tab |
| `src/dialog.js` | `Dialog` / `DialogManager` — OS-like windows: title bar, minimize/close, drag, edge docking, edge/corner resize, minimized dock row |
| `demo.js`, `index.html`, `demo.css` | Demo page wiring everything together |
| `samples/*.json` | Sample tile sheets and tile maps (platformer + isometric) |
| `images/tiles/*.png` | Sample tile sheet bitmaps |

## Using it

```js
import TileMapEditor from './src/tilemap_editor.js';
import TileSheetBrowser from './src/tile_sheet_browser.js';

const editor = new TileMapEditor({
  name: 'MyMap',
  type: 'platformer',        // 'platformer' | 'overhead' | 'isometric'
  tileSize: [32, 32],        // default tile size = one grid cell
  world: [500, 18],          // world can be much bigger than the viewport
  viewport: [25, 18],        // always-visible cells
  container: document.getElementById('editorContainer'),
});

await editor.addTileSheet(tileSheetJson);   // register a tile sheet + bitmap
editor.load(tileMapJson);                   // or editor.loadFromFile(url)
editor.save('my_map.tilemap.json');         // download the map JSON
```

### Interactions

- **Click** a cell → thick blue outline (selected cell).
- **Click + drag** → rubber-band rectangle; on release the bounding region is outlined.
- **Shift-click** adds cells; a cell outside every existing region gets its own outline.
- **Delete/Backspace** removes selected tiles (with confirmation for multiple cells).
- **Ctrl/Cmd + wheel** zooms; toolbar has −/+/1:1/Fit-world.
- **Drag a tile** from the browser into the grid: cells shade green (placeable) or
  red (occupied). Tiles whose pixel size is not a whole multiple of the default
  tile size are rejected with an explanation in the status bar.
- Tile sheets load via **Load TileSheet…** (JSON files) in the browser; the ✕
  button hides the browser and a vertical **TileSheet Browser** tab appears on
  the right edge to bring it back.

## Save format

`toJSON()` produces a document shaped like the platformer format:

```json
{
  "tileMap": true,
  "version": 1,
  "definition": {
    "name": "...", "type": "platformer",
    "sizes": { "world": [w, h], "viewport": [x, y] },
    "config": { "tileSize": [32, 32], "tileSheets": ["..."] },
    "triggers": [], "actions": [], "states": [], "scripts": [],
    "map": { "tileSize": [32, 32], "tiles": { "steel": [[0, 17], ...] } }
  }
}
```

The grid layout is stored compactly as `{tileName: [[cellX, cellY], ...]}`
(anchor cells only; multi-cell tiles are expanded on load).

## Suggested changes / notes

- The starting shape had two `viewportHeight` setters and was missing the
  `#viewport` field; both are fixed here. `worldWidth`/`worldHeight` setters
  now resize the world while preserving existing cells.
- The spec mentions a default viewport of 15×28 in one place and the starting
  shape uses 25×18 (`DEFAULT_CELLS_X/Y`); the class constants were kept and
  viewport size is fully configurable per instance.
- The isometric sample uses 64×32 tiles (classic 2:1 diamond). Isometric maps
  allow fractional positions in the source format; the editor stores integer
  cells but `load()` rounds fractional coordinates, so imported fractional
  layouts still work.
- `overhead` and `platformer` share the orthogonal renderer; when gameplay
  distinctions matter (e.g. gravity/autotiling runs like the platformer
  format's `runs`), that belongs in higher layers, not the layout editor.
- Dialogs are intentionally empty shells; populate them via
  `dialogs.open(id, title)` → `dialog.setContent(node)`.