import Editor from '../Editor.js';
import DefaultActor from './DefaultActor.js';
export default class ActorsEditor extends Editor {
  static DEFAULT_ACTORS = {
    'player': new DefaultActor('player'),
    'npc': new DefaultActor('npc'),
    'enemy': new DefaultActor('enemy'),
    'item': new DefaultActor('item')
  };

  // default list of actors, expect these to
  // be overwritten with actual game objects
  #actors = new Map(Object.entries(ActorsEditor.DEFAULT_ACTORS));

  get contentLocation() {
    return './editors/actors/actors.html';
  }

  get id() {
    return 'actorsConfig';
  }

  set configuration(config) {
    // Object.keys(config).forEach(key => {
    //   this.byId(`tr-${key}`).value = config[key];
    // });

    // if (config.backgroundTile)
    //   this.setBackgroundTile({ tileId: config.backgroundTile});
  }

  get configuration() {
    const config = super.configuration;
    // [].forEach(el => {
    //   config[el] = this.byId(`wo-${el}`).value;
    //   let newValue = config[el];
    //   if (el === 'defaultTileSize')
    //     newValue = [parseInt(config[el]), parseInt(config[el])];
    //   else if (!(el === 'name' || el === 'type'))
    //     newValue = parseInt(config[el]);
    // });
    // config['backgroundTile'] = this.#backgroundTile;
    return config;
  }

  get actors() {
    return this.#actors;
  }

  addActor(type, actorClazz) {
    this.#actors.set(type, actorClazz);
  }

  openEditor() {
    super.openEditor();

    this.#actors.forEach(actor => {
      const opt = document.createElement('option');
      opt.value = actor.type;
      this.byId('act-actor-types').appendChild(opt);

      const tr = document.createElement('tr');
      tr.classList.add('actor-row');

      const className = document.createElement('td');
      className.textContent = actor.constructor.name;

      const actorName = document.createElement('td');
      actorName.textContent = actor.name;

      const actorType = document.createElement('td');
      actorType.textContent = actor.type;

      tr.appendChild(className);
      tr.appendChild(actorType);
      tr.appendChild(actorName);

      this.byId('act-actors-table').appendChild(tr);
    });

    this.byId('act-load').addEventListener('click', () => {
      const e = new MouseEvent('click', { bubbles: true });
      document.getElementById("act-load-file").dispatchEvent(e);
    });

    this.byId('act-load-file').addEventListener('change', (e) => { this.#loadActorClass(e); });




    // this.byId('wo-save').addEventListener('click', () => this.saveAndClose());
    // this.byId('wo-cancel').addEventListener('click', () => super.close());

    // this.byId('wo-backgroundTile').addEventListener('dragover', (e) => {
    //   e.preventDefault(); // allow the drop
    //   e.target.classList.add('hover');
    // });

    // this.byId('wo-backgroundTile').addEventListener('dragleave', (e) => {
    //   this.byId('wo-backgroundTile').classList.remove('hover');
    // });

    // this.byId('wo-backgroundTile').addEventListener('drop', (e) => { this.setBackgroundTile(JSON.parse(e.dataTransfer.getData('application/x-tilemap-tile'))); });
    // this.byId('wo-clearBgTile').addEventListener('click', () => { this.clearBackgroundTile(); });
  }

  #loadActorClass(e) {
    const actorType = this.byId('act-type').value;
    const actorClass = this.byId('act-class').value;

  }

  save() {
    this.tileMapEditor.saveExtConfig(this.id, {});
  }
}