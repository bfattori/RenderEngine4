# RenderEngine4 Sprite Editor
The sprite editor is a tool like many other sprite editing tools out there. It has
per-pixel editing, frame management, a sprite sheet editor, and several 
built-in tools for pixel manipulation. The editor workspace is auto-saved to 
IndexedDB in the browser to preserve your work, and can be exported &
imported from files.

## Features
- Pixel-scale editing: paint, erase, fill, pixel shift, mirror, and rotate
- Tool options for variable functionality: smudge, blend, mirror paint, and more
- Image and Colorspace Filters: blur, sharpen, posterize, brightness, color temperature, exposure, and more
- Flexible cell sizing with standard defaults
- Workspace organizer: reorder and group frames into animation states
- Edit frames with layers: reorder, flatten, hide, and change transparency
- Color palettes with swatch management and color generation
- Undo/redo history _per sprite_
- Onion-skinning for frame-by-frame animation
- A sprite sheet editor that can be used with RenderEngine4 `SpriteSheet` assets
- Auto-layout and sprite snapping in the sheet editor
- Configurable auto-save for workspace peace of mind
- Export and import entire workspaces for backing up or to share with others

### A note about AI 
The sprite editor is a combination of human generated and local-model AI written software. I wanted 
to design it to be a tool that anyone could use, but primarily a tool that I enjoy using myself 
with features and functionality I've planned for the engine it is paired with.

I designed skeleton classes that I fed to the AI as guidance for project direction and AI wrote
the foundations for the pixel grid and sheet editor. I wrote a large amount of the "glue" to make 
it all function as one app. I also used AI where maths that I learned in college were either quite 
rusty or not even present. I think AI is a useful tool, but I also enjoy programming too much to let it _do everything._

## **Table of Contents**
- [Features](#features)
- [The Pixel Editor](#the-pixel-editor)
- [Layers](#layers)
- [Image & Colorspace Filters](#image-filters)
- [Color Palettes](#color-palettes)
- [Workspace Organizer](#workspace-organizer)
- [Sprite Sheet Editor](#sprite-sheet-editor)
- [Plug-in Architecture](#plug-in-architecture)


## **The Pixel Editor**
![Sprite Editor](image-9.png)

The grid can be resized for any dimensions, allowing for the
creation of odd shaped sprites. The editor is the workarea where pixel editing
happens. Tools include painting and erasing pixels, shifting pixels, flipping/mirroring 
pixels, and both fixed and free rotation. Additionally, onion-skinning can be toggled
to show the previous and next frames ghosted over the current frame being edited.

### Tool Effects & Options
Several tools have their own effects and options to increase the overall range of visuals you can produce.

![Tool Options](image-6.png)

### Onion Skinning
To visualize and help with transitioning between movements, turn on onion skinning. The previous frame is shown
_under the current frame_ in transparent red, while the following frame is shown _over the current frame_ 
in transparent blue. You can toggle either frame to give you better visibility when overlap makes it
hard to see.

![Onion Skinning](image-11.png)

### Color Dropper Tool
The color dropper can precisely select the color at a pixel, or it can blend across several pixels to generate an average. 
Configuring the amount of blending is adjustable, allowing for more control over the final result. Use in coordination with
the color palette tools to create colors matching your design aesthetic.

![Color Dropper](image-4.png)

### Layers
Sprites can be comprised of several layers within the editor. Layering gives the ability
to edit different parts of the same sprite without impacting the other layers. You can
effectively paint _in front of_ or _behind_ pixels non-destructively.

There is no restriction on the number of layers in a frame. Layers can be copied, reorganized, 
made transparent, hidden entirely, or deleted from a frame.

![Layers](image-1.png)

It's also possible to drag a layer from one frame to another, moving it to the target frame.

![Layers 2](image.png)

### Image & Colorspace Filters
The editor includes several filters to use on the pixels in a sprite, or
within a selected area, allowing for the flexibility to modify fine details.

![Tools & Filters](image-2.png)


### Color Palettes
Color palettes are configurable. Generating complimentary colors and gradients is a breeze.

![Color Palettes](image-7.png)

## **Workspace Organizer**
The workspace organizer is where frames and states live. After creating several frames
of an animation for a particular sprite, you can group frames into animation states.

![Workspace Organizer](image-8.png)

## **Sprite Sheet Editor**
![Sprite Sheet Editor](image-5.png)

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

## **Plug-in Architecture**
The majority of the functionality in the editor is written with a pluggable architecture. Every
button you interact with, and much of the UI, is driven by these "plug ins." Without them, the
sprite editor would be little more than a grid. Because of this, adding new tools or modifying the
existing tools is straightforward.

### Interface Buttons
Buttons in the interface extend from `DefaultToolbarButton` which provides the foundation for the
pluggable interface. Each of the buttons in the editing toolbar and the workspace organizer toolbar
are plug-ins. 

#### **Paint Tool**
Below is the code for the paint tool, broken into the various parts so you can understand what they
do. The top section is pretty obvious, and the constructor mostly just gives the plug-in a name
and a description that will be displayed when hovered.

`get icon()` returns the name of the icon image which exists in `/sprite_editor/img/icons`. The last
thing here is `get options()` where the plug-in lets the system know how it is configured, including any hot-key,
whether the button latches or is momentary, and events that should always be handled even when the button
is not enabled.

```javascript
class DefaultPaint extends DefaultToolbarButton {
  #painting = null;
  #brushSize = 1;
  
  constructor() {
    super('PaintBrush', 'Paint with foreground color');
  }
  
  /**
   * Returns the name of the icon for the button
   * @return {String}
   */
  get icon() {
    return super.icon + 'paintbrush.png';
  }

  /**
   * Returns an object with options to configure the behavior of SpriteEditor
   * and Grid.
   * @returns {Object}
   */
  get options() {
    return {
      hotkey: 'P'
    };
  }
```
The paint tool has several options, but the primary one is the brush size. `get toolOptions()`
is called by the plug-in system when the tool options are displayed. For the paint tool, 
there are four sizes available, so we build a UI to allow the user to choose. `loadSettings(settings)` is
called when the program loads the settings from a previous session.

```javascript
  /**
   * Generates a dynamic display to gather inputs or
   * set options for the currently selected tool.
   * @returns {HTMLElement} The container element
   */
  get toolOptions() {
    const toolOpts = super.toolOptions;
    
    // brush size
    const dirEl = document.createElement('div');
    dirEl.classList.add('section-title','sub');
    dirEl.textContent = 'Brush Size';
    toolOpts.appendChild(dirEl);

    // add paintbrush types and sizes
    ['1','2','3','4'].forEach(n => {
      const d = document.createElement('img');
      d.classList.add('paint-size',`size-${n}`);
      if (n === '1')
        d.classList.add('selected');
      d.src = `/sprite_editor/img/tools/p_${n}.png`;
      d.width = 32;
      d.height = 32;
      d.title = `${n} x ${n}`;

      d.addEventListener('click', () => {
        this.setBrushSize(n);
      });

      toolOpts.appendChild(d);
    });

    return toolOpts;
  }

  /**
   * Called when the plug-in is loaded to configure the
   * tool for first use.
   * @param {Object} settings - The workspace settings
   */
  loadSettings(settings) {
    this.setBrushSize(settings.brushSize, true);
  }
```
When the plugin is first added to the editor, the `activate(editor, bar)` method will be called. `editor` is a reference to the Sprite Editor instance. `bar` is the toolbar container in the DOM. `enabled()` is called when the button is pressed. `momentary: true` buttons will need to call `this.disabled()` as the last thing in your
`enabled()` method to prevent corrupting the UI.

```javascript
  /**
   * Activate the toolbar button and add it to the toolbar
   * @param {SpriteEditor} editor - The sprite editor that owns the toolbar
   * @param {HTMLElement} bar - The DOM container
   */
  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events from the grid
    editor.addHandler(this, 'mouseDown', (button, x, y) => this.start(button, x, y));
    editor.addHandler(this, 'mouseUp', () => this.stop());
    editor.addHandler(this, 'mouseMove', (x, y) => this.paint(x, y));
    editor.addHandler(this, 'mouseLeave', () => this.stop());
  }

  /**
   * Called when the plugin is enabled (selected in the toolbar). For momentary keys, it is
   * sometimes necessary to prevent default event handling in the browser. Return `true` from
   * the method to prevent default browser event handlers.
   * @returns {boolean} `true` if a default event handler tied to the hotkey should be prevented
   */
  enabled() {
    super.enabled();
    this.spriteEditor.grid.cursorVisible = true;
    if (this.spriteEditor.settings.brushSize)
      this.setBrushSize(this.spriteEditor.settings.brushSize);
  }
```
Everything else is just in support of the painting function and is where the actual
functionality that reads and writes the contents of the grid, modifies the workspace organizer,
and updates the workspace is performed below.

```javascript
  //--------------------------------

  /**
   * Set the brush size to one of the 4 sizes
   * @param {number} size - The size of the brush
   * @param {boolean} init - If true, the brush size is set as the default setting
   */
  setBrushSize(size, init = false) {
    this.#brushSize = size;
    this.spriteEditor.grid.brushSize = size;
    if (!init)
      this.spriteEditor.saveSetting('brushSize', this.#brushSize);
    const toolOpts = document.getElementById('toolOptsContainer');
    let sel = toolOpts.querySelectorAll('img.selected');
    if (sel.length > 0) 
      sel.forEach(e => e.classList.remove('selected'));
    sel = toolOpts.querySelector(`img.paint-size.size-${size}`);
    if (sel) 
      sel.classList.add('selected');
  }

  /**
   * Start painting
   * @param {String} button - The name of the button (left or right)
   * @param {number} x - The x cell coordinate being painted
   * @param {number} y - The y cell coordinate being painted
   */
  start(button, x, y) {
    if (button === 'left') {
      this.#painting = 'fill';
      this.spriteEditor.grid.action = Grid.ACTIONS.painting;
    } else {
      this.#painting = null;
      this.spriteEditor.grid.action = Grid.ACTIONS.none;
    }
    this.#applyPaint(x, y);
  }

  /**
   * Painting has stopped
   */
  stop() {
    this.#painting = null;  
    this.spriteEditor.grid.action = Grid.ACTIONS.none;
  }

  /**
   * Apply foreground color at the cell given
   * @param {number} x - The X coordinate
   * @param {number} y - The Y coordinate
   */
  paint(x, y) {
    // Continue painting while a button is held down.
    if (this.#painting !== null)
      this.#applyPaint(x, y);
  }

  /**
   * Apply the current paint mode to the hovered cell.
   * @private
   */
  #applyPaint(x, y) {
    if (this.spriteEditor.grid.hoveredX === null || this.#painting === null) return;
    for (let xp = 0; xp < this.#brushSize; xp++)
      for (let yp = 0; yp < this.#brushSize; yp++)
        if (this.inSelection(x + xp, y + yp))
          this.spriteEditor.grid.paintCell(x + xp, y + yp, true);

    this.spriteEditor.grid.refreshGrid();
  }
}
```
