# RenderEngine4 Sprite Sheet Editor

## **The Pixel Editor**
![Sprite Editor](image-1.png)

The grid can be resized for any dimensions, allowing for the
creation of odd shaped sprites. The editor is the workarea where pixel editing
happens. Tools include painting and erasing pixels, shifting pixels, flipping/mirroring 
pixels, and both fixed and free rotation. Additionally, onion-skinning can be toggled
to show the previous and next frames ghosted over the current frame being edited.

## **Layers**
![Layers](image.png)

Sprites can be comprised of several layers. Layering gives the ability
to edit different parts of the same sprite in separate layers. Layers can be
reorganized.

## **Image Filters**
![Tools & Filters](image-2.png)

The editor includes several filters to use on the pixels in a sprite, or
within a selected area, allowing for the flexibility to modify fine details.

## **Other Features of the Sprite Editor**

- **Tool Options**: Several of the tools contain options to provide more editing features.
  The paint tool, for example, can blend or smudge the pixels in a sprite.
- **Palettes**: The editor has a palette editor that can be used to define the colors of
  a sprite, or amongst several sprites. Palettes can be animated in the RenderEngine4.
- **The Organizer**: Frames can be grouped into states, where each state has its 
  own properties (e.g., name, frames, animation speed, etc.). The organizer is shared
  between the sprite and sheet editor.
- **Workspace Autosave**: The entire workspace is autosaved to the IndexedDB in your
  browser. It is updated every few seconds (configurable) so no work is lost.

## **Sprite Sheet Editor**
![Sprite Sheet Editor](image-3.png)

### Sprite Sheet Editor features

- **Editor view**: scrollable area with zoom (buttons, slider, fit; > 100%
  allowed; min zoom fits the whole sheet in the view).
- **Selection**: click a state to select its sprite (sprite outline + distinct
  state outline); click the selected state again to deselect. `Delete` removes
  the whole selected sprite after confirmation.
- **Drag & drop**: drag sprites anywhere; they snap vertically (and
  horizontally when edges align) to neighbours; overlapping drops are rejected
  with a red indication and revert.
- **Properties**: sheet name/width/height when nothing is selected
  (resizing rebuilds the sheet bitmap; shrinking below what fits all sprites
  shows an alert and reverts). With a selection: sprite name/size/origin and
  state name/fps/animation type/easing, all editable live.
- **Controls**: Save, Load, Auto-layout (packs sprites into efficient rows
  grouped by height), label toggle, state padding, horizontal/vertical sprite
  padding, zoom, delete.
- **Labels** (sprite name centered above its states, state names per row) are drawn
  on a separate overlay canvas so they never appear in the exported bitmap.