import DefaultToolbarButton from './DefaultToolbarButton.js';
import Grid from '../app/Grid.js';
import ColorUtil from '../app/ColorUtil.js';

import Plugins from '../app/Plugins.js';
import SpriteEditor from '../../SpriteEditor.js';

class PaintTool extends DefaultToolbarButton {
  #painting = null;
  #brushSize = 1;
  #brushStyle = 1;
  #effectAmount = 0.5;
  #smudgeStep = 0;
  #smudgeAlpha = 100;

  constructor() {
    super('PaintBrush', 'Paint with foreground color');
  }
  
  get icon() {
    return super.icon + 'paintbrush.png';
  }

  get options() {
    return {
      hotkey: 'P'
    };
  }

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

    // brush options
    const bOpts = document.createElement('div');
    bOpts.classList.add('section-title','sub');
    bOpts.textContent = 'Style';
    toolOpts.appendChild(bOpts);

    // add shift directions
    ['Paint','Blend'/*,'Smudge'*/].forEach(n => {
      const s = document.createElement('span');
      s.classList.add('radio-option');
      s.textContent = n;
      toolOpts.appendChild(s);

      const d = document.createElement('input');
      d.classList.add(`shift-${n}`);
      d.type = 'radio';
      d.name = 'paint-action';
      d.value = n;
      if (n === 'Paint')
        d.checked = true;

      toolOpts.appendChild(d);

      d.addEventListener('click', () => {
        this.setAction(n);
      });

    });

    // brush options
    const sOpts = document.createElement('div');
    sOpts.classList.add('section-title','sub');
    sOpts.textContent = 'Effect Amount';
    toolOpts.appendChild(sOpts);

    const amt = document.createElement('input');
    amt.type = 'range';
    amt.name = 'paint-effect-amount';
    amt.min = 1;
    amt.max = 100;
    amt.step = 1;
    amt.value = Math.floor(this.#effectAmount * 100);
    amt.disabled = true;
    toolOpts.appendChild(amt);

    amt.addEventListener('input', (e) => {
      this.#effectAmount = (e.target.value / 100);
    });

    return toolOpts;
  }

  loadSettings(settings) {
    this.setBrushSize(settings.brushSize, true);
    this.#brushStyle = settings.brushType;
    this.#effectAmount = settings.effectAmount;
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events from the grid
    editor.addHandler(this, 'mouseDown', (button, x, y) => this.start(button, x, y));
    editor.addHandler(this, 'mouseUp', () => this.stop());
    editor.addHandler(this, 'mouseMove', (x, y) => this.paint(x, y));
    editor.addHandler(this, 'mouseLeave', () => this.stop());
  }

  enabled() {
    super.enabled();
    this.spriteEditor.grid.cursorVisible = true;
    if (this.spriteEditor.settings.brushSize)
      this.setBrushSize(this.spriteEditor.settings.brushSize);
  }

  //--------------------------------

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

  start(button, x, y) {
    if (button === 'left') {
      this.#painting = 'fill';
      this.spriteEditor.grid.action = Grid.ACTIONS.painting;
      this.#smudgeStep = (100 - document.querySelector('input[name=paint-effect-amount]').value) / 100;
      this.#smudgeAlpha = 1.0;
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

  setAction(action, init = false) {
    switch (action) {
      case 'Paint': this.#brushStyle = 1; break;
      case 'Blend': this.#brushStyle = 2; break;
      case 'Smudge': this.#brushStyle = 3; break;
    }
    const slider = document.querySelector('input[name=paint-effect-amount]');
    if (this.#brushStyle === 1) {
      slider.disabled = true;
    } else {
      slider.disabled = false;
    }
    this.spriteEditor.saveSetting('brushType', this.#brushStyle);
  }

  /**
   * Apply the current paint mode to the hovered cell.
   */
  #applyPaint(x, y) {
    if (this.spriteEditor.grid.hoveredX === null || this.#painting === null) return;
    const half = Math.floor(this.#brushSize / 2);
    for (let xp = 0; xp < this.#brushSize; xp++)
      for (let yp = 0; yp < this.#brushSize; yp++)
        if (this.inSelection((x + xp) - half, (y + yp) - half)) {
          if (this.#brushStyle === 1)
            this.spriteEditor.grid.paintCell((x + xp) - half, (y + yp) - half, true);
          else if (this.#brushStyle > 1) {
            let fg = this.spriteEditor.grid.foregroundColor;
            const cc = this.spriteEditor.grid.getCellColor((x + xp) - half, (y + yp) - half);

            // if (this.#brushStyle === 3) {
            //   this.#smudgeAlpha -= this.#smudgeStep;
            //   fg = ColorUtil.setAlpha(Math.max(0, this.#smudgeAlpha), fg);
            // }

            this.spriteEditor.grid.paintCell((x + xp) - half, (y + yp) - half, true, ColorUtil.blendColors(cc, fg, this.#effectAmount));
          }
        }

    this.spriteEditor.grid.refreshGrid();
  }
}

class EraseTool extends DefaultToolbarButton {
  #painting = null;
  #eraseSize = 1;
  
  constructor() {
    super('Eraser', 'Erase with background color');
  }
  
  get icon() {
    return super.icon + 'eraser.png';
  }

  get options() {
    return {
      hotkey: 'Shift+P'
    }
  }

  get toolOptions() {
    const toolOpts = super.toolOptions;
    
    // brush size
    const dirEl = document.createElement('div');
    dirEl.classList.add('section-title','sub');
    dirEl.textContent = 'Eraser Size';
    toolOpts.appendChild(dirEl);

    // add paintbrush types and sizes
    ['1','2','3','4'].forEach(n => {
      const d = document.createElement('img');
      d.classList.add('erase-size',`size-${n}`);
      if (n === '1')
        d.classList.add('selected');
      d.src = `/sprite_editor/img/tools/p_${n}.png`;
      d.width = 32;
      d.height = 32;
      d.title = `${n} x ${n}`;

      d.addEventListener('click', () => {
        this.setEraseSize(n);
      });

      toolOpts.appendChild(d);
    });

    return toolOpts;
  }

  loadSettings(settings) {
    this.setEraseSize(settings.eraseSize, true);
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events from the grid
    editor.addHandler(this, 'mouseDown', (button, x, y) => this.start(button, x, y));
    editor.addHandler(this, 'mouseUp', () => this.stop());
    editor.addHandler(this, 'mouseMove', (x, y) => this.erase(x, y));
    editor.addHandler(this, 'mouseLeave', () => this.stop());
  }

  enabled() {
    super.enabled();
    this.spriteEditor.grid.cursorVisible = true;
    if (this.spriteEditor.settings.eraseSize)
      this.setEraseSize(this.spriteEditor.settings.eraseSize);
  }

  //--------------------------------

  setEraseSize(size, init = false) {
    this.#eraseSize = size;
    if (!init)
      this.spriteEditor.saveSetting('eraseSize', this.#eraseSize);
    this.spriteEditor.grid.brushSize = size;
    const toolOpts = document.getElementById('toolOptsContainer');
    let sel = toolOpts.querySelectorAll('img.selected');
    if (sel.length > 0) 
      sel.forEach(e => e.classList.remove('selected'));
    sel = toolOpts.querySelector(`img.erase-size.size-${size}`);
    if (sel)
      sel.classList.add('selected');
  }

  start(button, x, y) {
    if (button === 'left') {
      this.#painting = 'clear';
      this.spriteEditor.grid.action = Grid.ACTIONS.erasing;
      this.erase(x, y);
    } else {
      this.#painting = null;
      this.spriteEditor.grid.action = Grid.ACTIONS.none;
    }
  }

  stop() {
    this.#painting = null;  
  }

  erase(x, y) {
    // Continue erasing while a button is held down.
    if (this.spriteEditor.grid.hoveredX !== null && this.#painting !== null) {
      const half = Math.floor(this.#eraseSize / 2);
      for (let xp = 0; xp < this.#eraseSize; xp++)
        for (let yp = 0; yp < this.#eraseSize; yp++)
          if (this.inSelection((x + xp) - half, (y + yp) - half))
            this.spriteEditor.grid.clearCell((x + xp) - half, (y + yp) - half, true);

      this.spriteEditor.grid.refreshGrid();
    }
  }
}

class UndoTool extends DefaultToolbarButton {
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
    super('Undo', 'Undo');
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
      always: ['mouseDown', 'mouseUp', 'mouseMove', 'mouseLeave', 'captureUndo', 'clearGrid', 'redo']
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
    editor.addHandler(this, 'captureUndo', () => { this.#captureAll(); });
    editor.addHandler(this, 'redo', () => { this.#redo = true; });

    editor.addHandler(this, 'clearUndoBuffer', () => { this.#cleared(); this.#redo = false; })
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

class RedoTool extends DefaultToolbarButton {
  #captures;

  constructor() {
    super('Redo', 'Redo');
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

class CellModifierTool extends DefaultToolbarButton {
  #allLayers = false;
  #scratch;
  #ctx;

  constructor(name, description) {
    super(name, description);
    this.#scratch = new OffscreenCanvas(2, 2);
    this.#ctx = this.#scratch.getContext('2d', {alpha: true, willReadFrequently: true});
  }
  
  get toolOptions() {
    const toolOpts = super.toolOptions;

    // layers effect
    const layEl = document.createElement('div');
    layEl.classList.add('section-title','sub');
    layEl.textContent = 'Layers';
    toolOpts.appendChild(layEl);

    const cbLabel = document.createElement('label');
    cbLabel.htmlFor = `all-layers-${this.options.cellModifier}`;
    cbLabel.textContent = 'Apply effect to all layers';
    cbLabel.classList.add('m-right-5','m-left-15');
    toolOpts.appendChild(cbLabel);

    const cb = document.createElement('input');
    cb.id = `all-layers-${this.options.cellModifier}`;
    cb.type = 'checkbox';
    cb.addEventListener('click', (e) => { 
      this.affectLayers = e.target.checked; 
      this.spriteEditor.saveSetting(this.settingName, e.target.checked); 
    });
    toolOpts.appendChild(cb);

    return toolOpts;
  }

  get affectLayers() {
    return this.#allLayers;
  }

  set affectLayers(state) {
    this.#allLayers = state;
  }

  get settingName() {
    return `${this.options.cellModifier}AllLayers`;
  }

  enabled() {
    const setting = this.spriteEditor.settings[this.settingName];
    if (setting) {
      document.getElementById(`all-layers-${this.options.cellModifier}`).checked = true;
      this.affectLayers = true;
    } else {
      document.getElementById(`all-layers-${this.options.cellModifier}`).checked = false;
      this.affectLayers = false;
    }
    super.enabled();
  }


  #preform(left, top, width, height, layer) {
    const cells = this.subsetOfCells(left, top, width, height, layer);
    return this.modifyCells(width, height, cells);
  }

  perform() {
    this.spriteEditor.triggerHandler('captureUndo');

    let cX = this.spriteEditor.grid.cellsX, 
        cY = this.spriteEditor.grid.cellsY,
        left = 0, top = 0;

    if (this.selection !== null) {
      left = this.selection.topLeft[0];
      top = this.selection.topLeft[1];
      cX = this.selection.width;
      cY = this.selection.height;
    }

    let frame = this.selection ? this.selection.frame : this.spriteEditor.organizer.currentFrame, layers;
    if (this.affectLayers) {
      layers = frame.layers;
    } else {
      layers = [frame.activeLayer];
    }

    layers.forEach(layer => {
      const cells = this.#preform(left, top, cX, cY, layer);
      if (layer.isSelected) {
        if (!this.selection)
          this.spriteEditor.grid.contentArray = cells;
        else
          this.spriteEditor.grid.pasteCells(this.selection, cells);
      } else {
        let imgData = this.imageFromCells(cX, cY, cells);
        if (this.selection) {
          imgData = this.mergeImages(left, top, imgData, layer.rawImageData);
        }

        layer.setThumbnail(imgData);
      }
    });
    setTimeout(() => {
      this.spriteEditor.refreshPreview();
      this.spriteEditor.grid.refreshGrid();
    }, 0);
  }  

  subsetOfCells(left, top, width, height, layer) {
    const gridCells = this.spriteEditor.grid.getContentArrayFrom(layer.rawImageData);    
    if (!this.selection) return gridCells;

    let contentArray = Array.from({ length: height }, () =>
      new Array(width).fill(Grid.BACKGROUND_COLOR)
    );

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        contentArray[y][x] = gridCells[top + y][left + x];
      }
    }
    return contentArray;
  }

  imageFromCells(width, height, cells) {
    this.#scratch.width = width;
    this.#scratch.height = height;
    this.#ctx.clearRect(0,0,width,height);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let fill = cells[y][x];
        if (fill === Grid.BACKGROUND_COLOR) fill = this.spriteEditor.backgroundColor;
        this.#ctx.fillStyle = fill;
        this.#ctx.fillRect(x, y, 1, 1);
      }
    }
    // image is sized to the selection
    return this.#ctx.getImageData(0, 0, width, height);
  }

  mergeImages(left, top, overlay, base) {
    // the thumbnail is the full sprite size
    this.#scratch.width = this.spriteEditor.grid.cellsX;
    this.#scratch.height = this.spriteEditor.grid.cellsY;

    this.#ctx.clearRect(0, 0, this.#scratch.width, this.#scratch.height);
    this.#ctx.putImageData(base, 0, 0);
    this.#ctx.putImageData(overlay, left, top);
    return this.#ctx.getImageData(0, 0, this.#scratch.width, this.#scratch.height);
  }

}

class ShiftTool extends CellModifierTool {
  #direction = 'Left';

  constructor() {
    super('Shift', 'Shift pixels in frame');
  }
  
  get icon() {
    return super.icon + 'shift.png';
  }

  get options() {
    return {
      hotkey: 'Shift+S',
      cellModifier: 'shift'
    };
  }

  get toolOptions() {
    const toolOpts = super.toolOptions;

    // shift directions
    const dirEl = document.createElement('div');
    dirEl.classList.add('section-title','sub');
    dirEl.textContent = 'Direction';
    toolOpts.appendChild(dirEl);

    // add shift directions
    ['Left','Right','Up','Down'].forEach(n => {
      const s = document.createElement('span');
      s.classList.add('radio-option');
      s.textContent = n;
      toolOpts.appendChild(s);

      const d = document.createElement('input');
      d.classList.add(`shift-${n}`);
      d.type = 'radio';
      d.name = 'shift-dir';
      d.value = n;
      if (n === 'Left')
        d.checked = true;

      toolOpts.appendChild(d);

      d.addEventListener('click', () => {
        this.setDirection(n);
      });
    });

    const b = document.createElement('button');
    b.classList.add('secondary','m-left-15');
    b.textContent = 'Shift';
    b.addEventListener('click', () => { this.perform(); });
    toolOpts.appendChild(b);

    return toolOpts;
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events
    editor.addHandler(this, 'keyDown', (key) => { this.#pressedKey(key); return true; });
  }

  //--------------------------------

  #pressedKey(key) {
    switch (key) {
      case 'ArrowLeft': this.setDirection('Left'); this.perform(); break;
      case 'ArrowRight': this.setDirection('Right'); this.perform(); break;
      case 'ArrowDown': this.setDirection('Down'); this.perform(); break;
      case 'ArrowUp': this.setDirection('Up'); this.perform(); break;
    }
  }

  setDirection(dir) {
    this.#direction = dir;
    document.getElementById('toolOptsContainer').querySelector(`input[type=radio][value=${dir}]`).checked = true;
  }

  modifyCells(width, height, cells) {
    let temp;

    switch (this.#direction) {
      case 'Left':
        for (let i = 0; i < height - 1; i++) {
          const row = cells[i];
          temp = row.shift();
          row.push(temp);
        }
        break;
      case 'Right':
        for (let i = 0; i < height - 1; i++) {
          const row = cells[i];
          temp = row[width - 1];
          row.unshift(temp);
          row.length = width;
        }
        break;
      case 'Up':
        const topRow = cells[0];
        for (let i = 1; i < height; i++) {
          cells[i - 1] = cells[i];
        }
        cells[height - 1] = topRow;
        break;
      case 'Down':
        const bottomRow = cells[height - 1];
        for (let i = height - 2; i >= 0; i--) {
          cells[i + 1] = cells[i];
        }
        cells[0] = bottomRow;
        break;
    }
    return cells;
  }
}

class FlipTool extends CellModifierTool {
  #direction = 'Horizontal';

  constructor() {
    super('Flip', 'Mirror pixels in the frame');
  }
  
  get icon() {
    return super.icon + 'flip.png';
  }

  get options() {
    return {
      hotkey: 'Shift+F',
      cellModifier: 'flip'
    };
  }

  get toolOptions() {
    const toolOpts = super.toolOptions;

    // flip axis
    const dirEl = document.createElement('div');
    dirEl.classList.add('section-title','sub');
    dirEl.textContent = 'Around Axis';
    toolOpts.appendChild(dirEl);

    // add shift directions
    ['Horizontal','Vertical'].forEach(n => {
      const s = document.createElement('span');
      s.classList.add('radio-option');
      s.textContent = n;
      toolOpts.appendChild(s);

      const d = document.createElement('input');
      d.classList.add(`shift-${n}`);
      d.type = 'radio';
      d.name = 'flip-dir';
      d.value = n;
      if (n === 'Horizontal')
        d.checked = true;

      toolOpts.appendChild(d);

      d.addEventListener('click', () => {
        this.setDirection(n);
      });
    });

    const b = document.createElement('button');
    b.classList.add('secondary', 'm-left-15');
    b.textContent = 'Mirror';
    b.addEventListener('click', () => { this.perform(); });
    toolOpts.appendChild(b);
    return toolOpts;
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events
    editor.addHandler(this, 'keyDown', (key) => { this.#pressedKey(key); return true; });
  }

  //--------------------------------

  #pressedKey(key) {
    switch (key) {
      case 'ArrowLeft': 
      case 'ArrowRight': this.setDirection('Horizontal'); this.perform(); break;
      case 'ArrowUp':
      case 'ArrowDown': this.setDirection('Vertical'); this.perform(); break;
    }
  }

  setDirection(dir) {
    this.#direction = dir;
    document.getElementById('toolOptsContainer').querySelector(`input[type=radio][value=${dir}]`).checked = true;
  }


  modifyCells(width, height, cells) {
    switch (this.#direction) {
      case 'Horizontal':
        for (let i = 0; i < height; i++) {
          let row = cells[i];
          row = row.reverse();
        }
        break;
      case 'Vertical':
        cells = cells.reverse();
        break;
    }
    return cells;
  }  
}

class RotateTool extends DefaultToolbarButton {
  #direction = 'Clockwise';
  #rotationCenter = null;
  #startAngle = 0;
  #prevColor = null;
  #scratch = null;
  #scratchCtx = null;
  #width;
  #height;

  constructor() {
    super('RotatePixels', 'Rotate pixels in the frame');
  }
  
  get icon() {
    return super.icon + 'rotate.png';
  }

  get options() {
    return {
      hotkey: 'Shift+R'
    };
  }

  get toolOptions() {
    const toolOpts = super.toolOptions;
    
    // fixed rotation directions
    const fixedDirEl = document.createElement('div');
    fixedDirEl.classList.add('section-title','sub');
    fixedDirEl.textContent = 'Fixed Rotation';
    toolOpts.appendChild(fixedDirEl);

    ['90° CW', '90° CCW'].forEach(n => {
      const s = document.createElement('span');
      s.classList.add('radio-option');
      s.textContent = n;
      toolOpts.appendChild(s);

      const d = document.createElement('input');
      d.classList.add(`rotate-${n.split(' ')[1]}`);
      d.type = 'radio';
      d.name = 'rotate-dir';
      d.value = n;
      if (n === '90° CW')
        d.checked = true;

      toolOpts.appendChild(d);

      d.addEventListener('click', () => {
        this.#setFixedDirection(n);
      });

    });

    const b = document.createElement('button');
    b.classList.add('secondary', 'm-left-15');
    b.textContent = 'Rotate';
    b.addEventListener('click', () => { this.#doFixedRotatation(); });
    toolOpts.appendChild(b);

    const freeOptsEl = document.createElement('div');
    freeOptsEl.classList.add('section-title','sub');
    freeOptsEl.textContent = 'Free Rotation';
    toolOpts.appendChild(freeOptsEl);

    const s = document.createElement('span');
    s.classList.add('radio-option');
    s.textContent = 'Image smoothing';
    toolOpts.appendChild(s);

    const d = document.createElement('input');
    d.id = 'freeRotateSmoothing';
    d.type = 'checkbox';
    d.name = 'img-smooth';
    d.value = 'smooth';
    d.checked = true;
    d.enabled = false;

    toolOpts.appendChild(d);

    return toolOpts;
  }  

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events
    editor.addHandler(this, 'mouseDown', (button, x, y) => { if (button === 'left') this.#startRotate(x, y); });
    editor.addHandler(this, 'mouseUp', (target) => { if (target === this.spriteEditor.grid.mainCanvas) this.#clearCenter(); });
    editor.addHandler(this, 'mouseMove', (x, y) => { if (this.#rotationCenter !== null) this.#rotate(x, y); });
  }

  //--------------------------------

  #setupCanvas() {
    const w = this.spriteEditor.grid.cellsX, h = this.spriteEditor.grid.cellsY;
    if (!this.#scratch || !(this.#width === w && this.#height === h)) {
      this.#width = w;
      this.#height = h;
      
      this.#scratch = document.createElement('canvas');
      this.#scratch.classList.add('hidden','scratchCanvas');
      this.#scratch.width = this.#width;
      this.#scratch.height = this.#height;
      document.getElementById('grid-view').appendChild(this.#scratch);

      this.#scratchCtx = this.#scratch.getContext('2d', {
        alpha: true,
        colorType: 'unorm8',
        willReadFrequently: true
      });
    }
  }

  #setFixedDirection(dir) {
    this.#direction = dir;
    document.getElementById('toolOptsContainer').querySelector(`input[type=radio][value='${dir}']`).checked = true;
  }

  #doFixedRotatation() {
    this.spriteEditor.triggerHandler('captureUndo');
    if (this.#direction === '90° CW')
      this.spriteEditor.grid.rotate90CW();
    else
      this.spriteEditor.grid.rotate90CCW();
  }  

  #startRotate(x, y) {
    this.#setupCanvas();
    
    this.#rotationCenter = [x, y];
    this.#startAngle = 0;

    this.spriteEditor.triggerHandler('captureUndo');
    this.#scratchCtx.imageSmoothingEnabled = document.getElementById('freeRotateSmoothing').checked;
    //this.#scratchCtx.drawImage()

    const e = document.getElementById('editor').style;
    this.#scratch.classList.remove('hidden');
    this.#prevColor = e.backgroundColor;
    e.backgroundColor = 'transparent';
    this.#draw(0);
  }

  #clearCenter() {
    const g = this.spriteEditor.grid;
    const arr = g.getContentArrayFrom(this.#scratchCtx.getImageData(0, 0, g.cellsX, g.cellsY));
    g.contentArray = arr;

    this.#rotationCenter = null;
    this.#scratch.classList.add('hidden');
    document.getElementById('editor').style.backgroundColor = this.#prevColor;
  }

  #rotate(x, y) {
    const pos = [x, y];
    const neg = x - this.#rotationCenter[0] >= 0 ? 1 : -1;
    const amount = ColorUtil.distance(this.#rotationCenter, pos) * (5 * neg);
    this.#draw(amount);
  }  

  #draw(angle) {
    const g = this.spriteEditor.grid;
    const ctx = this.#scratchCtx;
    const rc = this.#rotationCenter;
    ctx.clearRect(0, 0, g.cellsX, g.cellsY);
    ctx.save();
    ctx.translate(rc[0], rc[1]);
    ctx.rotate(0.01745 * (this.#startAngle + angle));
    ctx.drawImage(this.spriteEditor.organizer.currentFrame.activeLayerImageBitmap, -rc[0], -rc[1], g.cellsX, g.cellsY);
    ctx.restore();
  }
}

class SaveSpriteTool extends DefaultToolbarButton {
  constructor() {
    super('SaveSprite', 'Save the frame to a file');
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
    const fileName = window.prompt('Enter the filename', 'sprite.png');

    if (fileName) {
      const a = document.createElement('a');
      a.href = this.spriteEditor.grid.toDataURL('image/png');
      a.download = fileName;
      a.click();
    }
  }  
}

class LoadSpriteTool extends DefaultToolbarButton {
  constructor() {
    super('LoadSprite', 'Load frame from a file');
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
    if (this.spriteEditor.grid.hasImage &&
      confirm('Loading a frame will overwrite the current frame. Proceed?')) {

      const e = new MouseEvent('click', { bubbles: true });
      document.getElementById("load").dispatchEvent(e);
    }
  }  
}

class FillTool extends DefaultToolbarButton {
  constructor() {
    super('Fill', 'Fill with foreground color');
  }
  
  get icon() {
    return super.icon + 'bucket.png';
  }

  get options() {
    return {
      hotkey: 'F'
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
    this.spriteEditor.triggerHandler('captureUndo');

    let filled;
    if (this.selection !== null) {
      const w = this.selection.width, h = this.selection.height,
        oX = this.selection.topLeft[0], oY = this.selection.topLeft[1];

      filled = ColorUtil.floodFillCanvas(this.spriteEditor.grid.previewContext, x, y, this.spriteEditor.grid.foregroundColor, oX, oY, w, h);
    } else {
      filled = ColorUtil.floodFillCanvas(this.spriteEditor.grid.previewContext, x, y, this.spriteEditor.grid.foregroundColor);
    }

    this.spriteEditor.grid.loadContentsFromImage(filled, false);
  }
}

class SelectTool extends DefaultToolbarButton {
  #selecting = false;
  #selected = false;
  #selection;
  #clipboard = null;
  
  constructor() {
    super('SelectArea', 'Select pixels in the frame');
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
    this.spriteEditor.triggerHandler('clearSelection');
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
    if (this.#selection.topLeft[0] === this.#selection.bottomRight[0] && this.#selection.topLeft[1] === this.#selection.bottomRight[1]) {
      this.clearSelection();
      return;
    }
    if (!this.#selecting) return;
    this.#selected = true;
    this.updateSelection(x, y);
    this.spriteEditor.triggerHandler('selection', this.#selection.topLeft, this.#selection.bottomRight);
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
      copy: this.spriteEditor.grid.copySelection(this.#selection.topLeft, this.#selection.bottomRight),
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
    this.clearSelection();
  }

  #handleKeyDown(key, modifiers) {
    if (key === 'Escape') this.clearSelection();
    if (key === 'c' && modifiers.ctrl) this.copySelection();
    if (key === 'x' && modifiers.ctrl) this.cutSelection();
    if (key === 'v' && modifiers.ctrl) this.pasteSelection();
  }
}

class ZoomInTool extends DefaultToolbarButton {
  constructor() {
    super('ZoomIn', 'Increase magnification');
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

class ZoomOutTool extends DefaultToolbarButton {
  constructor() {
    super('ZoomOut', 'Decrease magnification');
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

class ClearGridTool extends DefaultToolbarButton {
  constructor() {
    super('ClearGrid', 'Clear the current frame');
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
    if (confirm('Are you sure you want to clear the frame?'))
      this.spriteEditor.grid.clear();
    this.disabled();
  }
}

class OnionSkinTool extends DefaultToolbarButton {
  #skinning = false;

  constructor() {
    super('OnionSkin', 'Display surrounding frames for comparison');
  }
  
  get icon() {
    return super.icon + 'onion.png';
  }

  get options() {
    return {
      momentary: true,
      latch: true,
      hotkey: 'Spacebar',
      always: ['preDraw']
    };
  }

  get toolOptions() {
    const toolOpts = super.toolOptions;

    // brush size
    const dirEl = document.createElement('div');
    dirEl.classList.add('section-title','sub');
    dirEl.textContent = 'Onion Skin';
    toolOpts.appendChild(dirEl);

    const sp = document.createElement('span');
    sp.textContent = 'Show:';
    toolOpts.appendChild(sp);

    // add skin selections
    ['Previous','Next'].forEach(n => {
      const s = document.createElement('span');
      s.classList.add('radio-option');
      s.textContent = n;
      toolOpts.appendChild(s);

      const d = document.createElement('input');
      d.classList.add(`skin-${n}`);
      d.type = 'checkbox';
      d.id = `skin-${n}`;
      d.value = n;
      d.checked = true;

      d.addEventListener('click', async () => {
        await this.#update();
        this.spriteEditor.grid.draw();
      });

      toolOpts.appendChild(d);
    });

    return toolOpts;
  }

  enabled() {
    super.enabled();
    this.#toggleOnionSkin();
    setTimeout(() => {
      this.spriteEditor.grid.refreshGrid();
    }, 0);
    if (!this.#skinning)
      this.disabled();
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events from the grid
    editor.addHandler(this, 'preDraw', async () => { await this.#update(); });
  }

  //--------------------------------

  #toggleOnionSkin() {
    this.#skinning = !this.#skinning;
    if (this.#skinning) 
      this.spriteEditor.grid.onionSkin = this.spriteEditor.organizer.currentFrame;
    else  {
      this.element.remove();
      this.spriteEditor.grid.onionSkin = null;
    } 
  }

  async #update() {
    if (!this.#skinning) {
      await this.spriteEditor.grid.setPreviousOnionSkin(null);
      await this.spriteEditor.grid.setNextOnionSkin(null);
      return;
    }

    const showPrevious = document.getElementById('skin-Previous');
    const showNext = document.getElementById('skin-Next');

    const frames = this.spriteEditor.organizer.frames;
    const idx = frames.indexOf(this.spriteEditor.organizer.currentFrame);

    let prevFrame = null, nextFrame = null;
    if (idx > 0)
      prevFrame = frames[idx - 1];

    if (idx < frames.length - 1)
      nextFrame = frames[idx + 1];

    if ((showPrevious && showPrevious.checked) && prevFrame && prevFrame.workspaceImage)
      await this.spriteEditor.grid.setPreviousOnionSkin(prevFrame.workspaceImage);
    else 
      await this.spriteEditor.grid.setPreviousOnionSkin(null);

    if ((showNext && showNext.checked) && nextFrame && nextFrame.workspaceImage)
      await this.spriteEditor.grid.setNextOnionSkin(nextFrame.workspaceImage);
    else
      await this.spriteEditor.grid.setNextOnionSkin(null);
  }
}

class DropperTool extends DefaultToolbarButton {
  #color = null;
  #dropperSize = 1;
  #blendAmount = 1.0;

  constructor() {
    super('ColorDropper', 'Select colors');
  }
  
  get icon() {
    return super.icon + 'color-dropper.png';
  }

  get options() {
    return {
      hotkey: 'C'
    };
  }

  get toolOptions() {
    const toolOpts = super.toolOptions;
    
    // dropper size
    const dirEl = document.createElement('div');
    dirEl.classList.add('section-title','sub');
    dirEl.textContent = 'Dropper Size';
    toolOpts.appendChild(dirEl);

    // add paintbrush types and sizes
    ['1','3','5','7'].forEach((n, i) => {
      const d = document.createElement('img');
      d.classList.add('paint-size',`size-${n}`);
      if (n === '1')
        d.classList.add('selected');
      d.src = `/sprite_editor/img/tools/p_${i + 1}.png`;
      d.width = 32;
      d.height = 32;
      d.title = `${n} x ${n}`;

      d.addEventListener('click', () => {
        this.setDropperSize(n);
      });

      toolOpts.appendChild(d);
    });

    // strength of blending
    const bOpts = document.createElement('div');
    bOpts.classList.add('section-title','sub');
    bOpts.textContent = 'Strength';
    toolOpts.appendChild(bOpts);

    const amt = document.createElement('input');
    amt.type = 'range';
    amt.name = 'dropper-effect-amount';
    amt.min = 0.1;
    amt.max = 1.0;
    amt.step = 0.01;
    amt.value = this.#blendAmount;
    toolOpts.appendChild(amt);

    amt.addEventListener('input', (e) => { this.#blendAmount = e.target.value; });
    amt.addEventListener('change', (e) => { this.spriteEditor.saveSetting('dropperBlendAmount', e.target.value); });
    return toolOpts;
  }

  loadSettings(settings) {
    this.setDropperSize(settings.dropperSize, true);
    this.#dropperSize = settings.dropperSize;
    this.#blendAmount = settings.dropperBlendAmount;
  }

  activate(editor, bar) {
    super.activate(editor, bar);

    // register to handle events from the grid
    editor.addHandler(this, 'mouseDown', (button, x, y) => this.getCellColor(button, x, y));
  }

  enabled() {
    super.enabled();
    this.spriteEditor.grid.cursorVisible = true;
    
    if (this.spriteEditor.settings.dropperSize)
      this.setDropperSize(this.spriteEditor.settings.dropperSize);
    if (this.spriteEditor.settings.dropperBlendAmount)
      this.#blendAmount = this.spriteEditor.settings.dropperBlendAmount;

  }

  //--------------------------------

  setDropperSize(size, init = false) {
    size = parseInt(size);
    this.#dropperSize = size;
    this.spriteEditor.grid.brushSize = size;
    if (!init)
      this.spriteEditor.saveSetting('dropperSize', this.#dropperSize);
    const toolOpts = document.getElementById('toolOptsContainer');
    let sel = toolOpts.querySelectorAll('img.selected');
    if (sel.length > 0) 
      sel.forEach(e => e.classList.remove('selected'));
    sel = toolOpts.querySelector(`img.paint-size.size-${size}`);
    if (sel) 
      sel.classList.add('selected');
  }

  getCellColor(button, x, y) {
    if (button === 'left') {
      this.spriteEditor.grid.action = Grid.ACTIONS.selecting;

      const cellColor = this.spriteEditor.grid.getCellColor(x, y);
      if (this.#dropperSize > 1 || cellColor !== -1 ) {
        const backgroundChannels = ColorUtil.extractColorChannels(this.spriteEditor.backgroundColor);
        const cellChannels = cellColor === -1 ? backgroundChannels : ColorUtil.extractColorChannels(cellColor);

        let selection;
        if (this.#dropperSize === 1)
          selection = [cellChannels];
        else {
          selection = new Array(Math.pow(this.#dropperSize, 2)).fill(null);
          let half = Math.floor(this.#dropperSize / 2);
          let i = 0;
          for (let xp = x - half; xp <= x + half; xp++)
            for (let yp = y - half; yp <= y + half; yp++)
              selection[i++] = ColorUtil.extractColorChannels(this.spriteEditor.grid.getCellColor(xp, yp));
        }

        const toolOpts = document.getElementById('toolOptsContainer');
        const factor = parseFloat(toolOpts.querySelector('input[name=dropper-effect-amount]').value);

        // average all of the cells and apply the factor
        if (this.#dropperSize === 1) {
          const blend = selection[0].map(e => e * factor);
          this.spriteEditor.setFgColor(`rgba(${blend[0]},${blend[1]},${blend[2]},${blend[3] > 1 ? blend[3] / 255 : blend[3]})`);
        } else {
          const summedColor = selection.reduce((acc, val) => {
            if (val === -1)
              return acc;

            return acc.map((ch, i) => {
              return ch + val[i];
            });
          }, cellChannels);

          const averagedColor = summedColor.map(ch => Math.floor((ch / Math.max(1, (selection.length - 1)) * factor)));
          const blendedAverage = `rgba(${averagedColor[0]},${averagedColor[1]},${averagedColor[2]},${averagedColor[3] > 1 ? (averagedColor[3] / 255).toFixed(1) : averagedColor[3]})`;
          this.spriteEditor.setFgColor(blendedAverage);
        }
      }
    }

    this.spriteEditor.grid.action = Grid.ACTIONS.none;
  }
}

const mainButtons = () => {
  // Load the buttons into the editor toolbar
  const selectedButton = new PaintTool();
  Plugins.getInstance().addButtons(
    new LoadSpriteTool(), new SaveSpriteTool(), new ClearGridTool(), 
        { spacer: 20 },
        new SelectTool(), new UndoTool(), new RedoTool(), 
        { spacer: 20 },
        new DropperTool(), selectedButton, new EraseTool(), new FillTool(), 
        { spacer: 15 },
        new ShiftTool(), new FlipTool(), new RotateTool(),
        { spacer: 15 },
        new ZoomInTool(), new ZoomOutTool(),
        { spacer: 15 },
        new OnionSkinTool()
  );

  // enable painting
  Plugins.getInstance().enableButton(selectedButton);
};

export default mainButtons;