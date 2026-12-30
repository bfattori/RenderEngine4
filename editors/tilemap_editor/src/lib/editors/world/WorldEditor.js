import Editor from '../Editor.js';

export default class WorldEditor extends Editor {
  #backgroundTile = null;

  get contentLocation() {
    return './editors/world/world.html';
  }

  openEditor() {
    super.openEditor();
    this.byId('wo-save').addEventListener('click', () => this.saveAndClose());
    this.byId('wo-cancel').addEventListener('click', () => super.close());

    this.byId('wo-backgroundTile').addEventListener('dragover', (e) => {
      e.preventDefault(); // allow the drop
      e.target.classList.add('hover');
    });

    this.byId('wo-backgroundTile').addEventListener('dragleave', (e) => {
      this.byId('wo-backgroundTile').classList.remove('hover');
    });

    this.byId('wo-backgroundTile').addEventListener('drop', (e) => {
      let tile = e.dataTransfer.getData('application/x-tilemap-tile');
      this.setBackgroundTile(tile ? JSON.parse(tile) : null);
    });
    this.byId('wo-clearBgTile').addEventListener('click', () => { this.clearBackgroundTile(); });
    this.byId('wo-copyBlank').checked = this.configuration.copyEmptyTiles;

    Object.keys(this.configuration).forEach(key => {
      if (key !== 'copyEmptyTiles')
        this.byId(`wo-${key}`).value = this.configuration[key];
    });

    if (this.configuration.backgroundTile)
      this.setBackgroundTile({ id: this.configuration.backgroundTile});
  }

  setBackgroundTile(tile) {
    if (!tile)
      tile = this.tileMapEditor.mapEditor.dropTile;

    if (this.window && tile) {
      const resolved = this.tileMapEditor.getTile(tile.id);
      const ctx = this.byId('wo-backgroundTile').getContext('2d');
      ctx.drawImage(
        resolved.img,
        resolved.sx, resolved.sy, resolved.w, resolved.h,
        0, 0, 62, 62
      );
      this.byId('wo-bgTileName').textContent = tile.id;
    }
    this.#backgroundTile = tile.id;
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
      let newValue = this.byId(`wo-${el}`).value;
      if (el === 'defaultTileSize')
        newValue = [parseInt(newValue), parseInt(newValue)];
      else if (!(el === 'name' || el === 'type'))
        newValue = parseInt(newValue);

      config[el] = newValue;

      if (self.mapEditor.mapEditor[el] !== newValue)
          self.mapEditor.mapEditor[el] = newValue;
    });

    const copyEmpty = this.byId('wo-copyBlank').checked;
    self.mapEditor.mapEditor.copyEmpty = copyEmpty;
    config['copyEmptyTiles'] = copyEmpty;

    config['backgroundTile'] = this.#backgroundTile;
    return config;
  }

  saveAndClose() {
    this.tileMapEditor.mapEditor.backgroundTile = this.#backgroundTile;
    this.tileMapEditor.saveExtConfig('worldEd', this.#saveSettings());
    super.close();
  }
}