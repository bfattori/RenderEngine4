export default class TrackItem {
  static Frame = 1;
  static FrameGroup = 2;
  
  #idx;
  #type;
  #selected = null;
  #element = null;
  #changed = true;
  #organizer = null;

  constructor(organizer, idx, type) {
    this.#idx = idx;
    this.#type = type;
    this.#organizer = organizer;
  }

  get dirty() {
    this.#changed = true;
  }

  get organizer() {
    return this.#organizer;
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

  getSaveState() {
    return {
      type: this.type,
      trackIndex: this.trackIndex
    };
  }

  render(organizer) {
    if (!this.#element) {
      this.#element = document.createElement('div');
      this.#element.addEventListener('click', (e) => {
        if (!e.shiftKey) organizer.clearSelections();
        this.selected = e;
      });
    }
    
    if (this.#changed) {
      this.#element.innerHTML = '';
      this.#element.classList.forEach(c => this.#element.classList.remove(c));
      this.draw(this.#element, organizer);
      this.#changed = false;
    }

    return this.#element;
  }
}
