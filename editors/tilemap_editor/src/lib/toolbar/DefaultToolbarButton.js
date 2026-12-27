
export default class DefaultToolbarButton {
  #name;
  #description;

  #loaded = false;
  #enabled = false;
  #editor;
  #button;
  #el = null;

  #selection = null;

  constructor(name = 'Default Button', description = 'Default toolbar button does nothing') {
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
    this.#button.addEventListener('click', async () => {
      await this.tileMapEditor.pluginManager.enableButton(this);
    });

    this.#setHotkey('hotkey');
    if (this.options.secondaryHotkey)
      this.#setHotkey(this.options.secondaryHotkey);

    bar.appendChild(this.#button);
  }

  get element() {
    return this.#el;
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
    return '/editors/tilemap_editor/img/icons/';
  }

  /**
   * Returns `true` if the button was loaded
   */
  get isLoaded() {
    return this.#loaded;
  }

  /**
   * Returns the `TilemapEditor` instance associated with the button
   * @returns {TilemapEditor}
   */
  get tileMapEditor() {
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
    return this.tileMapEditor.gridSelection;
  }

  /**
   * Determine if the position is in the selection.
   * @param {number} x - X position
   * @param {number} y - Y position
   * @returns {boolean} `true` if the position is in the selection
   */
  inSelection(x, y) {
    if (this.tileMapEditor.gridSelection === null) return true; // nothing selected, always true

    const tl = this.tileMapEditor.gridSelection.topLeft;
    const br = this.tileMapEditor.gridSelection.bottomRight;

    return (x >= tl[0] && x <= br[0] && y >= tl[1] && y <= br[1]);
  }

  /**
   * Returns an object with options to configure the behavior of TilemapEditor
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
    if (!this.#el) {
      this.#el = document.createElement('div');
      this.#el.classList.add('tool-options');
    }
    this.#el.innerHTML = '';
    return this.#el;
  }

  #setHotkey(which) {
    const NONE = 0, CONTROL = 1, ALT = CONTROL << 1, SHIFT = CONTROL << 2, META = CONTROL << 3;
    const control = ['ctrl','control','ctl'], alt = ['alt','alternate','option','opt'], shift = ['shift', 'shft'], spacebar = ['spacebar','bar','spcbar'], enter = ['enter','return','rtn','ent'];
    if (this.options[which]) {
      const parts = this.options[which].toLowerCase().split('+');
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
      this.tileMapEditor.pluginManager.addHotkey((e) => {
        let activate = key && key === e.key.toLowerCase(), mod = 0, prevent = false;
        if (e.ctrlKey) mod += CONTROL;
        if (e.altKey) mod += ALT;
        if (e.shiftKey) mod += SHIFT;

        if (activate && mod === modifier) {
          let btn = this.tileMapEditor.pluginManager.getButton($name)
          if (which === 'hotkey')
            prevent = this.tileMapEditor.pluginManager.enableButton(btn);
          else
            prevent = this.tileMapEditor.pluginManager.secondaryHotkey(btn);
        }

        return prevent;
      });
    }
  }

  /**
   * Activate the toolbar button and add it to the toolbar
   * @param {TilemapEditor} editor - The tile map editor that owns the toolbar
   */
  activate(editor, bar) {
    this.#loaded = true;
    this.#editor = editor;

    editor.addHandler(this, 'loadSettings', settings => this.loadSettings(settings));

    this.#addToToolbar(bar);
  }

  /**
   * Called when the plugin is enabled (selected in the toolbar). For momentary keys, it is
   * sometimes necessary to prevent default event handling in the browser. Return `true` from
   * the method to prevent default browser event handlers.
   * @returns {boolean} `true` if a default event handler tied to the hotkey should be prevented
   */
  async enabled() {
    //this.tileMapEditor.grid.cursorVisible = false;
    this.#button.classList.add('enabled');
    this.#enabled = true;
  }

  secondHotkeyPressed() {
  }

  /**
   * Called when the toolbar button is no longer the selected one.
   */
  disabled() {
    //this.tileMapEditor.grid.cursorVisible = false;
    this.#button.classList.remove('enabled');
    this.#enabled = false;
  }

  /**
   * Called when the plug-in is loaded to configure the
   * tool for first use.
   * @param {Object} settings - The workspace settings
   */
  loadSettings(settings) {
  }
}