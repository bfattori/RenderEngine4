
export default class EditorConfig {
  static AUTOSAVE_INTERVAL = 5; // seconds
  
  #settingsEl = null;
  #editor = null;
  #db = null;
  #autoSaveInterval = EditorConfig.AUTOSAVE_INTERVAL;
  #doAutosave = true;

  #init = true;
  
  constructor(editor) {
    this.#editor = editor;
    const dbOpen = window.indexedDB.open('re4SpriteEditor', 6);
    dbOpen.onsuccess = (e) => {
      //console.info('opened DB successfully');
      this.#db = dbOpen.result;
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
    this.#init = state;
  }

  get isInitializing() {
    return this.#init;
  }

  #createStorage(e) {
    try {
      const db = e.target.result;
      const workspace = db.createObjectStore('workspace', { keyPath: "type" });
      workspace.createIndex("type", "type", { unique: true });
    } catch (e) {
    }
  }

  #getTransaction(type = 'readwrite', store = 'workspace') {
    const transaction = this.#db.transaction([store], type);
    return transaction.objectStore(store);
  }

  async loadWorkspace() {
    return new Promise((res, rej) => {
      const main = this.#getTransaction('readonly').get('main');
      main.onsuccess = () => { 
        //console.log('Workspace restored from storage');
        if (main.result && main.result.settings) {
          this.#restoreFromWorkspace(main.result.settings);
        }

        if (this.#doAutosave)
          setTimeout(async () => await this.saveWorkspace(), (this.#autoSaveInterval * 1000));

        res(main.result); 
        this.#init = false;
      }
      main.onerror = (e) => rej(e);
    });
  }

  #getWorkspace() {
    const grid = this.spriteEditor.grid;
    const org = this.spriteEditor.organizer;

    const organizer = {
      options: org.opts,
      track: []
    };

    org.track.forEach(item => {
      organizer.track.push(item.getSaveState());
    });

    return {
      type: 'main',
      gridContent: grid.contentArray,
      frameOrganizer: organizer,
      settings: this.spriteEditor.getSaveState(),
      palette: this.spriteEditor.paletteColors
    };
  }

  async saveWorkspace() {
    const data = this.#getWorkspace();
    if (this.#doAutosave)
      setTimeout(async () => await this.saveWorkspace(), (this.#autoSaveInterval * 1000));

    return new Promise((res, rej) => {
      const transaction = this.#getTransaction('readwrite');
      const result = transaction.put(data);
      result.onsuccess = (e) => { 
        //console.info('workspace saved!'); 
        res(e); 
      };
      result.onerror = (e) => { 
        //console.error('error saving workspace!'); 
        rej(e); 
      };
    });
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

  doSettings(name) {
    switch (name) {
      case 'exportWorkspace': return () => {
          const d = new Date();
          const fileName = `workspace-${d.getMonth()}${d.getDate()}${d.getFullYear()}.bak`;
          const file = window.prompt('Enter file name to export workspace to', fileName);
          if (file) {
            const blob = new Blob([JSON.stringify(this.#getWorkspace(), null, 2)], { type: 'application/json' });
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
            this.resetWorkspace();
      };
    }
    return false;
  }

  async #importWorkspace(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const wsTemp = await file.text();
      const workspace = JSON.parse(wsTemp);
    } catch (err) {
      console.error('Failed to load Workspace:', err);
    } finally {
      e.target.value = '';
    }
  }

  #restoreFromWorkspace(settings) {
    this.#autoSaveInterval = settings.autosaveInterval || this.#autoSaveInterval;
    this.#doAutosave = settings.autosave || this.#doAutosave;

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

  resetWorkspace() {
    const grid = this.spriteEditor.grid;
    const org = this.spriteEditor.organizer;

    org.track.length = 0;
    org.update();
    grid.clear();
    this.saveWorkspace();
  }
}