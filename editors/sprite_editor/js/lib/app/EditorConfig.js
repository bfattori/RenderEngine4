
export default class EditorConfig {
  static AUTOSAVE_INTERVAL = 5; // seconds
  
  static DEFAULT_SETTINGS = {
    loadWorkspaceOnStartup: false,
    showGridLines: true,
    loadOnStartup: true,
    gridX: 32,
    gridY: 32,
    brushSize: 1,
    eraseSize: 1,
    autoSave: true,
    autosaveInterval: EditorConfig.AUTOSAVE_INTERVAL,
    dropperSize: 1,
    dropperBlendAmount: 1.0
  };

  static DB_NAME = 're4SpriteEditor';
  static DB_VERSION = 6;

  static STORAGE_OBJ = 'workspace';
  static PRIMARY_KEY = 'type';
  static OBJ_INDEX = 'typeIdx';

  static TYPE_SETTINGS = 'settings';
  static TYPE_CONFIG = 'config';
  
  #settingsEl = null;
  #editor = null;
  #db = null;
  #settings;
  #init = true;
  
  constructor(editor) {
    this.#editor = editor;
    const dbOpen = window.indexedDB.open(EditorConfig.DB_NAME, EditorConfig.DB_VERSION);
    dbOpen.onsuccess = (e) => {
      //console.info('opened DB successfully');
      this.#db = dbOpen.result;
      this.#editor.dbReady();
    }

    dbOpen.onupgradeneeded = (e) => this.#createStorage(e);
    dbOpen.onerror = (e) => console.error(`[DB-ERROR] ${e.target.error}`, e.target);

    this.#settingsEl = document.getElementById('settings');
    this.#wireUI();
  }

  get spriteEditor() {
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
            const blob = new Blob([JSON.stringify(this.#collectWorkspace(), null, 2)], { type: 'application/json' });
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
        let workspaceConfig = structuredClone(workspace.result);
        delete workspaceConfig[EditorConfig.PRIMARY_KEY];

        this.#restoreFromWorkspace(workspaceConfig);
        res(workspaceConfig); 
      }
      workspace.onerror = (e) => rej(e);
    });
  }

  async saveWorkspace() {
    const data = {
      type: EditorConfig.TYPE_CONFIG,
      ... this.#collectWorkspace()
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

  #collectWorkspace() {
    const grid = this.spriteEditor.grid;
    const org = this.spriteEditor.organizer;

    return {
      gridContent: grid.saveWorkspace(),
      frameOrganizer: org.saveWorkspace(),
      palette: this.spriteEditor.paletteColors
    };
  }

  #wireUI() {
    const inputs = [];
    this.#settingsEl.querySelectorAll('input').forEach(input => inputs.push(input));
    this.#settingsEl.querySelectorAll('button').forEach(input => inputs.push(input));

    document.getElementById('load-workspace').addEventListener('change', async (e) => { await this.#importWorkspace(e); });

    const $this = this;
    inputs.forEach(input => {
      const name = input.name.split('-')[1];
      if (input instanceof HTMLButtonElement)
        // buttons call methods
        input.addEventListener('click', (e) => {
          if (!this.isInitializing)
            $this.doSettings(name)();
        });
      else {
        // inputs can either trigger a method or save the value by name to the workspace settings
        input.addEventListener('change', (e) => {
          if (!$this.isInitializing) {
            const fn = $this.doSettings(name);
            if (fn)
              fn(e.target);
            else {
              $this.spriteEditor.saveSetting(name, ['checkbox'].includes(e.target.type) ? e.target.checked : e.target.value);
              $this.saveWorkspace();
            }
          }
        });
      }
    });
  }

  async #importWorkspace(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const wsTemp = await file.text();
      const workspace = JSON.parse(wsTemp);

      // convert layer images back into ImageData
      workspace.frameOrganizer.track.forEach(item => {
        if (item.type === 1) {
          // frame
          item.layers = item.layers.map(layer => {
            const output = new ImageData(item.width, item.height);
            Object.keys(layer.image.data).forEach((e, i) => output.data[i] = layer.image.data[e]);
            layer.image = output;
            return layer;
          });
        } else if (item.type === 2) {
          // frame group
          item.frames.forEach(frame => {
            frame.layers = frame.layers.map(layer => {
              const output = new ImageData(frame.width, frame.height);
              Object.keys(layer.image.data).forEach((e, i) => output.data[i] = layer.image.data[e]);
              layer.image = output;
              return layer;
            });
          })
        }
      })

      this.spriteEditor.restoreWorkspace(workspace)

    } catch (err) {
      console.error('Failed to load Workspace:', err);
    } finally {
      e.target.value = '';
    }
  }

  #restoreFromWorkspace() {
    Object.keys(settings).forEach(key => {
      const input = this.#settingsEl.querySelector(`input[name='s-${key}']`);
      if (input) {
        if (input.type === 'checkbox') 
          input.checked = settings[key];
        else
          input.value = settings[key];
      }
    });
  }

  #resetWorkspace() {
    const grid = this.spriteEditor.grid;
    const org = this.spriteEditor.organizer;

    org.track.length = 0;
    org.update();
    grid.clear(false);
    this.saveWorkspace();
  }
}