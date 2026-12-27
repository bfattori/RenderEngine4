import DefaultToolbarButton from './DefaultToolbarButton.js';

import Plugins from '../app/Plugins.js';

class EditorTool extends DefaultToolbarButton {
  #editors = new Map();

  constructor(name, description) {
    super(name, description);
  }

  async enabled() {
    super.enabled();
    await this.open();
    this.disabled();
  }

  async open() {}

  //--------------------------------

  async openEditor(id, title, content = null, width, height, maxWidth, maxHeight) {
    const dialog = this.tileMapEditor.windowManager.open(id, title, width, height, maxWidth, maxHeight);
    if (content === null) {
      const note = document.createElement('p');
      note.style.color = '#8b93a5';
      note.textContent = `${title} dialog (content to be implemented).`;
      dialog.setContent(note);
    } else {
      let editorState = this.#editors.get(id);
      if (!editorState) {
        const clazz = await import(new URL(content, this.tileMapEditor.libUrl));
        const editor = new clazz.default(dialog);
        const {default: urlContent} = await import(new URL(editor.contentLocation, this.tileMapEditor.libUrl), { with: { type: 'text' } });
        this.#editors.set(id, {
          editorClass: editor,
          windowContent: urlContent
        });
        editorState = this.#editors.get(id);
      } else {
        editorState.editorClass.window = dialog;
      }

      // render out the state
      const d = document.createElement('div');
      d.classList.add('window-content-container');
      d.innerHTML = editorState.windowContent;
      dialog.setContent(d);
      editorState.editorClass.initializeWindow();
    }
  }
}

class WorldEditor extends EditorTool {
  constructor() {
    super('WorldEditor', 'World editor');
  }

  get icon() {
    return super.icon + 'world.png';
  }

  get options() {
    return {
      hotkey: 'W',
      momentary: true
    };
  }

  async open() {
    await this.openEditor('worldEd', 'World Editor', './editors/world/WorldEditor.js', 340, 425, 340, 425);
  }
}

class TriggersEditor extends EditorTool {
  constructor() {
    super('TriggerEditor', 'Triggers editor');
  }

  get icon() {
    return super.icon + 'triggers.png';
  }

  get options() {
    return {
      hotkey: 'T',
      momentary: true
    };
  }

  async open() {
    await this.openEditor('triggersEd', 'Triggers Editor');
  }
}

class StatesEditor extends EditorTool {
  constructor() {
    super('StatesEditor', 'States editor');
  }

  get icon() {
    return super.icon + 'states.png';
  }

  get options() {
    return {
      hotkey: 'S',
      momentary: true
    };
  }

  async open() {
    await this.openEditor('statesEd', 'States Editor');
  }
}

class ActorsEditor extends EditorTool {
  constructor() {
    super('ActorsEditor', 'Actors editor');
  }

  get icon() {
    return super.icon + 'actors.png';
  }

  get options() {
    return {
      hotkey: 'A',
      momentary: true
    };
  }

  async open() {
    await this.openEditor('actorsEd', 'Actors Editor');
  }
}

class ScriptingEditor extends EditorTool {
  constructor() {
    super('ScriptingEditor', 'Scripting editor');
  }

  get icon() {
    return super.icon + 'scripting.png';
  }

  get options() {
    return {
      hotkey: 'C',
      momentary: true
    };
  }

  async open() {
    await this.openEditor('scriptingEd', 'Scripting Editor');
  }
}

class NewMapTool extends DefaultToolbarButton {
  constructor() {
    super('NewMap', 'New map');
  }

  get icon() {
    return super.icon + 'new_map.png';
  }

  get options() {
    return {
      hotkey: 'Ctrl+N',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#newMap();
    this.disabled();
  }

  //--------------------------------

  #newMap() {
    const ok = window.confirm('Are you sure you want to create a new map?');

    if (ok) {
      this.tileMapEditor.mapEditor.reset({
        name: 'Untitled Map',
        type: 'platformer',
        tileSize: [32, 32],
        world: [50, 18],
        viewport: [25, 18],
      });
    }
  }
}

class SaveMapTool extends DefaultToolbarButton {
  #saveName;

  constructor() {
    super('SaveMap', 'Save map');
  }

  get icon() {
    return super.icon + 'save.png';
  }

  get options() {
    return {
      hotkey: 'Ctrl+S',
      secondaryHotkey: 'Shift+Ctrl+S',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#save();
    this.disabled();
  }

  secondaryHotkey() {
    // save as
    this.#saveAs();
  }

  //--------------------------------

  #save() {
    if (!this.#saveName)
      this.#saveAs();
    else
      this.#saveMap()
  }

  #saveMap() {
    this.tileMapEditor.mapEditor.save(this.#saveName);
  }

  #saveAs() {
    this.#saveName = window.prompt('Enter a filename for the map', 'my_map');
    if (this.#saveName)
      this.#saveMap();
  }
}

class LoadMapTool extends DefaultToolbarButton {
  constructor() {
    super('LoadMap', 'Open map');
  }

  get icon() {
    return super.icon + 'open.png';
  }

  get options() {
    return {
      hotkey: 'Ctrl+O',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#loadMap();
    this.disabled();
  }

  //--------------------------------

  #loadMap() {
    if (!this.tileMapEditor.mapEditor.hasMap || (this.tileMapEditor.mapEditor.hasMap &&
      confirm('Loading a map will overwrite the current one. Proceed?'))) {

      setTimeout(async() => {
        await this.tileMapEditor.loadMap();
      }, 0);

      // const e = new MouseEvent('click', { bubbles: true });
      // document.getElementById("load").dispatchEvent(e);
    }
  }
}

class ZoomInTool extends DefaultToolbarButton {
  constructor() {
    super('ZoomIn', 'Increase magnification');
  }

  get icon() {
    return super.icon + 'zoom-in.png';
  }

  get options() {
    return {
      momentary: true,
      hotkey: 'PageUp'
    };
  }

  enabled() {
    super.enabled();
    this.#zoomIn();
    this.disabled();
  }

  #zoomIn() {
    this.tileMapEditor.mapEditor.zoom = this.tileMapEditor.mapEditor.zoom * 1.25;
  }
}

class ZoomOutTool extends DefaultToolbarButton {
  constructor() {
    super('ZoomOut', 'Decrease magnification');
  }

  get icon() {
    return super.icon + 'zoom-out.png';
  }

  get options() {
    return {
      momentary: true,
      hotkey: 'PageDown'
    };
  }

  enabled() {
    super.enabled();
    this.#zoomOut();
    this.disabled();
  }

  #zoomOut() {
    this.tileMapEditor.mapEditor.zoom = this.tileMapEditor.mapEditor.zoom / 1.25;
  }
}

class FitToWindowTool extends DefaultToolbarButton {
  constructor() {
    super('FitZoom', 'Fit map to window');
  }

  get icon() {
    return super.icon + 'fit-to-window.png';
  }

  get options() {
    return {
      momentary: true,
      hotkey: 'Home'
    };
  }

  enabled() {
    super.enabled();
    this.#zoomToFit();
    this.disabled();
  }

  #zoomToFit() {
    this.tileMapEditor.mapEditor.zoomToFit()
  }
}

class RotateTool extends DefaultToolbarButton {
  constructor() {
    super('RotateTool', 'Rotate selection 90°');
  }

  get icon() {
    return super.icon + 'rotate.png';
  }

  get options() {
    return {
      momentary: true,
      hotkey: 'R'
    };
  }

  enabled() {
    super.enabled();
    this.#rotateTiles();
    this.disabled();
  }

  #rotateTiles() {

  }
}

const mapEditorButtons = () => {
  // Load the buttons into the editor toolbar
  Plugins.getInstance().addButtons(
    new NewMapTool(), new LoadMapTool(), new SaveMapTool(),
    //{ spacer: 10 },
    //new UndoTool(), new RedoTool(),
    { spacer: 20 },
    new WorldEditor(), new TriggersEditor(), new StatesEditor(), new ActorsEditor(), new ScriptingEditor(),
    { spacer: 15 },
    new ZoomInTool(), new ZoomOutTool(), new FitToWindowTool(),
    { spacer: 20 },
    new RotateTool()
  );
};

export default mapEditorButtons;