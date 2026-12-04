import Grid from '../../Grid.js';

export default class DefaultToolbarButton {
  #name;
  #description;
  
  #loaded = false;
  #enabled = false;
  #editor;
  #button;
  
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
   * Returns an object with options to configure the behavior of SpriteEditor
   * and Grid.
   * @returns {Object}
   */
  get options() {
    return {};
  }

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
        let activate = key && key === e.key.toLowerCase(), mod = 0;
        if (e.ctrlKey) mod += CONTROL;
        if (e.altKey) mod += ALT;
        if (e.shiftKey) mod += SHIFT;

        if (activate && mod === modifier) {
          let btn = this.spriteEditor.plugins.getButton($name)
          if (!btn)
            btn = this.spriteEditor.plugins.getAnimationButton($name);
          this.spriteEditor.plugins.enableButton(btn);
        }
        
        return activate;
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
    this.#addToToolbar(bar);
  }

  /**
   * Called when the plugin is enabled (selected in the toolbar)
   */
  enabled() {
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
}