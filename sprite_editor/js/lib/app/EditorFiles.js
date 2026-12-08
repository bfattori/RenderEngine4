
import { TrackItem } from './FrameOrganizer.js';

export default class EditorFiles {
  #editor = null;
  #db = null;
  
  constructor(editor) {
    this.#editor = editor;
    const dbOpen = window.indexedDB.open('re4SpriteEditor', 6);
    dbOpen.onsuccess = (e) => {
      console.info('opened DB successfully');
      this.#db = dbOpen.result;
    }

    dbOpen.onupgradeneeded = (e) => this.#createStorage(e);

    dbOpen.onerror = (e) => console.error(`[DB-ERROR] ${e.target.error}`, e.target);

    setInterval(async () => {
       await this.saveWorkspace();
    }, 10000);
  }

  get spriteEditor() {
    return this.#editor;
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
        console.log('Workspace restored from storage'); 
        res(main.result); 
      }
      main.onerror = (e) => rej(e);
    });
  }

  async saveWorkspace() {
    const grid = this.spriteEditor.grid;
    const org = this.spriteEditor.scrubber;

    const organizer = {
      options: org.opts,
      track: []
    };

    org.track.forEach(item => {
      organizer.track.push(item.getSaveState());
    });

    const data = {
      type: 'main',
      gridContent: grid.contentArray,
      frameOrganizer: organizer,
      settings: this.spriteEditor.getSaveState()
    };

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
}