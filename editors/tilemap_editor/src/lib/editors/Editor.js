import TileMapEditor from '../../TilemapEditor.js';

export default class Editor {
  #window;
  #mapEditor;

  constructor(editorWindow) {
    this.#window = editorWindow;
    this.#mapEditor = TileMapEditor.getInstance();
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

  initializeWindow() {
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