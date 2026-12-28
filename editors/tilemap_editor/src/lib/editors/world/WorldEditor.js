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
  }

  activate(settings) {
    if (settings && settings.worldEditor) {
      const s = settings.worldEditor;
      for (let i = 0, k = Object.keys(s); i < k.length; i++) {
        this.byId(`wo-${k[i]}`).value = s[k[i]];
      }

      if (settings.worldEditor.backgroundTile) {
        this.setBackgroundTile({ tileId: settings.worldEditor.backgroundTile});
      }
    }
  }

  setBackgroundTile(tile) {
    const resolved = this.tileMapEditor.getTile(tile.tileId);
    const ctx = this.byId('wo-backgroundTile').getContext('2d');
    ctx.drawImage(
      resolved.img,
      resolved.sx, resolved.sy, resolved.w, resolved.h,
      0, 0, 62, 62
    );
    this.byId('wo-bgTileName').textContent = tile.tileId;
    this.#backgroundTile = tile.tileId;
  }

  clearBackgroundTile() {
    const ctx = this.byId('wo-backgroundTile').getContext('2d');
    ctx.clearRect(0, 0, 62, 62);
    this.byId('wo-bgTileName').textContent = '';
    this.#backgroundTile = null;
  }

  saveAndClose() {
    const settings = {};
    ['name','defaultTileSize','type','worldWidth','worldHeight','viewportWidth','viewportHeight'].forEach(el => {
      settings[el] = this.byId(`wo-${el}`).value;
      let newValue = settings[el];
      if (el === 'defaultTileSize')
        newValue = [parseInt(settings[el]), parseInt(settings[el])];
      else if (!(el === 'name' || el === 'type'))
        newValue = parseInt(settings[el]);

      if ((el !== 'defaultTileSize' && self.mapEditor.mapEditor[el] !== newValue) ||
        (el === 'defaultTileSize' && self.mapEditor.mapEditor[el][0] !== newValue[0] && self.mapEditor.mapEditor[el][1] !== newValue[1]))
          self.mapEditor.mapEditor[el] = newValue;
    });
    settings['backgroundTile'] = this.#backgroundTile;
    this.tileMapEditor.saveSetting('worldEditor', settings);
    this.tileMapEditor.mapEditor.backgroundTile = this.#backgroundTile;

    super.close();
  }
}