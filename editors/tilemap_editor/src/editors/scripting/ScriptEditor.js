import Editor from '../Editor.js';

export default class ScriptEditor extends Editor {
  get contentLocation() {
    return './editors/scripting/scripting.html';
  }

  get id() {
    return 'scriptingConfig';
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

  openEditor() {
    super.openEditor();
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

  save() {
    this.tileMapEditor.saveExtConfig(this.id, {});
  }
}