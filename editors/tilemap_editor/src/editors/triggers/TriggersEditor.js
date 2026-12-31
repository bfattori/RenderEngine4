import Editor from '../Editor.js';

export default class TriggersEditor extends Editor {
  static EVENTS = ['enter', 'over', 'leave', 'near'];

  #actorsEditor = null;
  #currentSelection = "";

  get contentLocation() {
    return './editors/triggers/triggers.html';
  }

  get id() {
    return 'triggersConfig';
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

  init(editor) {
    editor.addHandler(this, 'selection', (type, selection) => { this.#updateSelection(type, selection); })
  }

  openEditor() {
    super.openEditor();

    const eventEl = this.byId('tr-event');
    TriggersEditor.EVENTS.forEach(eventName => {
      const opt = document.createElement('option');
      opt.value = eventName.toLowerCase();
      opt.textContent = `on${eventName.charAt(0).toUpperCase()}${eventName.substring(1)}`;
      eventEl.appendChild(opt);
    });

    this.#actorsEditor = this.tileMapEditor.getExternalEditor('actorsConfig');
    const actorsEl = this.byId('tr-actors');
    this.#actorsEditor.actors.forEach((_, key) => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = key;
      actorsEl.appendChild(opt);
    });

    this.byId('tr-selection').value = this.#currentSelection;
    if (this.#currentSelection && this.#currentSelection !== "") {
      this.byId('tr-type').textContent = this.#currentSelection.split("(")[0];
      this.byId('tr-coords').textContent = `(${this.#currentSelection.split("(")[1]}`;
    }

    eventEl.addEventListener('change', (e) => {
      if (e.target.value === 'near') this.byId('tr-proximity').disabled = false;
      else this.byId('tr-proximity').disabled = true;
    });

    this.byId('tr-addTrigger').addEventListener('click', () => { this.#addTrigger(); })
  }

  #addTrigger() {
    const row = document.createElement('tr');
    row.classList.add('trigger-row');

    const tdActor = document.createElement('td');
    tdActor.classList.add('trigger-cell','actor');
    tdActor.textContent = this.byId('tr-actors').value;

    const tdEvent = document.createElement('td');
    tdEvent.classList.add('trigger-cell','event');
    const eventName = this.byId('tr-event').value;
    tdEvent.textContent = eventName;

    const tdProximity = document.createElement('td');
    tdProximity.classList.add('trigger-cell','proximity');
    if (eventName === 'near')
      tdProximity.textContent = this.byId('tr-proximity').value;
    else
      tdProximity.textContent = '-';

    const tdSelection = document.createElement('td');
    tdSelection.classList.add('trigger-cell','trigger');
    tdSelection.textContent = this.#currentSelection;

    const tdIdent = document.createElement('td');
    tdIdent.classList.add('trigger-cell','ident');
    tdIdent.textContent = this.byId('tr-event-id').value;

    row.appendChild(tdSelection);
    row.appendChild(tdActor);
    row.appendChild(tdEvent);
    row.appendChild(tdProximity);
    row.appendChild(tdIdent);

    this.byId('tr-triggers-table').appendChild(row);
  }

  #updateSelection(type, selection) {
    selection = selection[0];
    const selectionStr = (type === 'cell' ? `(${selection.x},${selection.y})` : `(${selection.x}:${selection.w},${selection.y}:${selection.h})`);
    this.#currentSelection = `${type.toUpperCase()}` + selectionStr;
    if (this.window && !this.window.closed) {
      this.byId('tr-selection').value = this.#currentSelection;
      this.byId('tr-type').textContent = type.toUpperCase();
      this.byId('tr-coords').textContent = selectionStr;
    }
  }

  save() {
    this.tileMapEditor.saveExtConfig(this.id, {});
  }
}