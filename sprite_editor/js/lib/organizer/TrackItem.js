export default class TrackItem {
  static Frame = 1;
  static FrameGroup = 2;

  static #colorIdx = 0;

  #idx;
  #type;
  #selected = null;
  #element = null;
  #changed = true;
  #organizer = null;
  #trackColor;
  #groupSelect = false;

  #spriteName = 'Sprite';

  static Colors = ['0:blue', '0:green', '0:red', '0:purple', '1:orange', '1:yellow', '1:pink', '0:brown', '0:gray', '1:cyan'];

  constructor(organizer, idx, type, spriteName, color) {
    this.#idx = idx;
    this.#type = type;
    this.#organizer = organizer;
    this.#trackColor = color || TrackItem.Colors[TrackItem.#colorIdx++];
    if (TrackItem.#colorIdx > TrackItem.Colors.length) TrackItem.#colorIdx = 0;

    this.#spriteName = spriteName || `Sprite ${Date.now().toString().substring(10)}`; 
  }

  get dirty() {
    this.#changed = true;
  }

  get organizer() {
    return this.#organizer;
  }

  get spriteEditor() {
    return this.#organizer.spriteEditor;
  }

  get trackIndex() {
    return this.#idx;
  }

  set trackIndex(idx) {
    this.#idx = idx;
  }

  get type() {
    return this.#type;
  }

  set groupSelection(state) {
    this.#groupSelect = state;
  }

  get groupSelection() {
    return this.#groupSelect;
  }

  set selected(state) {
    this.#selected = state;
  }

  get selected() {
    return this.#selected;
  }

  set element(el) {
    this.#element = el;
  }

  get element() {
    return this.#element;
  }

  set editing(state) {
    this.organizer.editing = state;
  }

  get editing() {
    return this.organizer.editing;
  }

  set trackColor(color) {
    this.#trackColor = color;
  }

  get trackColor() {
    return this.#trackColor;
  }

  get spriteName() {
    return this.#spriteName;
  }

  set spriteName(name) {
    this.#spriteName = name;
  }

  getSaveState() {
    return {
      type: this.type,
      trackIndex: this.trackIndex,
      spriteName: this.spriteName,
      trackColor: this.trackColor
    };
  }

  drawSpriteName(el) {
    const spriteName = document.createElement('div');
    spriteName.classList.add('sprite-name');
    const textBg = this.#trackColor.split(':');
    spriteName.style.backgroundColor = textBg[1];
    spriteName.style.color = textBg[0] === '1' ? 'black' : 'white';

    const nameSpan = document.createElement('span');
    nameSpan.textContent = this.#spriteName;
    spriteName.appendChild(nameSpan);

    nameSpan.addEventListener('click', (e) => { this.organizer.isEditingText = true; this.editSpriteName(e); });
    el.appendChild(spriteName);      
  }

  render(organizer) {
    if (!this.#element) {
      this.#element = document.createElement('div');
    }
    
    if (this.#changed) {
      this.#element.innerHTML = '';
      this.#element.classList.forEach(c => this.#element.classList.remove(c));

      this.draw(this.#element, organizer);
      this.#changed = false;
    }

    return this.#element;
  }

  editSpriteName(e) {
    e.target.classList.add('hidden');
    const i = document.createElement('input');
    i.classList.add('group-label');
    i.value = this.#spriteName;
    i.size = 20;
    e.target.parentElement.appendChild(i);
    i.select();

    const span = e.target;
    i.addEventListener('change', (e) => {
      this.#spriteName = i.value;
      span.textContent = this.#spriteName;
      this.organizer.isEditingText = false;
      span.classList.remove('hidden');
      if (e.target) e.target.remove();
    });
    i.addEventListener('focusout', (e) => {
      this.organizer.isEditingText = false;
      span.classList.remove('hidden');
      if (e.target) e.target.remove();
    });
  }
}
