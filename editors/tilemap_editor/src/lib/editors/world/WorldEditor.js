import Editor from '../Editor.js';

export default class WorldEditor extends Editor {
  get contentLocation() {
    return './editors/world/world.html';
  }

  initializeWindow() {
    super.initializeWindow();
    this.byId('wo-save').addEventListener('click', () => this.saveAndClose());
    this.byId('wo-cancel').addEventListener('click', () => super.close());
  }

  activate(settings) {
    if (settings && settings.worldEditor) {
      const s = settings.worldEditor;
      for (let i = 0, k = Object.keys(s); i < k.length; i++) {
        this.byId(`wo-${k[i]}`).value = s[k[i]];
      }
    }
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
    this.tileMapEditor.saveSetting('worldEditor', settings);

    super.close();
  }
}