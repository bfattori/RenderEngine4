
export default class EditorConfig {
  static AUTOSAVE_INTERVAL = 5; // seconds

  static DEFAULT_SETTINGS = {
    loadWorkspaceOnStartup: false,
    showGridLines: true,
    loadOnStartup: true,
    gridX: 32,
    gridY: 32,
    autoSave: true,
    autosaveInterval: EditorConfig.AUTOSAVE_INTERVAL
  };

  static DB_NAME = 're4TileMapEditor';
  static DB_VERSION = 1;

  static STORAGE_OBJ = 'workspace';
  static PRIMARY_KEY = 'type';
  static OBJ_INDEX = 'typeIdx';

  static TYPE_SETTINGS = 'settings';
  static TYPE_CONFIG = 'config';
  static TYPE_EXT_CONFIG = 'extConfig';

  #editor = null;
  #db = null;
  #settings;
  #init = true;

  constructor(editor) {
    this.#editor = editor;
    const dbOpen = window.indexedDB.open(EditorConfig.DB_NAME, EditorConfig.DB_VERSION);
    dbOpen.onsuccess = (e) => {
      this.#db = dbOpen.result;
      this.#editor.dbReady();
    }

    dbOpen.onupgradeneeded = (e) => this.#createStorage(e);
    dbOpen.onerror = (e) => console.error(`[DB-ERROR] ${e.target.error}`, e.target);
  }

  get tileMapEditor() {
    return this.#editor;
  }

  set initialized(state) {
    this.#init = !state;
  }

  get isInitializing() {
    return this.#init;
  }

  set settings(settings) {
    this.#settings = {... this.#settings, ...settings };
  }

  //----------------------------------------

  getSettings() {
    return this.#settings;
  }

  doSettings(name) {
    switch (name) {
      case 'exportWorkspace': return () => {
          const d = new Date();
          const fileName = `workspace-${d.getMonth()}${d.getDate()}${d.getFullYear()}.bak`;
          const file = window.prompt('Enter file name to export workspace to', fileName);
          if (file) {
            const blob = new Blob([JSON.stringify(this.tileMapEditor.mapEditor.saveWorkspace(), null, 2)], { type: 'application/json' });
            const data = URL.createObjectURL(blob, { type: 'application/json' });
            const a = document.createElement('a');
            a.href = data;
            a.download = file;
            a.click();
            setTimeout(() => { URL.revokeObjectURL(data); }, 100);
          }
        };
      case 'importWorkspace': return () => {
          const e = new MouseEvent('click', { bubbles: true });
          document.getElementById("load-workspace").dispatchEvent(e);
        };
      case 'resetWorkspace': return () => {
        if (window.confirm('Do you want to reset the Workspace? This action cannot be undone.'))
          if (window.confirm('One last time - are you absolutely sure?'))
            this.#resetWorkspace();
      };
    }
    return false;
  }

  //------------------------------------------
  // DBO methods

  async loadSettings() {
    return new Promise((res) => {
      const storage = this.#getTransaction('readonly').get(EditorConfig.TYPE_SETTINGS);
      storage.onsuccess = () => {
        if (storage.result) {
          let settings = structuredClone(storage.result);
          delete settings[EditorConfig.PRIMARY_KEY];
          this.#settings = settings;
        } else {
          // first run, or settings didn't exist
          this.#settings = structuredClone(EditorConfig.DEFAULT_SETTINGS);
        }
        res(this.#settings);
      }
      storage.onerror = (e) => {
        this.#settings = structuredClone(EditorConfig.DEFAULT_SETTINGS);
        res(this.#settings);
      }
    });
  }

  async saveSettings() {
    return new Promise((res, rej) => {
      const transaction = this.#getTransaction('readwrite');
      const data = {
        type: EditorConfig.TYPE_SETTINGS,
        ... this.#settings
      };
      const result = transaction.put(data);
      result.onsuccess = (e) => {
        res(e);
      };
      result.onerror = (e) => {
        rej(e);
      };
    })
  }

  async loadWorkspace() {
    return new Promise((res, rej) => {
      const workspace = this.#getTransaction('readonly').get(EditorConfig.TYPE_CONFIG);
      workspace.onsuccess = () => {
        if (workspace.result) {
          let workspaceConfig = structuredClone(workspace.result);
          delete workspaceConfig[EditorConfig.PRIMARY_KEY];
          res(workspaceConfig);
        } else {
          rej();
        }
      }
      workspace.onerror = (e) => rej(e);
    });
  }

  async saveWorkspace() {
    const data = {
      type: EditorConfig.TYPE_CONFIG,
      mapEditor: this.tileMapEditor.mapEditor.saveWorkspace()
    };

    if (this.#settings.autoSave)
       setTimeout(async () => await this.saveWorkspace(), (this.#settings.autosaveInterval * 1000));

    return new Promise((res, rej) => {
      const transaction = this.#getTransaction('readwrite');
      const result = transaction.put(data);
      result.onsuccess = (e) => {
        res(e);
      };
      result.onerror = (e) => {
        rej(e);
      };
    });
  }

  async storeExtConfig(id, config) {
    const data = {
      type: EditorConfig.TYPE_EXT_CONFIG
    };
    data[id] = config;
    return new Promise((res, rej) => {
      const transaction = this.#getTransaction('readwrite');
      const result = transaction.put(data);
      result.onsuccess = (e) => {
        res(e);
      };
      result.onerror = (e) => {
        rej(e);
      };
    });
  }

  async getExtConfig(id) {
    return new Promise((res, rej) => {
      const workspace = this.#getTransaction('readonly').get(EditorConfig.TYPE_EXT_CONFIG);
      workspace.onsuccess = () => {
        if (workspace.result) {
          let workspaceConfig = structuredClone(workspace.result);
          delete workspaceConfig[EditorConfig.PRIMARY_KEY];
          res(workspaceConfig[id]);
        } else {
          rej();
        }
      }
      workspace.onerror = (e) => rej(e);
    });
  }

  //-----------------------------------------------

  #createStorage(e) {
    try {
      const db = e.target.result;
      const workspace = db.createObjectStore(EditorConfig.STORAGE_OBJ, { keyPath: EditorConfig.PRIMARY_KEY });
      workspace.createIndex(EditorConfig.OBJ_INDEX, EditorConfig.PRIMARY_KEY, { unique: true });
    } catch (e) {
    }
  }

  #getTransaction(type = 'readwrite', store = EditorConfig.STORAGE_OBJ) {
    const transaction = this.#db.transaction([store], type);
    return transaction.objectStore(store);
  }

  async #importWorkspace(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const wsTemp = await file.text();
      const workspace = JSON.parse(wsTemp);

      this.tileMapEditor.restoreWorkspace(workspace)

    } catch (err) {
      console.error('Failed to load Workspace:', err);
    } finally {
      e.target.value = '';
    }
  }

  #resetWorkspace() {
    const mapEditor = this.tileMapEditor.mapEditor;
    const tileBrowser = this.tileMapEditor.tileBrowser;

    tileBrowser.empty();
    mapEditor.empty();
    this.saveWorkspace();
  }
}