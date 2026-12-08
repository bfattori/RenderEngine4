import TrackItem from './Item.js';
import Frame from './Frame.js';

export default class FrameGroup extends TrackItem {
  static EASING = {
    linear: 'L',
    easeIn: 'I',
    easeOut: 'O',
    easeInOut: 'IO'
  }

  static from(group, index = 0) {
    const newFrames = group.frames.map(frame => Frame.from(frame));
    const newGroup = new FrameGroup(group.scrubber, group.name, index, newFrames);
    newGroup.easing = group.easing;
    newGroup.groupFPS = group.groupFPS;
    return newGroup;
  }

  static fromSaveState(group, scrubber) {
    const frames = group.frames.map(frame => Frame.fromSaveState(frame, scrubber));
    const newGroup = new FrameGroup(scrubber, group.name, group.trackIndex, frames);
    newGroup.fps = group.groupFps;
    newGroup.easing = group.easing;
    newGroup.frameIndex = group.frameIndex;
    return newGroup;
  }

  #name = 'FrameGroup';
  #color;
  #frames;
  #currentFrameIndex = 0;
  #groupFPS;
  #easing = FrameGroup.EASING.linear;

  static Colors = ['0:blue', '0:green', '0:red', '0:purple', '1:orange', '1:yellow', '1:pink', '0:brown', '0:gray', '1:cyan'];
  static #colorIdx = 0;

  constructor(scrubber, name, idx, frames = [], color, baseFPS = 30) {
    super(scrubber, idx, TrackItem.FrameGroup);
    this.#name = name;
    this.#frames = frames;

    if (this.#frames.length === 0) {
      this.#frames = [new Frame(this, 0, this.scrubber.grid.cellsX, this.scrubber.grid.cellsY, null)];
    }

    this.#frames.forEach((frame, idx) => { frame.dirty; frame.trackIndex = idx, frame.selected = null; frame.group = this; });
    this.#groupFPS = baseFPS;
    this.#color = color || FrameGroup.Colors[FrameGroup.#colorIdx++];
  }

  get name() {
    return this.#name;
  }

  set name(name) {
    this.#name = name;
  }

  set color(color) {
    this.#color = color;
  }

  get color() {
    return this.#color;
  }

  get frames() {
    return this.#frames;
  }

  get count() {
    return this.#frames.length;
  }

  get frameIndex() {
    return this.#currentFrameIndex;
  }

  set frameIndex(num) {
    this.#currentFrameIndex = num;
  }

  get fps() {
    return this.#groupFPS;
  }

  set fps(framesPerSecond) {
    this.#groupFPS = framesPerSecond;
  }

  set easing(easingType) {
    this.#easing = easingType;
  }

  get easing() {
    return this.#easing;
  }

  set selected(e) {
    super.selected = e;
    this.setSelected(e.shiftKey);
  }

  get selected() {
    return super.selected;
  }

  get selection() {
    return this.#frames.filter(f => f.selected);
  }

  getSaveState() {
    const obj = super.getSaveState();
    const group = { 
      name: this.name,
      color: this.color,
      frameIndex: this.frameIndex,
      groupFps: this.fps,
      easing: this.easing,
      frames: this.frames.map(frame => frame.getSaveState())
    };
    return { ...obj, ...group };
  }

  loadSaveState(state) {
    this.name = state.name;
    this.color = state.color;
    this.frameIndex = state.frameIndex;
    this.fps = state.groupFps;
    this.easing = state.easing;
    this.frames = state.frames.map(frame => {
      return Frame.fromSaveState(frame)
    });
  }

  setSelected(shiftHeld) {
    const target = this.selected.target;
    const frame = this.#frames.find(frame => frame.element.firstChild === target);

    if (frame) {
      frame.selected = { shiftKey: shiftHeld, fromGroup: true };
      this.frameIndex = frame.trackIndex;
      frame.element.classList.add('selected');
    }

    this.scrubber.trackIndex = this.trackIndex;

    if (!shiftHeld && frame)
      this.scrubber.counterElement.textContent = `"${this.name}" - Frame ${frame.trackIndex + 1} of ${this.#frames.length}`;
  }

  addFrame(idx, frame) {
    this.frames.splice(idx, 0, frame);
  }    

  removeFrame(idx) {
    return this.frames.splice(idx, 1);
  }

  moveFrame(fromIdx, toIdx) {
    if (fromIdx < 0 || toIdx > this.#frames.length) return;
    const temp = this.#frames.splice(fromIdx, 1);
    this.#frames.splice(toIdx, 0, temp);
  }

  draw(group, scrubber) {
    group.classList.add('frame-group');

    const frames = document.createElement('div');
    frames.classList.add('frames');
    
    this.#frames.forEach(frame => { frames.appendChild(frame.render(scrubber))});
    group.appendChild(frames);

    const label = document.createElement('div');
    label.classList.add('group-label');
    const textBg = this.#color.split(':');
    label.style.backgroundColor = textBg[1];
    label.style.color = textBg[0] === '1' ? 'black' : 'white';

    const nameSpan = document.createElement('span');
    nameSpan.textContent = this.#name;
    label.appendChild(nameSpan);

    const fpsSpan = document.createElement('span');
    fpsSpan.textContent = ` (${this.#groupFPS} fps)`;
    label.appendChild(fpsSpan);

    group.appendChild(label);

    nameSpan.addEventListener('click', (e) => { this.scrubber.isEditingText = true; this.#editGroupName(e, this.#name); });
  }

  #editGroupName(e, name) {
    e.target.classList.add('hidden');
    const i = document.createElement('input');
    i.classList.add('group-name-input');
    i.value = name;
    i.size = 20;
    e.target.parentElement.appendChild(i);
    i.select();

    const span = e.target;
    i.addEventListener('change', (e) => {
      this.#name = i.value;
      span.textContent = this.#name;
      this.scrubber.isEditingText = false;
      span.classList.remove('hidden');
      if (e.target.parentElement) e.target.remove();
    });
    i.addEventListener('focusout', (e) => {
      this.scrubber.isEditingText = false;
      span.classList.remove('hidden');
      if (e.target.parentElement) e.target.remove();
    });
  }
}