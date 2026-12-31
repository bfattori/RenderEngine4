import DefaultToolbarButton from './DefaultToolbarButton.js';

import Plugins from '../app/Plugins.js';
import Util from '../app/Util.js';

class EditorTool extends DefaultToolbarButton {
  static #editors = new Map();

  constructor(name, description) {
    super(name, description);
  }

  get id() {
    return null;
  }

  set configuration(config) {
    const editor = EditorTool.#editors.get(this.id);
    if (editor)
      editor.editorClass.configuration = config;
  }

  get configuration() {
    const editor = EditorTool.#editors.get(this.id);
    return editor?.editorClass.configuration || null;
  }

  async activate(editor, bar) {
    await super.activate(editor, bar);
    const file = await import(new URL(this.classFile, this.tileMapEditor.libUrl));
    const clazz = new file.default();
    clazz.init(editor);
    const {default: urlContent} = await import(new URL(clazz.contentLocation, this.tileMapEditor.libUrl), { with: { type: 'text' } });
    let storedConfig = null;
    try {
      storedConfig = await this.tileMapEditor.getExtConfig(this.id);
    } catch (ex) {}
    EditorTool.#editors.set(this.id, {
      editorClass: clazz,
      windowContent: urlContent
    });
    this.tileMapEditor.addExternalEditor(this.id, clazz);
    if (storedConfig)
      clazz.configuration = storedConfig;
  }

  resolveEditorTool(id) {
    return EditorTool.#editors.get(id);
  }

  enabled() {
    super.enabled();
    this.open();
    this.disabled();
  }

  async open() {}

  //--------------------------------

  openEditor(title, width, height, max, min) {
    const editorState = EditorTool.#editors.get(this.id);
    editorState.editorClass.window = Util.openWindow(this.id, title, editorState.windowContent, width, height, max, min);
    editorState.editorClass.openEditor();
  }
}

class EditorSettings extends EditorTool {
  constructor() {
    super('editorCfg', 'Editor Settings');
  }

  get id() {
    return 'editorSettings';
  }

  get classFile() {
    return './editors/mapeditor/Settings.js';
  }

  get icon() {
    return super.icon + 'settings.png';
  }

  get options() {
    return {
      hotkey: 'Tab',
      momentary: true
    };
  }

  open() {
    this.openEditor('Editor Settings', 340, 465, [340, 465]);
  }
}

class WorldEditor extends EditorTool {
  constructor() {
    super('worldEd', 'World Settings');
  }

  get id() {
    return 'worldSettings';
  }

  get classFile() {
    return './editors/world/WorldEditor.js';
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

  open() {
    this.openEditor('World Settings', 340, 435, [340, 435]);
  }
}

class TriggersEditor extends EditorTool {
  constructor() {
    super('triggerEd', 'Triggers editor');
  }

  get id() {
    return 'triggersConfig';
  }

  get classFile() {
    return './editors/triggers/TriggersEditor.js';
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

  open() {
    this.openEditor('Triggers Editor', 503, 465, [503, 1000], [503, 465]);
  }
}

class StatesEditor extends EditorTool {
  constructor() {
    super('statesEd', 'States editor');
  }

  get id() {
    return 'statesEditor';
  }

  get classFile() {
    return './editors/states/StatesEditor.js';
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

  open() {
    this.openEditor('States Editor');
  }
}

class ActorsEditor extends EditorTool {
  constructor() {
    super('actorsEd', 'Actors editor');
  }

  get id() {
    return 'actorsConfig';
  }

  get classFile() {
    return './editors/actors/ActorsEditor.js';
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

  open() {
    this.openEditor('Actors Editor', 403, 465, [403, 1000], [403, 465]);
  }
}

class ScriptingEditor extends EditorTool {
  constructor() {
    super('scriptingEd', 'Scripting editor');
  }

  get id() {
    return 'scriptingConfig';
  }

  get classFile() {
    return './editors/scripting/ScriptEditor.js';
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

  open() {
    this.openEditor('Scripting Editor');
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
      secondaryHotkey: 'Ctrl+L',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#loadMap();
    this.disabled();
    return true;
  }

  secondaryHotkey() {
    this.#openFrom();
    return true;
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

  #openFrom() {
    const dialog = this.tileMapEditor.windowManager.open('openWin', 'Open from...');
  }
}

class ZoomInTool extends DefaultToolbarButton {
  constructor() {
    super('ZoomIn', 'Zoom In');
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
    const was = this.tileMapEditor.mapEditor.zoom;
    this.tileMapEditor.mapEditor.zoom = this.tileMapEditor.mapEditor.zoom * 1.25;
    this.tileMapEditor.triggerHandler('zoomIn', was, this.tileMapEditor.mapEditor.zoom);
  }
}

class ZoomOutTool extends DefaultToolbarButton {
  constructor() {
    super('ZoomOut', 'Zoom Out');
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
    const was = this.tileMapEditor.mapEditor.zoom;
    this.tileMapEditor.mapEditor.zoom = this.tileMapEditor.mapEditor.zoom / 1.25;
    this.tileMapEditor.triggerHandler('zoomOut', was, this.tileMapEditor.mapEditor.zoom);
  }
}

class FitToWindowTool extends DefaultToolbarButton {
  constructor() {
    super('FitZoom', 'Zoom to Fit');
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
    { spacer: 30 },
    new EditorSettings(), new WorldEditor(),
    { spacer: 5},
    new ActorsEditor(), new TriggersEditor(), new StatesEditor(), new ScriptingEditor(),
    { spacer: 30 },
    new RotateTool(),
    { spacer: 20 },
    new ZoomInTool(), new ZoomOutTool(), new FitToWindowTool()
  );
};

export default mapEditorButtons;