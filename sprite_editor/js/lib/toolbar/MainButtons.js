import DefaultToolbarButton from './DefaultToolbarButton.js';
import Grid from '../../Grid.js';
import ColorUtil from '../../ColorUtil.js';

class DefaultPaint extends DefaultToolbarButton {
  #painting = null;
  
  constructor() {
    super('PaintBrush', 'Paint pixels with the\nforeground color');
  }
  
  get icon() {
    return super.icon + 'paintbrush.png';
  }

  get options() {
    return {
      hotkey: 'P'
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events from the grid
    editor.addHandler(this, 'mouseDown', (button, x, y) => this.start(button, x, y));
    editor.addHandler(this, 'mouseUp', () => this.stop());
    editor.addHandler(this, 'mouseMove', (x, y) => this.paint(x, y));
    editor.addHandler(this, 'mouseLeave', () => this.stop());
  }

  //--------------------------------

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

  stop() {
    this.#painting = null;  
    this.spriteEditor.grid.action = Grid.ACTIONS.none;
  }

  paint(x, y) {
    // Continue painting while a button is held down.
    if (this.#painting !== null)
      this.#applyPaint(x, y);
  }

  /**
   * Apply the current paint mode to the hovered cell.
   */
  #applyPaint(x, y) {
    if (this.spriteEditor.grid.hoveredX === null || this.#painting === null) return;
    this.spriteEditor.grid.paintCell(x, y);
  }
}

class DefaultErase extends DefaultToolbarButton {
  #painting = null;
  
  constructor() {
    super('Eraser', 'Erase pixels with the\nbackground color');
  }
  
  get icon() {
    return super.icon + 'eraser.png';
  }

  get options() {
    return {
      hotkey: 'Shift+P'
    }
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events from the grid
    editor.addHandler(this, 'mouseDown', (button, x, y) => this.start(button, x, y));
    editor.addHandler(this, 'mouseUp', () => this.stop());
    editor.addHandler(this, 'mouseMove', (x, y) => this.erase(x, y));
    editor.addHandler(this, 'mouseLeave', () => this.stop());
  }

  //--------------------------------

  start(button, x, y) {
    if (button === 'left') {
      this.#painting = 'clear';
      this.spriteEditor.grid.action = Grid.ACTIONS.erasing;
    } else {
      this.#painting = null;
      this.spriteEditor.grid.action = Grid.ACTIONS.none;
    }
    this.#applyErase(x, y);
  }

  stop() {
    this.#painting = null;  
  }

  erase(x, y) {
    // Continue erasing while a button is held down.
    if (this.#painting !== null) {
      this.#applyErase(x, y);
    }
  }

  /**
   * Erase the hovered cell.
   */
  #applyErase(x, y) {
    if (this.spriteEditor.grid.hoveredX === null || this.#painting === null) return;
    this.spriteEditor.grid.clearCell(x, y);
  }
}

class DefaultUndo extends DefaultToolbarButton {
  #capturing = false;
  #maxDepth = 10;
  #captures;
  #undoBuffer = [];
  #lastPoint = [-1, -1];

  #firstPoint = [0, 0];
  #firstColor = null;

  #justLoaded = false;
  #redo = false;

  constructor() {
    super('Undo', 'Undo the last operation');
    this.#captures = [];
  }
  
  get icon() {
    return super.icon + 'undo.png';
  }
  
  get buffer() {
    return this.#undoBuffer;
  }

  set capturing(value) {
    this.#storeCurrentCapture(value);
  }

  get options() {
    return {
      hotkey: "Ctrl+Z",
      priority: 1.0,
      momentary: true,
      always: ['mouseDown', 'mouseUp', 'mouseMove', 'mouseLeave', 'clearGrid', 'beforeFilter', 'fill', 'redo']
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events from the grid
    editor.addHandler(this, 'mouseDown', (button, x, y) => { 
      if (button === 'left') { 
        this.capturing = true;
        this.#capture(x, y); 
      }
    });
    editor.addHandler(this, 'mouseMove', (x, y) => { this.#capture(x, y); });
    editor.addHandler(this, 'mouseUp', (target) => { if (target === this.spriteEditor.grid.mainCanvas) this.capturing = false; });
    editor.addHandler(this, 'mouseLeave', () => { this.capturing = false; });
    editor.addHandler(this, 'clearGrid', () => { if (!this.#redo) { this.#cleared(); this.#redo = false; } });
    editor.addHandler(this, 'beforeFilter', () => { this.#captureAll(); });
    editor.addHandler(this, 'fill', () => { this.#captureAll(); });
    editor.addHandler(this, 'redo', () => { this.#redo = true; });
  }

  enabled() {
    super.enabled();
    this.#doUndo();
    this.disabled();
  }

  //--------------------------------

  #cleared() {
    if (this.#justLoaded) {
      this.#justLoaded = false;
      return;
    }
    this.#undoBuffer.length = 0;
    this.#captures = []; 
  }

  async #captureAll() {
    // if there's anything in the capture buffer store that
    this.#capturing = true;
    this.#storeCurrentCapture(false);

    // push a preview image instead of capturing all the cells
    const frame = await createImageBitmap(this.spriteEditor.grid.previewImage);
    this.#captures.push(frame);
  }

  #capture(x, y) {
    if (this.#lastPoint[0] === x && this.#lastPoint[1] === y)
      return;

    if (!this.#capturing) return;

    this.#lastPoint = [x, y];
    this.#capturing = true;

    if (!this.#firstColor) {
      this.#firstPoint = [x, y];
      this.#firstColor = this.spriteEditor.grid.getCellColor(x, y);
    }

    if (![Grid.ACTIONS.painting, Grid.ACTIONS.erasing].includes(this.spriteEditor.grid.action)) return;

    // capture the first point
    if (this.#firstColor) {
      const fExist = this.#undoBuffer.filter(p => p.pt[0] === this.#firstPoint[0] && p.pt[1] === this.#firstPoint[1]);
      if (fExist.length === 0) {
        this.#undoBuffer.push({
          pt: [].concat(this.#firstPoint),
          c: this.#firstColor
        });
        this.#firstColor = null;
      }
    }

    // don't overwrite
    const exists = this.#undoBuffer.filter(p => p.pt[0] === x && p.pt[1] === y);
    if (exists.length === 0)
      this.#undoBuffer.push({
        pt: [x, y],
        c: this.spriteEditor.grid.getCellColor(x, y)  // the priority of this plugin will capture the color *before* other operations
      });
  }

  #storeCurrentCapture(value) {
    if (this.#capturing && !value && this.#undoBuffer.length !== 0) {
      this.#captures.push([].concat(this.#undoBuffer));
      this.#undoBuffer.length = 0;
      if (this.#captures.length > this.#maxDepth)
        this.#captures.length = this.#maxDepth;
    }
    this.#capturing = value;
  }

  #doUndo() {
    this.spriteEditor.triggerHandler('undo');

    if (this.#captures.length > 0) {
      const capture = this.#captures.pop();
      if (capture instanceof ImageBitmap) {
        this.#justLoaded = true;
        this.spriteEditor.grid.loadContentsFromImage(capture, false);
      } else {
        for (const undo of capture)
          this.spriteEditor.grid.fillCell(undo.pt[0], undo.pt[1], undo.c);
      }
    }
  }
}

class DefaultRedo extends DefaultToolbarButton {
  #captures;

  constructor() {
    super('Redo', 'Redo what was undone');
    this.#captures = [];
  }
  
  get icon() {
    return super.icon + 'redo.png';
  }
  
  get captures() {
    return this.#captures;
  }

  get options() {
    return {
      hotkey: "Ctrl+Shift+Z",
      priority: 0.3,
      momentary: true,
      always: ['undo']
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events from the grid
    editor.addHandler(this, 'undo', () => { this.#captureAll(); });
  }

  enabled() {
    super.enabled();
    this.#doRedo();
    this.disabled();
  }

  //--------------------------------

  async #captureAll() {
    // if there's anything in the capture buffer store that
    // push a preview image instead of capturing all the cells
    const frame = await createImageBitmap(this.spriteEditor.grid.previewImage);
    this.#captures.push(frame);
  }

  #doRedo() {
    this.spriteEditor.triggerHandler('redo');
    if (this.#captures.length > 0) {
      const capture = this.#captures.pop();
        this.spriteEditor.grid.loadContentsFromImage(capture, false);
    }
  }
}

class DefaultShift extends DefaultToolbarButton {
  static LEFT = 0;
  static UP = 1;
  static RIGHT = 2;
  static DOWN = 3;

  #direction = DefaultShift.LEFT;

  constructor() {
    super('Shift', 'Shift the pixels in the grid\nleft, right, up or down.\nArrow keys set the\ndirection.');
  }
  
  get icon() {
    return super.icon + 'shift.png';
  }

  get options() {
    return {
      hotkey: 'S',
      momentary: true,
      always: ['keyDown']
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events
    editor.addHandler(this, 'keyDown', (key) => { this.#pressedKey(key); });
  }


  enabled() {
    super.enabled();
    this.#doShift();
    this.disabled();
  }

  //--------------------------------

  #pressedKey(key) {
    switch (key) {
      case 'ArrowLeft': this.#direction = DefaultShift.LEFT; break;
      case 'ArrowRight': this.#direction = DefaultShift.RIGHT; break;
      case 'ArrowDown': this.#direction = DefaultShift.DOWN; break;
      case 'ArrowUp': this.#direction = DefaultShift.UP; break;
    }
  }

  #doShift() {
    const cX = this.spriteEditor.grid.cellsX,
          cY = this.spriteEditor.grid.cellsY;

    let cells = this.spriteEditor.grid.contentArray;
    let temp;

    switch (this.#direction) {
      case DefaultShift.LEFT:
        for (let i = 0; i < cY; i++) {
          const row = cells[i];
          temp = row.shift();
          row.push(temp);
        }
        break;
      case DefaultShift.RIGHT:
        for (let i = 0; i < cY; i++) {
          const row = cells[i];
          temp = row[cX - 1];
          row.unshift(temp);
          row.length = cX;
        }
        break;
      case DefaultShift.UP:
        const topRow = cells[0];
        for (let i = 1; i < cY; i++) {
          cells[i - 1] = cells[i];
        }
        cells[cY - 1] = topRow;
        break;
      case DefaultShift.DOWN:
        const bottomRow = cells[cY - 1];
        for (let i = cY - 2; i >= 0; i--) {
          cells[i + 1] = cells[i];
        }
        cells[0] = bottomRow;
        break;
    }
    this.spriteEditor.grid.contentArray = cells;
    this.spriteEditor.refreshPreview();
  }  
}

class DefaultFlip extends DefaultToolbarButton {
  static LEFT_RIGHT = 0;
  static UP_DOWN = 1;

  #direction = DefaultFlip.LEFT_RIGHT;

  constructor() {
    super('Flip', 'Mirror the pixels of the\ngrid horizontally or\nvertically. Use arrow-left\nor -right for horizontal\nand arrow-up or -down for vertical.');
  }
  
  get icon() {
    return super.icon + 'flip.png';
  }

  get options() {
    return {
      hotkey: 'F',
      always: ['keyDown'],
      momentary: true
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events
    editor.addHandler(this, 'keyDown', (key) => { this.#pressedKey(key); });
  }

  enabled() {
    super.enabled();
    this.#doFlip();
    this.disabled();
  }

  //--------------------------------

  #pressedKey(key) {
    switch (key) {
      case 'ArrowLeft': 
      case 'ArrowRight': this.#direction = DefaultFlip.LEFT_RIGHT; break;
      case 'ArrowUp':
      case 'ArrowDown': this.#direction = DefaultFlip.UP_DOWN; break;
    }
  }

  #doFlip() {
    const cX = this.spriteEditor.grid.cellsX,
          cY = this.spriteEditor.grid.cellsY;

    let cells = this.spriteEditor.grid.contentArray;
    let temp;

    switch (this.#direction) {
      case DefaultFlip.LEFT_RIGHT:
        for (let i = 0; i < cY; i++) {
          let row = cells[i];
          row = row.reverse();
        }
        break;
      case DefaultFlip.UP_DOWN:
        cells = cells.reverse();
        break;
    }
    this.spriteEditor.grid.contentArray = cells;
    this.spriteEditor.refreshPreview();
  }  
}

class DefaultRotate extends DefaultToolbarButton {
  static LEFT = 0;
  static RIGHT = 1;

  #direction = DefaultRotate.RIGHT;

  constructor() {
    super('Rotate', 'Rotate the pixels in the grid\ncounter-clockwise or clockwise.\nLeft- and right-arrow keys\nset the direction.');
  }
  
  get icon() {
    return super.icon + 'rotate.png';
  }

  get options() {
    return {
      hotkey: 'R',
      always: ['keyDown'],
      momentary: true
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events
    editor.addHandler(this, 'keyDown', (key) => { this.#pressedKey(key); });
  }

  enabled() {
    super.enabled();
    this.#doRotate();
    this.disabled();
  }

  //--------------------------------

  #pressedKey(key) {
    switch (key) {
      case 'ArrowLeft': this.#direction = DefaultRotate.LEFT; break;
      case 'ArrowRight': this.#direction = DefaultRotate.RIGHT; break;
    }
  }

  #doRotate() {
    if (this.#direction === DefaultRotate.LEFT)
      this.spriteEditor.grid.rotate90CC();
    else
      this.spriteEditor.grid.rotate90C();
  }  
}

class DefaultSaveSprite extends DefaultToolbarButton {
  constructor() {
    super('SaveSprite', 'Save the current frame\nto a PNG file.');
  }
  
  get icon() {
    return super.icon + 'save.png';
  }

  get options() {
    return {
      hotkey: 'Ctrl+S',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#saveFrame();
    this.disabled();
  }

  //--------------------------------

  #saveFrame() {
    const a = document.createElement('a');
    a.href = this.spriteEditor.grid.toDataURL('image/png');
    a.download = 'sprite.png';
    a.click();
  }  
}

class DefaultLoadSprite extends DefaultToolbarButton {
  constructor() {
    super('LoadSprite', 'Load a sprite bitmap into the grid');
  }
  
  get icon() {
    return super.icon + 'open.png';
  }

  get options() {
    return {
      hotkey: 'Ctrl+O',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#loadFrame();
    this.disabled();
  }

  //--------------------------------

  #loadFrame() {
    const e = new MouseEvent('click', { bubbles: true });
    document.getElementById("load").dispatchEvent(e);
  }  
}

class DefaultFill extends DefaultToolbarButton {
  constructor() {
    super('Fill', 'Fill pixels with\nthe foreground color');
  }
  
  get icon() {
    return super.icon + 'bucket.png';
  }

  get options() {
    return {
      hotkey: 'Ctrl+F'
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events
    editor.addHandler(this, 'mouseDown', (button, x, y) => { if (button === 'left') this.#doFill(x, y); });
  }

  //--------------------------------
  #doFill(x, y) {
    this.spriteEditor.triggerHandler('fill', x, y, this.spriteEditor.grid.foregroundColor);
    const filled = ColorUtil.floodFillCanvas(this.spriteEditor.grid.previewContext, x, y, this.spriteEditor.grid.foregroundColor);
    this.spriteEditor.grid.loadContentsFromImage(filled, false);
  }
}

class DefaultSelect extends DefaultToolbarButton {
  #selecting = false;
  #selected = false;
  #selection;
  #clipboard = null;
  
  constructor() {
    super('SelectArea', 'Select an area of pixels in the grid');
  }
  
  get icon() {
    return super.icon + 'select.png';
  }

  get options() {
    return {
      hotkey: 'Shift+L',
      always: ['keyDown']
    };
  }

  get areaSelected() {
    return this.#selection;
  }

  get hasSelection() {
    return this.#selected;
  }

  get isSelecting() {
    return this.#selecting;
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events from the grid
    editor.addHandler(this, 'mouseDown', (button, x, y) => this.start(button, x, y)); 
    editor.addHandler(this, 'mouseUp', (target, x, y) => { if (this.isSelecting && target === this.spriteEditor.grid.mainCanvas) this.finish(x, y); });
    editor.addHandler(this, 'mouseMove', (x, y) => { if (this.isSelecting && !this.#selected) this.updateSelection(x, y); });
    editor.addHandler(this, 'mouseLeave', () => { if (!this.#selected && this.isSelecting) this.stop(); });

    editor.addHandler(this, 'keyDown', (key, code, modifiers) => { this.#handleKeyDown(key, modifiers); });
  }

  //--------------------------------

  clearSelection() {
    this.#selection = null;
    this.spriteEditor.selection = null;
    this.#selected = false;
    this.#selecting = false;
  }

  start(button, x, y) {
    if (button === 'left') {
      if (!this.hasSelection || (this.hasSelection && !this.inSelection(x, y)))
        this.clearSelection();

      this.#selecting = true;
      this.spriteEditor.grid.action = Grid.ACTIONS.selecting;

      this.#selection = {
        topLeft: [x, y],
        bottomRight: [0, 0]
      };
      this.updateSelection(x, y);

    } else {
      this.#selecting = false;
      this.spriteEditor.grid.action = Grid.ACTIONS.none;
    }
  }

  stop() {
    this.clearSelection();
    this.spriteEditor.grid.action = Grid.ACTIONS.none;
  }

  finish(x, y) {
    if (!this.#selecting) return;
    this.#selected = true;
    this.updateSelection(x, y);
  }

  updateSelection(x, y) {
    if (!this.#selecting) return;
    this.#selection.bottomRight[0] = x;
    this.#selection.bottomRight[1] = y;
    this.spriteEditor.selection = this.#selection;
  }

  inSelection(x, y) {
    return x >= this.#selection.topLeft[0] && x <= this.#selection.bottomRight[0] &&
      y >= this.#selection.topLeft[1] && y <= this.#selection.bottomRight[1];
  }

  copySelection(clear = true) {
    if (!this.hasSelection) return;
    this.#clipboard = {
      copy: this.spriteEditor.grid.copySelection(),
      width: this.#selection.bottomRight[0] - this.#selection.topLeft[0],
      height: this.#selection.bottomRight[1] - this.#selection.topLeft[1]
    };
    if (clear) this.clearSelection();
  }

  cutSelection() {
    if (!this.hasSelection) return;
    this.copySelection(false);
    this.spriteEditor.grid.clearSelection(this.#selection);
    this.clearSelection();
  }

  pasteSelection() {
    if (!this.#clipboard) return;
    this.spriteEditor.grid.pasteSelection(this.#clipboard);
  }

  #handleKeyDown(key, modifiers) {
    if (key === 'Escape') this.clearSelection();
    if (key === 'c' && modifiers.ctrl) this.copySelection();
    if (key === 'x' && modifiers.ctrl) this.cutSelection();
    if (key === 'v' && modifiers.ctrl) this.pasteSelection();
  }
}

class DefaultZoomIn extends DefaultToolbarButton {
  constructor() {
    super('ZoomIn', 'Increase magnification of the grid cells');
  }
  
  get icon() {
    return super.icon + 'zoom-in.png';
  }

  get options() {
    return {
      momentary: true,
      hotkey: 'PageUp'
    };
  }

  enabled() {
    super.enabled();
    this.spriteEditor.grid.zoomIn();
    this.disabled();
  }
}

class DefaultZoomOut extends DefaultToolbarButton {
  constructor() {
    super('ZoomOut', 'Decrease magnification of the grid cells');
  }
  
  get icon() {
    return super.icon + 'zoom-out.png';
  }

  get options() {
    return {
      momentary: true,
      hotkey: 'PageDown'
    };
  }

  enabled() {
    super.enabled();
    this.spriteEditor.grid.zoomOut();
    this.disabled();
  }
}

class DefaultClearGrid extends DefaultToolbarButton {
  constructor() {
    super('ClearGrid', 'Clear the pixels in the grid');
  }
  
  get icon() {
    return super.icon + 'clear.png';
  }

  get options() {
    return {
      momentary: true,
      hotkey: 'Ctrl+Backspace'
    };
  }

  enabled() {
    super.enabled();
    this.spriteEditor.grid.clear();
    this.disabled();
  }
}

class DefaultOnionSkin extends DefaultToolbarButton {
  #skinning = false;

  constructor() {
    super('OnionSkin', 'Display previous and next\nframes as a translucent\noverlay on the current frame');
  }
  
  get icon() {
    return super.icon + 'onion.png';
  }

  get options() {
    return {
      momentary: true,
      hotkey: 'Spacebar'
    };
  }

  enabled() {
    super.enabled();
    this.#toggleOnionSkin();
    if (!this.#skinning)
      this.disabled();
  }

  //--------------------------------

  #toggleOnionSkin() {
    this.#skinning = !this.#skinning;
    if (this.#skinning) 
      this.spriteEditor.grid.onionSkin = this.spriteEditor.scrubber.currentFrame;
    else
      this.spriteEditor.grid.onionSkin = null;
  }
}

// export default plugins
export {
  DefaultPaint,
  DefaultErase,
  DefaultFill,
  DefaultUndo,
  DefaultRedo,
  DefaultShift,
  DefaultFlip,
  DefaultRotate,
  DefaultSaveSprite,
  DefaultLoadSprite,
  DefaultSelect,
  DefaultZoomIn,
  DefaultZoomOut,
  DefaultClearGrid,
  DefaultOnionSkin
};