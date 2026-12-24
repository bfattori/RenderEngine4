# A Sprite Sheet Editor
Create a JavaScript class called `SpriteSheetEditor` using ESModules that implements a Sprite Sheet Editor. Sprite drawing is done in a separate class so the sheet editor _should not_ contain any pixel editing tools as it is _only_ for laying out sprites and their states. The sprite sheet editor should provide methods to load and save a sprite sheet JSON file with its underlying bitmap image.

## What is a Sprite
A sprite is a collection of states, or a single state, that describe either a single frame or a series of frames making up an animation.

## Adding Sprites and States to the Sprite Sheet Editor
Sprites are added to the editor via the `addSprite(name, width, height, origin)` method. This will create a `Sprite` object internally to contain the sprite's states. States are then added to the `Sprite` via the `addState(name, frames, fps, type, easing)` method. There are also methods to remove and get sprites from the editor, and states from the sprites. Those are apparent in the skeleton classes provided.

## Layout
The editor is comprised of three parts:
1. **Editor view** - A scrollable area (512 x 512) containing the canvas that displays the bitmap image of the sprite sheet. The canvas can be zoomed out to see the entire canvas inside the scrollable area, or it can be zoomed in to see the details within the sheet bitmap.
1. **Properties box** - A box where inputs are displayed relative to what is currently selected. If nothing is selected, the properties show the values for the sprite sheet itself.
1. **Controls** - A box where other controls can be placed, such as the save and load buttons and a toggle to include sprite and state labels in the bitmap.

The editor takes up the most space on the left side, with the properties and controls boxes to the right of the editor with the properties above the controls.

### Editor Layout
Sprites are drawn with each state occupying a separate row. The name of the sprite is drawn, centered, over the states that comprise that sprite. Optionally, the state names can be toggled on via a control, and rendered as an overlay in the top left of the state's row. These labels are not part of the sprite itself and should not be included in the final bitmap. Visually, states within sprites can be separated vertically by a padding amount configurable by the user. All states, of all sprites, use the same vertical padding. The padding is to make it easier to see the various states.

Some sprites will be just a single, non-animated image that might make sense to group together, away from the animated sprites. Additionally sprites within the same sheet may have different vertical and horizontal dimensions so it might be more efficient to position sprites with similar dimensions near each other in the sheet.

## User Input
Sprites can be rearranged via drag-and-drop (as a whole with all of their states) anywhere in the sheet. Hoever, two sprites _cannot_ overlap, so trying to place one over the other should result in some visual indication that it's not allowed. Sprites should ideally "snap" to each other vertically (horizontally too, if possible) to create the most efficient layout. Possibly even an auto-layout option to rearrange the sprites to fit better automatically would be fantasic.

When the mouse cursor clicks on a sprite state, the sprite containing that state should have an outline displayed around it. The state should also have a distinctly separate outline from the sprite that is outlined. The property box should be updated to show the sprite name, its dimensions and origin point. Below that, the state name, its frame rate, a dropdown for animation type, and a dropdown for the easing type. All of these should be editable and be populated with the values from the sprite and state. There should be a method to query which sprite & state are currently selected. Left-clicking a selected state unselects the sprite and state, returning the property box back to showing the sheet properties.

Sprites can be deleted from the sheet by selecting them and pressing the "delete" key. Deletion removes the _entire sprite_ not individual states within a sprite. A prompt should make sure the user wants to actually delete the sprite and its states before completing the action. 

A properties box to the right of the sheet is where values are edited. When no sprite state is selected, the properties box should show the name and dimensions of the sprite sheet itself. Adjusting the width or height would dynamically resize the canvas. When resized, the sheet editor will need to build a new image for it from the existing sprites. If the size requested is _smaller_ in either dimension and cannot contain all of the sprites within the sheet, an alert should be displayed and the dimensions reset back to what they previously were.

There should be buttons to save and load a sprite sheet. There should be controls to allow zooming into or out of the sprite sheet image. Zooming should allow a greater than 100% scale but should allow scrolling to see the entire image. The maximum zoom out should allow the entire sheet to be displayed in the editor. There should be a toggle control to display the sprite name and state labels. There should be an input to set the global vertical padding between sprite's states. There should be an input to allow for horizontal and vertical padding between sprites.

## Restrictions
Only use this prompt and the file documenting the spritesheet format for your work. Do not use any other files anywhere on the machine.


## Starting Class Shapes
Below are some starting shapes for the `SpriteState`, `Sprite`, and `SpriteSheetEditor` classes. Use `#private` properties with getter/setter methods to access them. Fill in the missing pieces to make it functional. Add methods where necessary. Feel free to suggest changes as well. Create a page demonstrating its usage.

```javascript
class SpriteState {
  static TYPE = {
    STATIC: 'static',
    LOOP: 'loop',
    BOUNCE: 'bounce',
    ONCE: 'once'
  };

  static EASING = {
    LINEAR: 'linear',
    EASE_IN: 'easein',
    EASE_OUT: 'easeout',
    EASE_IN_OUT: 'easeinout'
  };

  #sprite = null;   // the sprite the state is associated with
  #frames = [];     // array of ImageData representing each frame of a the state
  #stateName;       // the name of the state (walk, run, jump, etc.)
  #offset = [0,0];  // the offset of the state within the collection of states that comprise the sprite. Offset points to the top left of the first frame in the sprite sheet's bitmap
  #fps;             // the frames per second (frame rate) of the animation
  #type;            // the type of animation
  #easing;          // the type of easing
  #stateImage;      // The generated image of all the frames, lined up horizontally, from the first to last frame going to the right

  constructor(sprite, name, offset, frames, fps, type = SpriteState.TYPE.LOOP, easing = SpriteState.EASING.LINEAR) {
    this.#sprite = sprite;
    this.#stateName = name;
    this.#frames = frames;
    this.#fps = fps;
    this.#type = type;
    this.#easing = easing;
    this.#offset = offset;
  }

  get name() {
    return this.#stateName;
  }

  set name(name) {
    this.#stateName = name;
  }

  get frames() {
    return this.#frames;
  }

  set frames(frames) {
    this.#frames = frames;
  }

  get frameCount() {
    return this.#frames.length;
  }

  get frameRate() {
    return this.#fps;
  }

  set frameRate(fps) {
    this.#fps = fps;
  }

  /**
   * This is the size of the generated state image comprised of all frames
   */
  getImageSize() {
    return [this.#sprite.width * this.#frames.length, this.#sprite.height]
  }

  /**
   * This is the state image that is created by rendering all the frames sequentially
   */
  get image() {
    return this.#stateImage;
  }

  /**
   * Called to draw a sprite state to a canvas context (the sprite's scratch context). The offset is the
   * top-left position where the state will be drawn to the context.
   */
  draw(ctx, offset) {
    ctx.putImageData(this.#stateImage, offset[0], offset[1]);
  }

  /**
   * Generate the JSON output for the state
   */
  serialize() {
    if (this.frameCount === 1)
      return [this.#sprite.position[0] + this.#offset[0], this.#sprite.position[1] + this.#offset[1]];
    else
      return [this.#sprite.position[0] + this.#offset[0], this.#sprite.position[1] + this.#offset[1], this.frameCount, this.#fps, this.#type, this.#easing]
  }

  /**
   * Redraws the state's image consisting of all the frames. The offset is the position in the
   * editor's canvas where the state will be drawn.
   */
  recalc(offset) {
    this.#offset = [...offset]; // copy offset of the top-left
    
    // generate the state image comprised of the frames, laid out horizontally to the right, as one image
    const scratch = new OffscreenCanvas(... this.getImageSize());
    const ctx = scratch.getContext('2d', {alpha: true});
    
    offset = [0,0];   // offset is being reused as the top left of the scratch context so we can increment it without changing "this.#offset"
    this.#frames.forEach(frame => {
      ctx.putImageData(frame.data, offset[0] + frame.width, frame.height);
      offset[0] += frame.width;
    });

    const size = this.getImageSize();
    this.#stateImage = ctx.getImageData(0, 0, size[0], size[1]);
  }
}

class Sprite {
  #spriteName;
  #offset;                // the top-left corner of the first state comprising the sprite
  #width;                 // width of all frames in the sprite
  #height;                // height of all oframes in the sprite
  #origin;                // rotation origin for the sprite
  #states = new Map();    // collection of states that comprise the sprite
  #spriteImage;           // a generated image placed into the editor context

  constructor(name, width, height, origin = [0,0]) {
    this.#spriteName = name;
    this.#width = width;
    this.#height = height;
    this.#origin = origin;
  }

  get name() {
    return this.#spriteName;
  }

  set name(name) {
    this.#spriteName = name;
  }

  /**
   * Set the offset to the top-left of the first state making up the sprite
   */
  set position(pos) {
    this.#offset = pos;
  }

  get position() {
    return this.#offset;
  }

  get width() {
    return this.#width;
  }

  set width(width) {
    this.#width = width;
  }

  get height() {
    return this.#height;
  }

  set height(height) {
    this.#height = height;
  }

  get states() {
    return this.#states;
  }

  get origin() {
    return this.#origin;
  }

  set origin(origin) {
    this.#origin = origin;
  }

  /**
   * Add a new state to this sprite
   * @param {String} name - The name of the state (run, jump, die, etc.)
   * @param {Array<ImageData>} frames - The frames that make up the state
   * @param {SpriteState.TYPE} type - The animation type
   * @param {SpriteState.EASING} easing - The easing type
   */ 
  addState(name, frames, fps, type, easing) {
    this.#states.set(name, new SpriteState(this, name, frames, fps, type, easing));
  }

  removeState(name) {
    this.#states.delete(name);
  }

  getState(name) {
    return this.#states.get(name);
  }

  /**
   * The size of the image that represents the sprite. This size is the width of the 
   * widest state and the height of the number of states times the sprite height plus.
   * @param {number} verticalPadding - The size of padding between states
   */
  getImageSize(verticalPadding = 0) {
    let maxWidth = 0;
    this.#states.values().forEach(state => {
      maxWidth = Math.min(maxWidth, state.getImageSize()[0]);
    });
    return [maxWidth, this.#states.size * (this.#height + verticalPadding)];
  }

  /**
   * Called to draw the sprite's states to a canvas context (the editor context).
   * @param {CanvasRenderingContext2D} ctx - The context to draw the sprite on.
   * @param {Array<number>} offset - The X, Y offset where the top-left of the first state should be drawn
   * @param {number} verticalPadding - The amount of padding between states
   */
  draw(ctx, offset, verticalPadding = 0) {
    this.recalc(offset, verticalPadding);
    ctx.putImageData(this.#spriteImage, this.#offset[0], this.#offset[1]);  
  }

  serialize() {
    const sprite = {
      size: [this.#width, this.#height],
      origin: this.#origin,
      states: {}
    };
    this.#states.values().forEach(state => {
      sprite.states[state.name] = state.serialize();
    })
    return sprite;
  }

  recalc(offset, verticalPadding = 0) {
    this.#offset = [...offset]; // store the offset to the top-left of the sprite (top-left of the first state)

    const size = this.getImageSize(verticalPadding);
    const scratch = new OffscreenCanvas(size[0], size[1]);
    const ctx = scratch.getContext('2d',{alpha:true});

    // reuse offset so we don't change "this.#offset". The offset is now the top-left (0,0) position within the sprite's scratch canvas
    offset = [0,0];
    this.#states.values().forEach(state => {
      state.recalc(offset);
      state.draw(ctx, offset);
      offset[1] += (this.#height + verticalPadding);
    });
    this.#spriteImage = ctx.getImageData(0, 0, size[0], size[1]);
  }
}

export default class SpriteSheetEditor {
  static VERSION = 1;
  static DEFAULT_WIDTH = 1024;
  static DEFAULT_HEIGHT = 768;

  #canvas;

  #name;
  #layout;
  #bitmap;
  #sprites = new Map();   // Map of sprites
  #statePadding = 5;

  constructor(name = "spriteSheet", background = "#ffffffff") {
    this.#name = name;
    this.#canvas = document.createElement('canvas');
    this.#canvas.id = 'sheet-editor;
    this.#canvas.width = SpriteSheetEditor.DEFAULT_WIDTH;
    this.#canvas.height = SpriteSheetEditor.DEFAULT_HEIGHT;
    this.#canvas.style.background = background;

    document.getElementById('sheet-container').appendChild(this.#canvas);
  }

  get background() {
    return this.#canvas.style.background;
  }

  set background(bkg) {
    this.#cavas.style.background = bkg;
  }

  get width() {
    return this.#canvas.width;
  }

  set width(width) {
    this.#canvas.width = width;
  }

  get height() {
    return this.#canvas.height;
  }

  set height(height) {}
    this.#canvas.height = height;
  }

  addSprite(name, width, height, origin) {
    this.#sprites.set(name, new Sprite(name, width, height, origin));
  }

  removeSprite(name) {
    this.#sprites.delete(name);
  }

  getSprite(name) {
    return this.#sprites.get(name);
  }

  /**
   * Vertical padding used between sprite states
   */
  set padding(padding) {
    this.#padding = padding;
  }

  get padding() {
    return this.#padding;
  }

  /**
   * Builds the bitmap that represents the collection of sprites and their states.
   */
  async #build() {
    const scratch = new OffscreenCanvas(this.#width, this.#height);
    const ctx = scratch.getContext('2d', {alpha: true});

    // this offset is the top-left of the bitmap
    // use the array of heights to determine where the next sprite down starts 
    // since one array could have 2 states and another has 5. The sprite with 5 
    // rows would determie the starting Y offset for the next sprites
    let offset, spriteHeights = [];

    this.#sprites.values().forEach(sprite => {
      offset = [...sprite.position];
      if (offset[0] + sprite.imageSize[0] < this.#width) {
        // the sprite will fit, so pass the offset and padding to draw
        sprite.draw(ctx, offset, this.#padding);
        
        // move to the right of the sprite
        offset[0] += sprite.imageSize[0];

        // store the height of this sprite's image
        spriteHeights.push(sprite.imageSize[1]);
      } else {
        // the sprite won't fit on this line, advance to the next and return to the left edge
        offset[0] = 0;

        // use the largest height to move down, adding in any padding under the row
        offset[1] += (spriteHeights.reduce((acc, value) => { acc = value > acc ? value : acc; }, 0) + this.#padding);
        spriteHeights.length = 0;

        // draw the sprite to the context (the editor context)
        sprite.draw(ctx, offset, this.#padding);

        // move to the right of the sprite
        offset[0] += sprite.imageSize[0];

        // store the height of this sprite's image
        spriteHeights.push(sprite.imageSize[1]);
      }
    });

    this.#bitmap = await createImageBitmap(scratch);
    this.#sheet = this.serialize();
  }

  async draw() {
    await this.#build();
    this.#canvas.getContext('2d',{alpha:true}).drawImage(this.#bitmap);
  }

  serialize() {
    const sheet = {
      spriteSheet: true,
      version: SpriteSheetEditor.VERSION,
      bitmap: {
        image: `${this.#name}.png`,
        width: this.#width,
        height: this.#height
      },
      sprites: {}
    };

    this.#sprites.values().forEach(sprite => {
      sheet.sprites[sprite.name] = sprite.serialize()
    });

    return sheet;
  }

  async saveToFile(fileName) {
    await this.#build();

    // write the bitmap image
    const dataUrl = this.#canvas.toDataURL('image/png');
    const fileName = window.prompt('Enter the filename', 'spriteSheet');

    if (fileName) {
      // download the image
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${fileName}.png`;
      a.click();
    
      // now the spritesheet describing it
      const blob = new Blob([this.serialize()], { type: "application/json" });
      const sheetData = URL.createObjectURL(blob);
      a.href = sheetData;
      a.download = `${fileName}.json`;
      a.click();

      URL.revokeObjectURL(sheetData);
    }
  }
}
```
