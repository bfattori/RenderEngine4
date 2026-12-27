// The editor grid
import MapEditor from './MapEditor.js';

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

  constructor(tileMapEditor) {
    this.#editor = tileMapEditor;
    Plugins.#instance = this;
  }

  get tileMapEditor() {
    return this.#editor;
  }

  get pluginToolbar() {
    return document.getElementById('toolbar');
  }

  get currentButtonEnabled() {
    return this.#enabledButton;
  }

  //-----------------------------------------------------------
  // Sprite Editor Plugin System
  //-----------------------------------------------------------

  /**
   * Add a set of plugins to the TilemapEditor
   * @param  {...any} plugins - The plugins to add
   */
  addAppPlugins(...plugins) {
    plugins.forEach(plugin => this.addAppPlugin(plugin));
  }

  /**
   * Add a single plugin to the TilemapEditor
   * @param  {any} plugin - The plugin to add
   */
  addAppPlugin(plugin) {
    this.#appPlugins.set(plugin.name, plugin);
    plugin.load(this.tileMapEditor);
  }

  /**
   * Add a set of buttons to the TilemapEditor
   * @param  {...any} buttons - The buttons to add
   */
  addButtons(...buttons) {
    buttons.forEach(button => this.addButton(button));
  }

  /**
   * Add a single button to the TilemapEditor
   * @param  {any} plugin - The button to add
   */
  addButton(button) {
    if (button && !button.spacer) {
      this.#toolbarButtons.set(button.name, button);
      button.activate(this.tileMapEditor, this.pluginToolbar);
    } else {
      const spc = document.createElement('div');
      spc.classList.add('spacer', `width-${button.spacer}`);
      this.pluginToolbar.appendChild(spc);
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
   * Enables a button when selected or the hotkey is pressed
   * @param {DefaultToolbarButton} button - The toolbar button
   * @returns {boolean} `true` to prevent a default event handler from firing
   */
  async enableButton(button) {
    if (!button.options.momentary) {
      // if the plugin should stay on, replace the previous plugin
      this.#enabledButton?.disabled();
      this.#enabledButton = button;
    }

    const toolOpts = button.toolOptions;
    if (toolOpts && !button.options.momentary || button.options.latch) {
      const toc = document.getElementById('toolOptsContainer');
      if (!button.options.latch)
        toc.innerHTML = '';
      toc.appendChild(toolOpts);
    }

    return await !!button.enabled();
  }

  secondaryHotkey(button) {
    return !!button.secondaryHotkey();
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
    if (this.tileMapEditor.isEditingText) return;

    let preventDefaultEvents = false;

    this.#hotkeys.forEach(hkHandler => {
      preventDefaultEvents |= hkHandler(e);
    });

    if (preventDefaultEvents)
      e.preventDefault();
  }
}