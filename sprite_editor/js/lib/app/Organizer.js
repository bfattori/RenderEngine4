import TrackItem from '../organizer/TrackItem.js';
import Frame from '../organizer/Frame.js';
import FrameGroup from '../organizer/FrameGroup.js';

export default class WorkspaceOrganizer {
  #track = [];
  #itemIndex = 0;
  #trackEl;
  #counterEl;
  #editor = null;
  #grid = null;
  #noUpdate = false;
  #layersOrg = null;
  #expanded = false;
  #selGroup = null;

  #opts = {
    showFrames: true,
    showGroups: true,
    groupByType: false,
    groupsFirst: true,
    groupSprites: true
  };
  
  constructor(editor, layersOrganizer) {
    this.#editor = editor;
    this.#layersOrg = layersOrganizer;
    layersOrganizer.workspaceOrganizer = this;

    this.#trackEl = document.querySelector('#frames div.scroller');
    this.#counterEl = document.getElementById('frame-number');

    this.wireUI();

    // when the preview is updated by the grid, we need to update
    // the current frame's active layer
    editor.addHandler(this, 'updatePreview', () => { 
      if (!this.frozen && this.grid) 
        this.saveFrame(this.#itemIndex, this.grid.previewImage); 
    });

    editor.addHandler(this, 'gridResized', (newX, newY) => {

    });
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

  set grid(grid) {
    this.#grid = grid;
  }

  get grid() {
    return this.#grid;
  }

  get layersOrganizer() {
    return this.#layersOrg;
  }

  //------------------------------------

  get track() {
    return this.#track;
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

  get firstTrackItem() {
    return this.#track[0];
  }

  set selectedGroup(group) {
    if (this.#selGroup !== null && this.#selGroup.selected === true)
      this.#selGroup.selected = false;
      
    this.#selGroup = group;
  }

  get selectedGroup() {
    return this.#selGroup;
  }

  /**
   * Returns the currently selected frames
   * @returns {Array<TrackItem>} An array of selected frames
   */
  get selected() {
    let items = [];
    this.track.forEach(item => {
      if (item.type === TrackItem.Frame && item.selected)
        items.push(item);
      else if (item.type === TrackItem.FrameGroup && item.selection.length !== 0)
        item.selection.forEach(f => items.push(f));
    });
    this.update();
    return items;
  }

  set isEditingText(state) {
    this.spriteEditor.isEditingText = state;
  }

  get isEditingText() {
    return this.spriteEditor.isEditingText;
  }

  get frameCount() {
    let count = 0;
    this.#track.forEach(item => {
      count += item.count;
    });
    return count;
  }

  get counts() {
    return {
      frames: this.#track.filter(item => item.type === TrackItem.Frame).length,
      groups: this.#track.filter(item => item.type === TrackItem.FrameGroup).length
    };
  }

  get frames() {
    const f = [];
    this.#track.forEach(item => {
      if (item.type === TrackItem.Frame)
        f.push(item);
      else
        item.frames.forEach(e => f.push(e));
    });
    return f;
  }

  get currentFrame() {
    if (this.selected.length !== 1) return null;
    return this.selected[0];
  }

  get counterElement() {
    return this.#counterEl;
  }

  //--------------------------------

  get opts() {
    return this.#opts;
  }

  set opts(opts) {
    this.#opts = opts;
    this.#configOptions(opts);
  }

  get showFrames() {
    return this.#opts.showFrames;
  }

  set showFrames(state) {
    this.#opts.showFrames = state;
    this.update();
  }

  get showGroups() {
    return this.#opts.showGroups;
  }

  set showGroups(state) {
    this.#opts.showGroups = state;
    this.update();
  }

  get groupByType() {
    return this.#opts.groupByType;
  }

  set groupByType(state) {
    this.#opts.groupByType = state;
    document.getElementById('org-options').querySelector('input[name=orgGFirst]').disabled = !state;
    this.update();
  }

  get groupsFirst() {
    return this.#opts.groupsFirst;
  }

  set groupsFirst(state) {
    this.#opts.groupsFirst = state;
    this.update();
  }

  get groupSprites() {
    return this.#opts.groupSprites;
  }

  set groupSprites(state) {
    this.#opts.groupSprites = state;
    this.update();
  }

  //------------------------------------------------------------------

  /**
   * Called when the workspace is loaded from IndexedDB
   * @param {Object} org - The `frameOrganizer` object from the stored workspace
   */
  fromWorkspace(org) {
    this.opts = org.options;
    this.#track.length = 0;
    org.track.forEach(item => {
      if (item.type === TrackItem.Frame) {
        this.addTrackItem(item.type, Frame.fromSaveState(item, this), false);
      } else {
        this.addTrackItem(item.type, FrameGroup.fromSaveState(item, this), false);
      }
    });

    if (this.trackLength > 0) {
      this.#track[0].activeLayerNum = 0;
      this.#track[0].selected = true;
    }
  }

  /**
   * Called when the workspace is being saved to get the current
   * state of the organizer.
   * @returns {Object} A serialized version of the organizer
   */
  saveWorkspace() {
    const organizer = {
      options: this.opts,
      track: []
    };

    this.#track.forEach(item => {
      organizer.track.push(item.getSaveState());
    });
    
    return organizer;
  }

  //---------------------------------------------------------------

  /**
   * Clear out the selections in the workspace organizer
   */
  clearSelections() {
    this.selected.forEach(item => item.selected = null);
  }

  /**
   * Save a frame to the slot number given
   * @param {number} num - The frame number
   * @param {ImageData} image - The image to store at the given frame number
   */  
  saveFrame(num, image) {
    if (this.#track[num]) {
      // exists - only update the image
      if (this.#track[num].type === TrackItem.Frame)
        this.#track[num].updateActiveLayerImageData(image);
      else if (this.#track[num].type === TrackItem.FrameGroup)
        this.#track[num].frames[this.#track[num].frameIndex].updateActiveLayerImageData(image);

    } else {
      // create a new frame
      this.#track[num] = new Frame(this, num, this.grid.cellsX, this.grid.cellsY);
      this.#track[num].updateActiveLayerImageData(image);
    }
  }

  /**
   * Retrieve the track item at the given index
   * @param {number} num - The item number
   * @returns {TrackItem} Either a {@link Frame} or {@link FrameGroup}
   */
  getTrackItem(num) {
    if (isNaN(num) || num < 0 || num > this.trackLength - 1) { return null; }
    return this.#track[num || this.#itemIndex];
  }

  /**
   * Adds a new track item to the end of the workspace organizer's track
   * and moves the item pointer to it.
   * @param {TrackItem.Frame|TrackItem.FrameGroup} type - The type to add (default: `Frame`)
   * @param {TrackItem} item - The item to add
   * @param {boolean} copy - `true` to make a copy of the item first (default: `true`)
   */
  addTrackItem(type = TrackItem.Frame, item, copy = true) {
    this.clearSelections();
    this.#itemIndex = this.#track.length;

    let created;

    if (copy) {
      if (type === TrackItem.Frame) {
        created = item ? Frame.from(item, this.#itemIndex) : new Frame(this, this.#itemIndex, this.grid.cellsX, this.grid.cellsY);
        created.group = null;
        created.selected = { shiftKey: false };
      } else if (type = TrackItem.FrameGroup) {
        created = item ? FrameGroup.from(item, this.#itemIndex) : new FrameGroup(this, 'New Group', this.#itemIndex);
      }
    } else
      created = item;

    this.#track.push(created);
    this.update();
    this.spriteEditor.triggerHandler('clearUndoBuffer');
    this.spriteEditor.triggerHandler('trackAdd', type, created);
  }

  /**
   * Insert a track item at the given index, moving everything to the right.
   * @param {number} num - The index at which to insert
   * @param {TrackItem.Frame|TrackItem.FrameGroup} type - The type to add (default: Frame)
   * @param {TrackItem} item - The item to insert
   * @param {boolean} copy - `true` to make a copy of the item first (default: `true`)
   */
  insertTrackItem(num, type = TrackItem.Frame, item, copy = true) {
    if (isNaN(num) || num > this.trackLength || num < 0) return;
    this.frozen = true;

    let created;

    if (copy) {
      if (type === TrackItem.Frame) {
        created = item ? Frame.from(item, num) : new Frame(this, num, this.grid.cellsX, this.grid.cellsY);
        created.group = null;
      } else if (type === TrackItem.FrameGroup) {
        created = item ? FrameGroup.from(item, num) : new FrameGroup(this, 'New Group', this.#itemIndex);
      }
    } else
      created = item;

    this.#track.splice(num, 0, created);
    this.#itemIndex = num;
    this.update();

    this.frozen = false;
    this.spriteEditor.triggerHandler('clearUndoBuffer');
    this.spriteEditor.triggerHandler('trackInsert', num, type, created);
  }

  //------------------------------------------------------

  #configOptions(options) {
    const opts = document.getElementById('org-options');
    opts.querySelector('input[name=orgFrames]').checked = options.showFrames;
    opts.querySelector('input[name=orgGroups]').checked = options.showGroups;
    opts.querySelector('input[name=orgGroupBy]').checked = options.groupByType;
    opts.querySelector('input[name=orgGFirst]').checked = options.groupsFirst;
    opts.querySelector('input[name=orgSprites]').checked = options.groupSprites;
  }

  wireUI() {
    document.getElementById('organizer-expand').addEventListener('click', () => {
      this.#expanded = !this.#expanded;
      if (this.#expanded) {
        document.getElementById('editor-workspace').classList.add('expanded');
        document.getElementById('sheet-organizer').classList.add('expanded');
      } else {
        document.getElementById('editor-workspace').classList.remove('expanded');
        document.getElementById('sheet-organizer').classList.remove('expanded');
      }

    });

    const frames = document.getElementById('frames');
    frames.addEventListener('mousemove', (e) => { this.#onMouseMove(e); });
    frames.addEventListener('mousedown', (e) => { this.#onMouseDown(e); });
    frames.addEventListener('mouseleave', (e) => { this.#onMouseLeave(e); });
    frames.addEventListener('contextmenu', (e) => { this.#onContextMenu(e); });
    frames.addEventListener('mouseup', (e) => { this.#onMouseUp(e); });

    const opts = document.getElementById('org-options');
    opts.querySelector('input[name=orgFrames]').addEventListener('click', (e) => { this.showFrames = e.target.checked });
    opts.querySelector('input[name=orgGroups]').addEventListener('click', (e) => { this.showGroups = e.target.checked; });
    opts.querySelector('input[name=orgGroupBy]').addEventListener('click', (e) => { this.groupByType = e.target.checked; });
    opts.querySelector('input[name=orgGFirst]').addEventListener('click', (e) => { this.groupsFirst = e.target.checked; });
    opts.querySelector('input[name=orgSprites]').addEventListener('click', (e) => { this.groupSprites = e.target.checked; });
  }

  #onMouseMove(e) {
    this.spriteEditor.triggerHandler('smMove', e.clientX, e.clientY);
  }

  #onMouseDown(e) {
    let button;
    if (e.button === 0) button = 'left';
    if (e.button === 2) button = 'right';
    this.spriteEditor.triggerHandler('smDown', button, e.clientX, e.clientY);
  }

  #onMouseLeave(e) {
    this.spriteEditor.triggerHandler('smLeave');
  }

  #onContextMenu(e) {
    //e.preventDefault();
    this.spriteEditor.triggerHandler('smContextMenu', e);
  }

  #onMouseUp(e) {
    this.spriteEditor.triggerHandler('smUp', e.target, e.clientX, e.clientY);
  }

  //------------------------------------------------------

  update() {
    if (this.isEditingText) return;

    this.#trackEl.innerHTML = '';

    const tNames = {};
    if (this.groupSprites) {
      this.#track.forEach(item => {
        tNames[item.spriteName.toLowerCase()] = tNames[item.spriteName.toLowerCase()] || [];
        tNames[item.spriteName.toLowerCase()].push(item);
      });
      this.#track = [];
      Object.keys(tNames).forEach(spriteName => {
        this.#track = this.#track.concat(tNames[spriteName]);
      });
    }

    if (this.groupByType) {
      // rearrange items
      const tFirst = [], tLast = [];
      this.#track.forEach(item => {
        if (this.groupsFirst && item.type === TrackItem.FrameGroup) {
          tFirst.push(item);
        } else if (this.groupsFirst && item.type === TrackItem.Frame) {
          tLast.push(item);
        } else if (!this.groupsFirst && item.type === TrackItem.FrameGroup) {
          tLast.push(item);
        } else {
          tFirst.push(item);
        }
      });
      this.#track = [].concat(tFirst, tLast);
    }

    this.#track.forEach((item, idx) => {
      let render = true;
      if (item.type === TrackItem.Frame && !this.showFrames) render = false;
      if (item.type === TrackItem.FrameGroup && !this.showGroups) render = false;
      
      if (render) 
        this.#trackEl.appendChild(item.render(this));
    }); 

    // assign track indexes
    this.#track.forEach((item, idx) => {
      item.trackIndex = idx;
    });
  }
}