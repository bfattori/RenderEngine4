# RenderEngine4 Sprite Sheet Editor

## **The Sprite Editor**
![Sprite Editor](image-3.png)

## **Image Filters**
![Tools & Filters](image-2.png)

## **Layers**
![Layers](image-1.png)

## **Sprite Sheet Editor**
![Sprite Sheet Editor](image.png)

## Editor features
To assist with the development of games, it is useful to have some tools to improve the experience.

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