// The editor grid
import Grid from './Grid.js';

/* --- Default Buttons Added to the toolbar --- */
import DefaultToolbarButton from '../toolbar/DefaultToolbarButton.js';

export default class Plugins {
  static #instance;

  #editor;

  #enabledButton;

  #appPlugins = new Map();
  #toolbarButtons = new Map();
  #organizerButtons = new Map();
  #hotkeys = [];

  static getInstance() {
    return Plugins.#instance;
  }

  constructor(spriteEditor) {
    this.#editor = spriteEditor;
    Plugins.#instance = this;
  }

  get spriteEditor() {
    return this.#editor;
  }

  get pluginToolbar() {
    return document.getElementById('editor-toolbar');
  }

  get organizerToolbar() {
    return document.getElementById('organizer-toolbar');
  }

  get currentButtonEnabled() {
    return this.#enabledButton;
  }

  //-----------------------------------------------------------
  // Sprite Editor Plugin System
  //-----------------------------------------------------------

  /**
   * Add a set of plugins to the SpriteEditor
   * @param  {...any} plugins - The plugins to add
   */
  addAppPlugins(...plugins) {
    plugins.forEach(plugin => this.addAppPlugin(plugin));
  }

  /**
   * Add a single plugin to the SpriteEditor
   * @param  {any} plugin - The plugin to add
   */
  addAppPlugin(plugin) {
    this.#appPlugins.set(plugin.name, plugin);
    plugin.load(this.spriteEditor);
  }

  /**
   * Add a set of buttons to the SpriteEditor
   * @param  {...any} buttons - The buttons to add
   */
  addButtons(...buttons) {
    buttons.forEach(button => this.addButton(button));
  }

  /**
   * Add a set of button plugins to the Organizer
   * @param  {...any} buttons - The buttons to add
   */
  addOrganizerButtons(...buttons) {
    buttons.forEach(button => this.addOrganizerButton(button));
  }

  /**
   * Add a single button to the SpriteEditor
   * @param  {any} plugin - The button to add
   */
  addButton(button) {
    if (button && !button.spacer) {
      this.#toolbarButtons.set(button.name, button);
      button.activate(this.spriteEditor, this.pluginToolbar);
    } else {
      const spc = document.createElement('div');
      spc.classList.add('spacer', `width-${button.spacer}`);
      this.pluginToolbar.appendChild(spc);
    }
  }

  /**
   * Add a single button to the Organizer
   * @param  {any} plugin - The button to add
   */
  addOrganizerButton(button) {
    if (button && !button.spacer) {
      this.#organizerButtons.set(button.name, button);
      button.activate(this.spriteEditor, this.organizerToolbar);
    } else {
      const spc = document.createElement('div');
      spc.classList.add('spacer', 'short', `width-${button.spacer}`);
      this.organizerToolbar.appendChild(spc);
    }
  }

  /**
   * Get a plugin by name
   * @param {String} pluginName - The plugin name
   * @returns 
   */
  getPlugin(pluginName) {
    return this.#appPlugins.get(pluginName);
  }

  /**
   * Get a toolbar button by name
   * @param {String} buttonName - The button name
   * @returns 
   */
  getButton(buttonName) {
    return this.#toolbarButtons.get(buttonName);
  }

  /**
   * Get an organizer toolbar button by name
   * @param {String} buttonName - The button name
   * @returns 
   */
  getOrganizerButton(buttonName) {
    return this.#organizerButtons.get(buttonName);
  }

  /**
   * Enables a button when selected or the hotkey is pressed
   * @param {DefaultToolbarButton} button - The toolbar button
   * @returns {boolean} `true` to prevent a default event handler from firing
   */
  enableButton(button) {
    if (!button.options.momentary) {
      // if the plugin should stay on, replace the previous plugin
      this.#enabledButton?.disabled();
      this.#enabledButton = button;
    }

    // only change action when not "none"
    if (button.action !== Grid.ACTIONS.none)
      this.grid.action = button.action;

    const toolOpts = button.toolOptions;
    if (toolOpts && !button.options.momentary || button.options.latch) {
      const toc = document.getElementById('toolOptsContainer');
      if (!button.options.latch)
        toc.innerHTML = '';
      toc.appendChild(toolOpts);
    }

    return !!button.enabled();
  }

  /**
   * 
   * @param {Function} handler - The function to handle the hotkey
   */
  addHotkey(handler) {
    this.#hotkeys.push(handler);
  }

  /**
   * Trigger any hotkeys when a key is pressed
   * @param {Event} e - The event that triggered the hotkey
   */
  triggerHotkeys(e) {
    if (this.spriteEditor.isEditingText) return;

    let preventDefaultEvents = false;
    
    this.#hotkeys.forEach(hkHandler => {
      preventDefaultEvents |= hkHandler(e);
    });

    if (preventDefaultEvents)
      e.preventDefault();
  }
}