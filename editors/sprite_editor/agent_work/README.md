# Sprite Sheet Editor

A JavaScript ESModule that provides a layout-only editor for sprite sheets.
It contains **no pixel editing tools** — sprite drawing lives elsewhere. This
module is strictly for laying out sprites and their animation states, saving and
loading the sheet as a JSON file (per `spritesheet.md`) plus its PNG bitmap.

## Files

- `SpriteSheetEditor.js` — the module. Named exports: `SpriteState`, `Sprite`;
  default export: `SpriteSheetEditor`.
- `demo.js` / `index.html` — a demo page generating sample sprites
  programmatically (coin spin, hero walk cycle, slime bounce, grass tile, star)
  and exercising the editor.

## Running the demo

ES modules require HTTP (not `file://`):

```
python -m http.server 8341
```

then open `http://127.0.0.1:8341/`.

## Usage

```js
import SpriteSheetEditor, { SpriteState } from './SpriteSheetEditor.js';

const editor = new SpriteSheetEditor('my_sheet', {
  width: 512, height: 512,
  background: '#1d2030',
  container: document.getElementById('editor') // or an element / id string
});

// add a sprite: name, frame width, frame height, rotation origin [x, y]
editor.addSprite('hero', 16, 16, [8, 8]);
const hero = editor.getSprite('hero');

// add a state: name, frames (array of ImageData), fps, type, easing
hero.addState('walk', frames, 6, SpriteState.TYPE.LOOP, SpriteState.EASING.LINEAR);

editor.addEventListener('selectionchange', () => {
  const { sprite, state } = editor.getSelection();
});

await editor.saveToFile('my_sheet');   // downloads .png + .json
await editor.loadFromFile(jsonFile, imageFile?);
```

## Editor features

- **Editor view**: scrollable area with zoom (buttons, slider, fit; > 100%
  allowed; min zoom fits the whole sheet in the view).
- **Selection**: click a state to select its sprite (sprite outline + distinct
  state outline); click the selected state again to deselect. `Delete` removes
  the whole selected sprite after confirmation.
- **Drag & drop**: drag sprites anywhere; they snap vertically (and
  horizontally when edges align) to neighbours; overlapping drops are rejected
  with a red indication and revert.
- **Properties box**: sheet name/width/height when nothing is selected
  (resizing rebuilds the sheet bitmap; shrinking below what fits all sprites
  shows an alert and reverts). With a selection: sprite name/size/origin and
  state name/fps/animation type/easing, all editable live.
- **Controls**: Save, Load, Auto-layout (packs sprites into efficient rows
  grouped by height), label toggle, state padding, horizontal/vertical sprite
  padding, zoom, delete.
- Labels (sprite name centered above its states, state names per row) are drawn
  on a separate overlay canvas so they never appear in the exported bitmap.

## Changes suggested vs. the provided skeleton

- Constructor signature: `SpriteSheetEditor(name, options)` where options is
  `{ width, height, background, container }` (the skeleton's second argument
  was only a background color; a container option avoids hard-coding a
  `#sheet-container` id).
- `Sprite.addState` argument order matched to the documented
  `(name, frames, fps, type, easing)`; the skeleton passed offset/frames in the
  wrong positions.
- `Sprite.getImageSize` used `Math.min` (would always yield 0); fixed to
  `Math.max`.
- `SpriteState.recalc` drew frames at `frame.width, frame.height` offsets and
  never captured frames properly; now frames are laid out left-to-right and the
  strip is captured as one `ImageData`.
- Bitmap compositing uses `drawImage` of per-sprite `OffscreenCanvas` images
  instead of raw `putImageData` (which would erase previously drawn sprites).
- `saveToFile` had a duplicate `fileName` parameter and stringified the sheet
  incorrectly; now writes real PNG data URL + `JSON.stringify` blob.
- `SpriteSheetEditor` had a stray `#padding`/`this.#cavas` typo and a dangling
  brace; fixed.
- Added public `addEventListener`/`removeEventListener`/`root` on the editor so
  consumers can subscribe to `change` / `selectionchange` events directly.