import Editor from '../Editor.js';

export default class WorldEditor extends Editor {
  #backgroundTile = null;

  get contentLocation() {
    return './editors/world/world.html';
  }

  initializeWindow() {
    super.initializeWindow();
    this.byId('wo-save').addEventListener('click', () => this.saveAndClose());
    this.byId('wo-cancel').addEventListener('click', () => super.close());

    this.byId('wo-backgroundTile').addEventListener('dragover', (e) => {
      e.preventDefault(); // allow the drop
      e.target.classList.add('hover');
    });

    this.byId('wo-backgroundTile').addEventListener('dragleave', (e) => {
      this.byId('wo-backgroundTile').classList.remove('hover');
    });

    this.byId('wo-backgroundTile').addEventListener('drop', (e) => { this.setBackgroundTile(JSON.parse(e.dataTransfer.getData('application/x-tilemap-tile'))); });
    this.byId('wo-clearBgTile').addEventListener('click', () => { this.clearBackgroundTile(); });

    Object.keys(this.configuration).forEach(key => {
      this.byId(`wo-${key}`).value = this.configuration[key];
    });

    if (this.configuration.backgroundTile)
      this.setBackgroundTile({ tileId: this.configuration.backgroundTile});
  }

  setBackgroundTile(tile) {
    const resolved = this.tileMapEditor.getTile(tile.tileId);
    if (this.window && resolved) {
      const ctx = this.byId('wo-backgroundTile').getContext('2d');
      ctx.drawImage(
        resolved.img,
        resolved.sx, resolved.sy, resolved.w, resolved.h,
        0, 0, 62, 62
      );
      this.byId('wo-bgTileName').textContent = tile.tileId;
    }
    this.#backgroundTile = tile.tileId;
  }

  clearBackgroundTile() {
    const ctx = this.byId('wo-backgroundTile').getContext('2d');
    ctx.clearRect(0, 0, 62, 62);
    this.byId('wo-bgTileName').textContent = '';
    this.#backgroundTile = null;
  }

  #saveSettings() {
    const config = {};
    ['name','defaultTileSize','type','worldWidth','worldHeight','viewportWidth','viewportHeight'].forEach(el => {
      config[el] = this.byId(`wo-${el}`).value;
      let newValue = config[el];
      if (el === 'defaultTileSize')
        newValue = [parseInt(config[el]), parseInt(config[el])];
      else if (!(el === 'name' || el === 'type'))
        newValue = parseInt(config[el]);
    });
    config['backgroundTile'] = this.#backgroundTile;
    return config;
  }

  saveAndClose() {
    // this updates the map editor with the config values
    ['name','defaultTileSize','type','worldWidth','worldHeight','viewportWidth','viewportHeight'].forEach(el => {
      let newValue = this.byId(`wo-${el}`).value;
      if (el === 'defaultTileSize')
        newValue = new Array(2).fill(parseInt(newValue));
      else if (!(el === 'name' || el === 'type'))
        newValue = parseInt(newValue);

      if (self.mapEditor.mapEditor[el] !== newValue)
          self.mapEditor.mapEditor[el] = newValue;
    });
    this.tileMapEditor.mapEditor.backgroundTile = this.#backgroundTile;
    this.tileMapEditor.saveExtConfig('worldEd', this.#saveSettings());
    super.close();
  }
}