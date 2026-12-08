export default class TrackItem {
  static Frame = 1;
  static FrameGroup = 2;
  
  #idx;
  #type;
  #selected = null;
  #element = null;
  #changed = true;
  #scrubber = null;

  constructor(scrubber, idx, type) {
    this.#idx = idx;
    this.#type = type;
    this.#scrubber = scrubber;
  }

  get dirty() {
    this.#changed = true;
  }

  get scrubber() {
    return this.#scrubber;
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
    this.scrubber.editing = state;
  }

  get editing() {
    return this.scrubber.editing;
  }

  getSaveState() {
    return {
      type: this.type,
      trackIndex: this.trackIndex
    };
  }

  render(scrubber) {
    if (!this.#element) {
      this.#element = document.createElement('div');
      this.#element.addEventListener('click', (e) => {
        if (!e.shiftKey) scrubber.clearSelections();
        this.selected = e;
      });
    }
    
    if (this.#changed) {
      this.#element.innerHTML = '';
      this.#element.classList.forEach(c => this.#element.classList.remove(c));
      this.draw(this.#element, scrubber);
      this.#changed = false;
    }

    return this.#element;
  }
}
