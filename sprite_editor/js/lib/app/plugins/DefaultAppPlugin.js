

export default class DefaultAppPlugin {
  #name;
  #description;

  #loaded = false;
  #spriteEditor = null;
  #active = false;

  constructor(name = 'Default Plugin', description = 'Default plugin does nothing') {
    this.#name = name;
    this.#description = description;
  }

  /**
   * Returns the name of the plugin
   * @return {String} The plugin name
   */
  get name() {
    return this.#name;
  }

  /**
   * Returns the description of the plugin
   * @return {String} The plugin description
   */
  get description() {
    return this.#description;
  }

  get isLoaded() {
    return this.#loaded;
  }

  get spriteEditor() {
    return this.#spriteEditor;
  }

  get isActive() {
    return this.#active;
  }

  get selection() {
    return this.spriteEditor?.gridSelection;
  }

  /**
   * Returns an object with options to configure the behavior of the
   * plugin with SpriteEditor.
   * 
   * | Option  | Description  |
   * |---------|--------------|
   * | `active`  | Whether the plugin is active or not  |
   * | `hotkey`  | The hotkey that activates the plugin  |
   * | `onStartup`  | _Optional:_ This method is called when the plugin is loaded  |
   *
   * @returns {Object} The options
   */
  get options() {
    return {};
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
          let plugin = this.spriteEditor.plugins.getPlugin($name)
          plugin.activate();
        }
      });
    }
  }

  /**
   * Called when the plugin is loaded into the sprite editor.
   * @param {SpriteEditor} editor - The sprite editor instance
   */
  load(editor) {
    this.#loaded = true;
    this.#spriteEditor = editor;

    editor.addHandler(this, 'loadSettings', settings => this.loadSettings(settings));
    if (this.options.hotkey)
      this.#setHotkey();
    
    if (this.options.onStartup && typeof this.options.onStartup === 'function')
      this.options.onStartup();
  }

  /**
   * Called when the workspace settings are loaded
   * @param {Object} settings - Workspace settings
   */
  loadSettings(settings) {
  }

  /**
   * Activate the plugin. Plugins with hotkeys will be activated when the
   * hotkey is pressed.
   */
  activate() {
    this.#active = true;
  }

  /**
   * Deactivate the plugin.
   */
  deactivate() {
    this.#active = false;  
  }
}