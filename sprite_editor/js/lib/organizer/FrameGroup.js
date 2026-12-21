import TrackItem from './TrackItem.js';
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
    const newGroup = new FrameGroup(group.organizer, group.name, index, group.spriteName, newFrames);
    newGroup.easing = group.easing;
    newGroup.groupFPS = group.groupFPS;
    return newGroup;
  }

  static fromSaveState(group, organizer) {
    const frames = group.frames.map(frame => Frame.fromSaveState(frame, organizer));
    const newGroup = new FrameGroup(organizer, group.name, group.trackIndex, group.spriteName, frames);
    newGroup.fps = group.fps;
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
  #selectedTarget = null;

  static #colorIdx = 0;

  constructor(organizer, name, idx, spriteName, frames = [], baseFPS = 30, color) {
    super(organizer, idx, TrackItem.FrameGroup, spriteName, color);
    this.#name = name;
    this.#frames = frames;

    if (this.#frames.length === 0) {
      this.#frames = [new Frame(this, 0, this.organizer.grid.cellsX, this.organizer.grid.cellsY, null)];
    }

    this.#frames.forEach((frame, idx) => { frame.dirty; frame.trackIndex = idx, frame.selected = null; frame.group = this; });
    this.#groupFPS = baseFPS;
    this.#color = color || TrackItem.Colors[FrameGroup.#colorIdx++];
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

  get frameImages() {
    return this.#frames.map(frame => frame.workspaceImage);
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

  set targetElement(target) {
    this.#selectedTarget = target;
  }

  get selection() {
    return this.#frames.filter(f => f.selected);
  }

  set selected(state) {
    super.selected = state;
    if (state) {
      this.organizer.selectedGroup = this;
      this.element.classList.add('selected');
      this.frames[0].selected = true;
    } else {
      this.organizer.selectedGroup = null;
      this.frames[0].selected = false;
      this.element.classList.remove('selected');
    }
  }

  get selected() {
    return super.selected;
  }

  getSaveState() {
    const obj = super.getSaveState();
    const group = { 
      name: this.name,
      color: this.color,
      frameIndex: this.frameIndex,
      fps: this.fps,
      easing: this.easing,
      frames: this.frames.map(frame => frame.getSaveState())
    };
    return { ...obj, ...group };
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

  draw(group, organizer) {
    group.classList.add('frame-group');

    this.drawSpriteName(group);

    const spriteName = group.querySelector('div.sprite-name');

    const frames = document.createElement('div');
    frames.classList.add('frames');
    
    this.#frames.forEach(frame => { frames.appendChild(frame.render(organizer))});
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

    nameSpan.addEventListener('click', (e) => { this.organizer.isEditingText = true; this.#editGroupName(e, this.#name); });
    fpsSpan.addEventListener('click', (e) => { this.organizer.isEditingText = true; this.#editFps(e, this.#groupFPS); });
    spriteName.addEventListener('click', (e) => { this.#groupSelected(); e.stopPropagation(); });
  }

  #groupSelected() {
    this.organizer.trackElement.querySelectorAll('.frame-group.selected').forEach(e => e.classList.remove('selected'));
    this.selected = !this.selected;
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
      this.organizer.isEditingText = false;
      span.classList.remove('hidden');
      if (e.target.parentElement) e.target.remove();
    });
    i.addEventListener('focusout', (e) => {
      this.organizer.isEditingText = false;
      span.classList.remove('hidden');
      if (e.target.parentElement) e.target.remove();
    });
  }

  #editFps(e, fps) {
    e.target.classList.add('hidden');
    const i = document.createElement('input');
    i.classList.add('group-name-input');
    i.value = fps;
    i.size = 20;
    e.target.parentElement.appendChild(i);
    i.select();

    const span = e.target;
    i.addEventListener('change', (e) => {
      this.#groupFPS = i.value;
      span.textContent = ` (${this.#groupFPS} fps)`;
      this.organizer.isEditingText = false;
      span.classList.remove('hidden');
      if (e.target.parentElement) e.target.remove();
    });
    i.addEventListener('focusout', (e) => {
      this.organizer.isEditingText = false;
      span.classList.remove('hidden');
      if (e.target.parentElement) e.target.remove();
    });
  }

}