import Grid from '../app/Grid.js';

export default class DefaultToolbarButton {
  #name;
  #description;
  
  #loaded = false;
  #enabled = false;
  #editor;
  #button;

  #selection = null;

  constructor(name = 'Default Button', description = 'This is the default toolbar button') {
    this.#name = name;
    this.#description = description;
  }

  /**
   * Adds the button to the toolbar and wires the event
   */
  #addToToolbar(bar) {
    this.#button = document.createElement('button');
    this.#button.classList.add('icon-btn');
    this.#button.title = `${this.description}${this.options.hotkey ? '\n(Shortcut: ' + this.options.hotkey + ')' : ''}`;
    const img = document.createElement('img');
    img.src=`${this.icon}`;
    img.alt=`${this.name}`; 
    img.width='24';
    img.height='24';
    this.#button.appendChild(img);
    this.#button.addEventListener('click', () => {
      this.spriteEditor.plugins.enableButton(this);
    });
    
    this.#setHotkey();
    bar.appendChild(this.#button);
  }

  /**
   * Returns the name of the button
   * @returns {String}
   */
  get name() {
    return this.#name;
  }

  /**
   * Returns the description of the button
   * @return {String}
   */
  get description() {
    return this.#description;
  }

  /**
   * Returns the name of the icon for the button
   * @return {String}
   */
  get icon() {
    return '/sprite_editor/img/icons/';
  }

  /**
   * The action the button will perform when enabled
   * @return {Grid.ACTIONS} - The action to be performed
   */
  get action() {
    return Grid.ACTIONS.none;
  }

  /**
   * Returns `true` if the button was loaded
   */
  get isLoaded() {
    return this.#loaded;
  }

  /**
   * Returns the `SpriteEditor` instance associated with the button
   * @returns {SpriteEditor}
   */
  get spriteEditor() {
    return this.#editor;
  }

  /**
   * The button in the toolbar
   * @returns {HTMLButtonElement}
   */
  get toolbarButton() {
    return this.#button;
  }

  /**
   * Returns `true` if the button is enabled
   * @returns {boolean}
   */
  get isEnabled() {
    return this.#enabled;
  }

  /**
   * Returns the currently selected region, or `null` if nothing is selected.
   * @returns {Object|null} An object with `topLeft`, `bottomRight`, `selection` - a 1d array of color values
   */
  get selection() {
    return this.#selection;
  }

  /**
   * Determine if the position is in the selection.
   * @param {number} x - X position
   * @param {number} y - Y position
   * @returns {boolean} `true` if the position is in the selection
   */
  inSelection(x, y) {
    if (this.#selection === null) return true; // nothing selected, always true

    const tl = this.#selection.topLeft;
    const br = this.#selection.bottomRight;

    return (x >= tl[0] && x <= br[0] && y >= tl[1] && y <= br[1]);
  }

  /**
   * Returns an object with options to configure the behavior of SpriteEditor
   * and Grid.
   * @returns {Object}
   */
  get options() {
    return {};
  }

  /**
   * Generates a dynamic display to gather inputs or
   * set options for the currently selected tool.
   * @returns {HTMLElement} The container element
   */
  get toolOptions() {
    const toolOpts = document.createElement('div');
    toolOpts.classList.add('tool-options');
    return toolOpts;
  }

  #setHotkey() {
    const NONE = 0, CONTROL = 1, ALT = CONTROL << 1, SHIFT = CONTROL << 2, META = CONTROL << 3;
    const control = ['ctrl','control','ctl'], alt = ['alt','alternate','option','opt'], shift = ['shift', 'shft'], spacebar = ['spacebar','bar','spcbar'], enter = ['enter','return','rtn','ent'];
    if (this.options.hotkey) {
      const parts = this.options.hotkey.toLowerCase().split('+');
      let modifier = NONE, key;
      parts.forEach(part => {
        if (control.includes(part))
          modifier |= CONTROL;
        else
        if (shift.includes(part))
          modifier |= SHIFT;
        else
        if (alt.includes(part))
          modifier |= ALT;
        else
        if (spacebar.includes(part))
          key = ' ';
        else
        if (enter.includes(part))
          key = 'enter';
        else
          if (!key && /[a-z1-9\[\]\\;',./`]/.test(part)) key = part;
      });

      const $name = this.name;
      this.spriteEditor.plugins.addHotkey((e) => {
        let activate = key && key === e.key.toLowerCase(), mod = 0, prevent = false;
        if (e.ctrlKey) mod += CONTROL;
        if (e.altKey) mod += ALT;
        if (e.shiftKey) mod += SHIFT;

        if (activate && mod === modifier) {
          let btn = this.spriteEditor.plugins.getButton($name)
          if (!btn)
            btn = this.spriteEditor.plugins.getOrganizerButton($name);
          prevent = this.spriteEditor.plugins.enableButton(btn);
        }
        
        return prevent;
      });
    }
  }

  /**
   * Activate the toolbar button and add it to the toolbar
   * @param {SpriteEditor} editor - The sprite editor that owns the toolbar
   */
  activate(editor, bar) {
    this.#loaded = true;
    this.#editor = editor;

    editor.addHandler(this, 'selection', (topLeft, bottomRight, selection) => {
      const tl = [topLeft[0], topLeft[1]], br = [bottomRight[0], bottomRight[1]];
      const cells = this.toCells((br[0] + 1) - tl[0], (br[1] + 1) - tl[1], selection);
      this.#selection = {
        topLeft: topLeft,
        bottomRight: bottomRight,
        width: bottomRight[0] - topLeft[0],
        height: bottomRight[1] - topLeft [1],
        copy: selection,
        cells: cells
      };
    });
    editor.addHandler(this, 'clearSelection', () => {
      this.#selection = null;
    });

    editor.addHandler(this, 'loadSettings', settings => this.loadSettings(settings));

    this.#addToToolbar(bar);
  }

  /**
   * Called when the plugin is enabled (selected in the toolbar). For momentary keys, it is
   * sometimes necessary to prevent default event handling in the browser. Return `true` from
   * the method to prevent default browser event handlers.
   * @returns {boolean} `true` if a default event handler tied to the hotkey should be prevented
   */
  enabled() {
    this.spriteEditor.grid.cursorVisible = false;
    this.#button.classList.add('enabled');
    this.#enabled = true;
  }

  /**
   * Called when the toolbar button is no longer the selected one.
   */
  disabled() {
    this.#button.classList.remove('enabled');
    this.#enabled = false;
  }

  toCells(width, height, selection) {
    let cells = Array.from({ length: height }, () =>
      new Array(width).fill(-1)
    );
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        cells[y][x] = selection[y * width + x];
      }
    }
    return cells;
  }

  toSelection(width, height, cells) {
    let selection = new Array(width * height).fill(-1);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        selection[y * width + x] = cells[y][x];
      }
    }
    return selection;
  }

  /**
   * Called when the plug-in is loaded to configure the
   * tool for first use.
   * @param {Object} settings - The workspace settings
   */
  loadSettings(settings) {
  }

  saveSettings() {
    // about to save settings, get them updated...
  }
}