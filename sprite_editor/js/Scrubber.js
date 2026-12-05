
class TrackItem {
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

class Frame extends TrackItem {
  #group = null;
  #width;
  #height;
  #image;
  #frameFPS = 30;
  #frameNum;

  constructor(scrubber, idx, width, height, image) {
    super(scrubber, idx, TrackItem.Frame);
    this.#width = width;
    this.#height = height;
    this.#image = image;
  }

  set group(group) {
    this.#group = group;
  }

  get group() {
    return this.#group;
  }

  set frameNum(num) {
    this.#frameNum = num;
  }

  get frameNum() {
    return this.#frameNum;
  }

  get width() {
    return this.#width;
  }

  get height() {
    return this.#height;
  }

  get image() {
    return this.#image;
  }

  set image(image) {
    this.#image = image;
    if (image && this.element) {
      const canvas = this.element.firstChild;
      canvas.getContext('2d').putImageData(image, 0, 0);
    }
  }

  set fps(framesPerSecond) {
    this.#frameFPS = framesPerSecond;
  }

  get fps() {
    return this.#frameFPS;
  }

  get count() { return 1; }

  set selected(e) {
    super.selected = e;
    if (e)
      if (this.group && !e.fromGroup)
        this.group.selected = e;
      else
        this.setSelected(e.shiftKey);
    else
      this.element.classList.remove('selected');
  }

  get selected() {
    return super.selected;
  }

  setSelected(shiftHeld) {
    this.element.classList.add('selected');

    if (!shiftHeld) {
      if (!this.group)
        this.scrubber.counterElement.textContent = `${this.trackIndex + 1}/${this.scrubber.trackLength}`;

      if (this.image) {
        this.scrubber.frozen = true;
        this.scrubber.grid.loadContentsFromImage(this.image, false);
        if (!this.group)
          this.scrubber.trackIndex = this.trackIndex;
        this.scrubber.frozen = false;
      }
    }
  }

  draw(container, scrubber) {
    if (this.group)
      container.classList.add('group-frame');
    else 
      container.classList.add('frame');

    if (this.selected)
      container.classList.add('selected');
    
    const out = document.createElement('canvas');
    out.classList.add('bg-checkerboard-16');
    const ctx = out.getContext('2d', {
      alpha: true,
      colorType: 'float16'
    });
    out.width = this.#width;
    out.height = this.#height;
    ctx.imageSmoothingEnabled = false;
    if (this.#image)
      ctx.putImageData(this.#image, 0, 0);

    container.appendChild(out);

    if (this.group) {
      const fNum = document.createElement("div");
      fNum.classList.add('frame-number');
      fNum.textContent = this.trackIndex;
      container.appendChild(fNum);
    }
  }
}

class FrameGroup extends TrackItem {
  static EASING = {
    linear: 'L',
    easeIn: 'I',
    easeOut: 'O',
    easeInOut: 'IO'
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
    this.#frames.forEach(frame => { frame.dirty; frame.selected = null; frame.group = this; });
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

  setSelected(shiftHeld) {
    const target = this.selected.target;
    const frame = this.#frames.find(frame => frame.element.firstChild === target);

    frame.selected = { shiftKey: shiftHeld, fromGroup: true };
    this.frameIndex = frame.trackIndex;
    this.scrubber.trackIndex = this.trackIndex;

    frame.element.classList.add('selected');

    if (!shiftHeld)
      this.scrubber.counterElement.textContent = `${frame.trackIndex + 1}/${this.#frames.length} in ${this.name}`;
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
    label.textContent = this.#name;
    group.appendChild(label);
  }
}

export { TrackItem, Frame, FrameGroup };

export default class Scrubber {
  #track = [];
  #itemIndex = 0;
  #trackEl;
  #counterEl;
  #selectedFrame = 0;
  #editor = null;
  #grid = null;
  #noUpdate = false;
  
  constructor(editor) {
    this.#editor = editor;
    this.#grid = editor.grid;

    this.#trackEl = document.querySelector('#frames div.scroller');
    this.#counterEl = document.getElementById('frame-number');

    this.attachScrubber();

    editor.addHandler(this, 'updatePreview', () => { if (!this.frozen) this.saveFrame(this.#itemIndex, this.grid.previewImage); });
    this.addTrackItem();
  }

  get frozen() {
    return this.#noUpdate;
  }

  set frozen(f) {
    this.#noUpdate = f;
  }

  get spriteEditor() {
    return this.#editor;
  }

  get grid() {
    return this.#grid;
  }

  get track() {
    return this.#track;
  }

  get frameCount() {
    let count = 0;
    this.#track.forEach(item => {
      count += item.count;
    });
    return count;
  }

  get trackLength() {
    return this.#track.length;
  }

  get trackIndex() {
    return this.#itemIndex;
  }

  set trackIndex(num) {
    this.#itemIndex = num;
    this.update();
  }

  get trackElement() {
    return this.#trackEl;
  }

  get counterElement() {
    return this.#counterEl;
  }

  get currentFrame() {
    return this.#selectedFrame;
  }

  get selected() {
    let items = [];
    this.track.forEach(item => {
      if (item.type === TrackItem.Frame && item.selected)
        items.push(item);
      else if (item.type === TrackItem.FrameGroup && item.selection.length !== 0)
        item.selection.forEach(f => items.push(f));
    })
    return items;
  }

  clearSelections() {
    this.selected.forEach(item => item.selected = null);
  }

  /**
   * Move the frame pointer to the next frame and
   * refresh the grid with the frame's content
   */
  nextFrame() {
    this.#itemIndex = this.#itemIndex < this.#track.length - 1 ? this.#itemIndex + 1 : this.#itemIndex;
    //this.setSelected();
    this.#setToFrame(this.#itemIndex);
  }

  /**
   * Move the frame pointer to the previous frame and
   * refresh the grid with the frame's content
   */
  previousFrame() {
    this.#itemIndex = this.#itemIndex !== 0 ? this.#itemIndex - 1 : this.#itemIndex;
    //this.setSelected();
    this.#setToFrame(this.#itemIndex);
  }

  /**
   * Save a frame to the slot number given
   * @param {number} num - The frame number
   * @param {ImageData} image - The image to store at the given frame number
   */  
  saveFrame(num, image) {
    if (this.#track[num]) {

      if (this.#track[num].type === TrackItem.Frame)
        // just update the image
        this.#track[num].image = image;
      else if (this.#track[num].type === TrackItem.FrameGroup)
        this.#track[num].frames[this.#track[num].frameIndex].image = image;

    } else
      // create a new frame
      this.#track[num] = new Frame(this, num, this.grid.cellsX, this.grid.cellsY, image);
    
  }

  /**
   * Retrieve the track item at the given index
   * @param {number} num - The item number
   * @returns {TrackItem} Either a {@link Frame} or {@link FrameGroup}
   */
  getTrackItem(num) {
    if (!num || num < 0 || num > this.#track.length - 1) { return null; }
    return this.#track[num || this.#itemIndex];
  }

  /**
   * Adds a new track item to the end of the scrubber's track
   * and moves the item pointer to it.
   */
  addTrackItem(type = TrackItem.Frame, item) {
    this.clearSelections();
    if (type === TrackItem.Frame) {
      this.spriteEditor.triggerHandler('addFrame');
      this.#track.length++;
      this.#itemIndex = this.#track.length - 1;

      item = item || new Frame(this, this.#itemIndex, this.grid.cellsX, this.grid.cellsY, null);
      this.#track[this.#itemIndex] = item;
      this.update();
      this.grid.clear();
      item.selected = { shiftKey: false };
    }
  }

  /**
   * Insert a track item at the given index, moving everything to the right.
   * @param {number} num - The index at which to insert
   * @param {TrackItem.Frame|TrackItem.FrameGroup} type - The type to add (default: Frame)
   */
  insertTrackItem(num, type = TrackItem.Frame, item) {
    if (type === TrackItem.Frame) {
      this.frozen = true;
      this.spriteEditor.triggerHandler('insertTrackItem', num, type);
      item = item || new Frame(num, this.grid.cellsX, this.grid.cellsY, null);

      this.#track.splice(num, 0, item);
      this.saveFrame(num);
      this.currentItem = num;
      this.frozen = false;
    }
  }

  /**
   * Copy the item at the index and add it to the end of the track
   * @param {number} num - The track index (default: the current index)
   */
  copyTrackItem(num = this.#itemIndex) {
    
  }

  //------------------------------------------------------

  attachScrubber() {
    const scrubber = document.getElementById('scrubber');

    scrubber.addEventListener('mousemove', (e) => { this.#onMouseMove(e) });
    scrubber.addEventListener('mousedown', (e) => { this.#onMouseDown(e) });
    scrubber.addEventListener('mouseleave', (e) => { this.#onMouseLeave(e) });
    scrubber.addEventListener('contextmenu', (e) => { this.#onContextMenu(e) });
    scrubber.addEventListener('mouseup', (e) => { this.#onMouseUp(e) });

  }

  #onMouseMove(e) {
    this.spriteEditor.triggerHandler('scrubberMMove', e.clientX, e.clientY);
  }

  #onMouseDown(e) {
    let button;
    if (e.button === 0) button = 'left';
    if (e.button === 2) button = 'right';
    this.spriteEditor.triggerHandler('scrubberMDown', button, e.clientX, e.clientY);
  }

  #onMouseLeave(e) {
    this.spriteEditor.triggerHandler('scrubberMLeave');
  }

  #onContextMenu(e) {
    e.preventDefault();
    this.spriteEditor.triggerHandler('scrubberContextMenu', e);
  }

  #onMouseUp(e) {
    this.spriteEditor.triggerHandler('scrubberMUp', e.target, e.clientX, e.clientY);
  }

  //------------------------------------------------------

  #setToFrame(num, keyModifiers) {
    if (num < 0 || num > this.#track.length - 1) return;

    const shiftHeld = keyModifiers.shift;
    let prevFrame;
    if (!shiftHeld) {
      this.frozen = true;
      prevFrame = this.#itemIndex;
    }

    this.#itemIndex = num;
    this.setSelected(shiftHeld);

    if (!shiftHeld) {
      // skinning? keep skinning
      if (this.grid.onionSkin !== null)
        this.grid.onionSkin = this.#itemIndex;

      this.spriteEditor.triggerHandler('frame', this.#itemIndex, prevFrame);
      this.frozen = false;
    }
  }

  update() {
    this.#trackEl.innerHTML = '';
    this.#track.forEach((item, idx) => {
      this.#trackEl.appendChild(item.render(this));
    }); 
  }
}