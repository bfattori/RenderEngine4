
import Grid from './Grid.js';

import DefaultToolbarButton from '../toolbar/DefaultToolbarButton.js';
import { DefaultPaint, DefaultErase, DefaultUndo, DefaultRedo, DefaultFill, DefaultSelect,
  DefaultFlip, DefaultShift, DefaultRotate, DefaultSaveSprite, DefaultLoadSprite, DefaultZoomIn, 
  DefaultZoomOut, DefaultClearGrid, DefaultOnionSkin } from '../toolbar/MainButtons.js';
import { DefaultAddFrame, DefaultDelete, DefaultCopy, DefaultGroupFrames } from '../toolbar/ScrubberButtons.js';

export default class Plugins {
  #editor;

  #enabledButton;

  #appPlugins = new Map();
  #toolbarButtons = new Map();
  #animationButtons = new Map();
  #hotkeys = [];

  constructor(spriteEditor) {
    this.#editor = spriteEditor;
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

  loadDefaults() {
    // add the default buttons
    const selectedButton = new DefaultPaint();
    this.addButtons(new DefaultLoadSprite(), new DefaultSaveSprite(), new DefaultClearGrid(), 
      { spacer: 20 },
      new DefaultSelect(), new DefaultUndo(), new DefaultRedo(), 
      { spacer: 20 },
      selectedButton, new DefaultErase(), new DefaultFill(), 
      { spacer: 15 },
      new DefaultShift(), new DefaultFlip(), new DefaultRotate(),
      { spacer: 15 },
      new DefaultZoomIn(), new DefaultZoomOut(),
      { spacer: 15 },
      new DefaultOnionSkin()
    );

    // add animation buttons
    this.addAnimationButtons(new DefaultAddFrame(), new DefaultCopy(), new DefaultDelete(),
      { spacer: 10 },
      new DefaultGroupFrames());

    this.enableButton(selectedButton);
  }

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
    plugin.activate(this.spriteEditor);
  }

  /**
   * Add a set of buttons to the SpriteEditor
   * @param  {...any} buttons - The buttons to add
   */
  addButtons(...buttons) {
    buttons.forEach(button => this.addButton(button));
  }

  /**
   * Add a set of button plugins to the Scrubber
   * @param  {...any} buttons - The buttons to add
   */
  addAnimationButtons(...buttons) {
    buttons.forEach(button => this.addAnimationButton(button));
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
   * Add a single button to the Scrubber
   * @param  {any} plugin - The button to add
   */
  addAnimationButton(button) {
    if (button && !button.spacer) {
      this.#animationButtons.set(button.name, button);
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
   * Get a scrubber toolbar button by name
   * @param {String} buttonName - The button name
   * @returns 
   */
  getAnimationButton(buttonName) {
    return this.#animationButtons.get(buttonName);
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

    const preventDefault = button.enabled();
    const toolOpts = button.toolOptions;
    if (toolOpts && !button.options.momentary) {
      const toc = document.getElementById('toolOptsContainer');
      toc.innerHTML = '';
      toc.appendChild(toolOpts);
    }

    return !!preventDefault;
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