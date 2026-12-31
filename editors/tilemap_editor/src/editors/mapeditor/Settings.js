import Editor from '../Editor.js';

export default class MainSettings extends Editor {
  #backgroundTile = null;

  get contentLocation() {
    return './editors/mapeditor/settings.html';
  }

  get id() {
    return 'editorSettings';
  }

  openEditor() {
    super.openEditor();
    this.byId('ed-save').addEventListener('click', () => this.saveAndClose());
    this.byId('ed-cancel').addEventListener('click', () => super.close());

    this.byId('ed-copyBlank').checked = this.configuration.copyEmptyTiles;

  }

  #saveSettings() {
    const config = {};
    // ['name','defaultTileSize','type','worldWidth','worldHeight','viewportWidth','viewportHeight'].forEach(el => {
    //   let newValue = this.byId(`wo-${el}`).value;
    //   if (el === 'defaultTileSize')
    //     newValue = [parseInt(newValue), parseInt(newValue)];
    //   else if (!(el === 'name' || el === 'type'))
    //     newValue = parseInt(newValue);

    //   config[el] = newValue;

    //   if (self.mapEditor.mapEditor[el] !== newValue)
    //       self.mapEditor.mapEditor[el] = newValue;
    // });

    const copyEmpty = this.byId('ed-copyBlank').checked;
    self.mapEditor.mapEditor.copyEmpty = copyEmpty;
    config['copyEmptyTiles'] = copyEmpty;

    // config['backgroundTile'] = this.#backgroundTile;
    return config;
  }

  saveAndClose() {
    this.tileMapEditor.saveExtConfig(this.id, this.#saveSettings());
    super.close();
  }
}