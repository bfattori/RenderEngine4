import TileMapEditor from '../TileMapEditor.js';

export default class Editor {
  #window;
  #mapEditor;
  #config = {};

  constructor() {
    this.#mapEditor = TileMapEditor.getInstance();
  }

  get id() {
    return null;
  }

  get tileMapEditor() {
    return this.#mapEditor;
  }

  get contentLocation() {
    return null
  }

  set window(window) {
    this.#window = window;
  }

  get window() {
    return this.#window;
  }

  set configuration(config) {
    this.#config = config;
  }

  get configuration() {
    return this.#config;
  }

  init(editor) {}

  openEditor() {
    this.activate(this.#mapEditor.settings);
  }

  byId(id) {
    return document.getElementById(id);
  }

  close() {
    this.#window.close();
  }

  minimize() {
    this.#window.minimize();
  }

  restore() {
    this.#window.restore();
  }

  activate(settings) {}
}