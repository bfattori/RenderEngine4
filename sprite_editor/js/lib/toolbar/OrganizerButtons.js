
import DefaultToolbarButton from './DefaultToolbarButton.js';
import TrackItem from '../organizer/TrackItem.js';
import Frame from '../organizer/Frame.js';
import FrameGroup from '../organizer/FrameGroup.js';

import Plugins from '../app/Plugins.js';
import SpriteSheetEditor from '../../SpriteSheetEditor.js';

class DefaultOrganizerButton extends DefaultToolbarButton {
  #organizer;

  get organizer() {
    return this.#organizer;
  }

  activate(editor, bar) {
    super.activate(editor, bar);
    this.#organizer = editor.organizer;
    this.toolbarButton.classList.add('organizer-button');
  }
}

class DefaultAddFrame extends DefaultOrganizerButton {
  constructor() {
    super('AddFrame', 'Add an empty frame');
  }
  
  get icon() {
    return super.icon + 'add-frame.png';
  }

  get options() {
    return {
      hotkey: 'Insert',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.spriteEditor.organizer.addTrackItem();
    this.spriteEditor.grid.clear();
    this.disabled();
  }
}

class DefaultCopy extends DefaultOrganizerButton {
  constructor() {
    super('CopyItems', 'Copy selection to\nthe end of the organizer');
  }
  
  get icon() {
    return super.icon + 'copy-frame.png';
  }

  get options() {
    return {
      hotkey: 'Shift+Insert',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#copyItems();
    this.disabled();
  }

  //--------------------------------

  #copyItems() {
    this.spriteEditor.triggerHandler('trackCopy', this.organizer.selected, this.organizer.trackLength);

    if (this.organizer.selectedGroup)
      this.organizer.addTrackItem(TrackItem.FrameGroup, this.organizer.selectedGroup);
    else {
      this.organizer.selected.forEach(item => {
        this.organizer.addTrackItem(item.type, item);
      });
    }

    this.organizer.spriteEditor.layersOrganizer.update();
    this.organizer.trackIndex = 0;  
  }
}

class DefaultDelete extends DefaultOrganizerButton {
  constructor() {
    super('DeleteItem', 'Delete selection from\nthe workspace organizer');
  }
  
  get icon() {
    return super.icon + 'delete-frame.png';
  }

  get options() {
    return {
      hotkey: 'Delete',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#deleteTrackItems();
    this.disabled();
  }

  //--------------------------------

  /**
   * Delete the selected track items
   */
  #deleteTrackItems() {
    if (this.organizer.selectedGroup) {
      if (this.#okayToDeleteGroup()) {
        this.spriteEditor.triggerHandler('trackDelete', this.organizer.selectedGroup);
        this.organizer.track.splice(this.organizer.selectedGroup.trackIndex, 1);
        this.organizer.firstTrackItem.selected = true;
      }
    } else {
      if (this.organizer.selected.length === 0) return;
      if (this.#okayToDelete()) {
        this.spriteEditor.triggerHandler('trackDelete', this.organizer.selected);
        let items = this.organizer.selected.toReversed();
        items.forEach(item => {
          this.organizer.track.splice(item.trackIndex, 1);
        });

        this.spriteEditor.triggerHandler('clearUndoBuffer');

        const lowest = items[0].trackIndex;
        if (lowest > this.organizer.trackLength - 1)
          this.organizer.getTrackItem(this.organizer.trackLength - 1).selected = true;
        else 
          this.organizer.firstTrackItem.selected = true;
          
      }
    }
  }  

  #okayToDelete() {
    const l = this.organizer.selected.length;
    return window.confirm(`Confirm the removal of ${l} item${l === 1 ? '' : 's'} from the Workspace organizer`);
  }

  #okayToDeleteGroup() {
    const l = this.organizer.selectedGroup.count;
    return window.confirm(`Confirm the removal of "${this.organizer.selectedGroup.spriteName} :: ${this.organizer.selectedGroup.name}" ${l} frame${l === 1 ? '' : 's'} from the Workspace organizer`);
  }

}

class DefaultGroupFrames extends DefaultOrganizerButton {
  constructor() {
    super('GroupFrames', 'Group frames\ninto an animation state');
  }
  
  get icon() {
    return super.icon + 'group.png';
  }

  get options() {
    return {
      hotkey: 'G',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#groupFrames(this.organizer.selected);
    this.disabled();
  }

  //--------------------------------

  #groupFrames(selection) {
    // TODO: This didn't seem to work?
    if (selection.find(item => item.type === TrackItem.FrameGroup)) {
        alert('Cannot add a group to another group - Only frames');
        return;
    }

    // frames must be sequential
    if (selection.length > 1) {
      const seq = selection.every((item, i) => i === 0 || item.trackIndex === selection[i - 1].trackIndex + 1);
      if (!seq) {
        alert(`The selected frames must be sequential - Please select them again`);
        return;
      }
    }

    // When frames are of a different sprite, ask if they want to merge
    let nameDiff = false, spriteName;
    selection.forEach(item => {
      if (spriteName && spriteName !== item.spriteName)
        nameDiff = true;
    });

    if (nameDiff && !window.confirm(`There is more than one sprite name included in the selection. Merge into "${selection[0].spriteName}"?`)) {
      alert('Cannot group frames from different sprites!');
      return;
    }

    spriteName = selection[0].spriteName;

    // they can edit in the frame organizer
    let name = 'New Animation State';

    // find the lowest track index
    let sorted = selection.map(item => item.trackIndex);
    sorted = sorted.sort();
    const lowest = sorted[0], len = sorted.length;

    const frameGroup = new FrameGroup(this.organizer, name, lowest, spriteName, selection);

    // splice out the selected frames from the organizer's track
    this.organizer.track.splice(lowest, len);

    // splice in the frame group
    this.organizer.insertTrackItem(lowest, TrackItem.FrameGroup, frameGroup, false);
    this.spriteEditor.triggerHandler('group', selection, lowest, frameGroup);
    this.spriteEditor.triggerHandler('clearUndoBuffer');
  }
}

class DefaultUngroup extends DefaultOrganizerButton {
  constructor() {
    super('Ungroup', 'Break animation state\nup into frames');
  }
  
  get icon() {
    return super.icon + 'ungroup.png';
  }

  get options() {
    return {
      hotkey: 'Shift+G',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#ungroupFrames(this.organizer.selected);
    this.disabled();
  }

  //--------------------------------

  #ungroupFrames(selection) {
    // TODO: This didn't seem to work?
    if (selection.find(item => item.type === TrackItem.FrameGroup)) {
        alert('Cannot add a group to another group - Only frames');
        return;
    }

    // frames must be sequential
    if (selection.length > 1) {
      const seq = selection.every((item, i) => i === 0 || item.trackIndex === selection[i - 1].trackIndex + 1);
      if (!seq) {
        alert(`The selected frames must be sequential - Please select them again`);
        return;
      }
    }

    // they can edit in the frame organizer
    let name = 'New Animation State';

    // find the lowest track index
    let sorted = selection.map(item => item.trackIndex);
    sorted = sorted.sort();
    const lowest = sorted[0], len = sorted.length;

    const frameGroup = new FrameGroup(this.organizer, name, lowest, selection);

    // splice out the selected frames from the organizer's track
    this.organizer.track.splice(lowest, len);

    // splice in the frame group
    this.organizer.insertTrackItem(lowest, TrackItem.FrameGroup, frameGroup, false);
    this.spriteEditor.triggerHandler('group', selection, lowest, frameGroup);
    this.spriteEditor.triggerHandler('clearUndoBuffer');
  }
}

class DefaultAddFrameToSheet extends DefaultOrganizerButton {
  #enabled = false;

  constructor() {
    super('FrameToSheet', 'Add selected frame to sprite sheet');
  }
  
  get icon() {
    return super.icon + 'frame.png';
  }

  get options() {
    return {
      hotkey: 'Shift+A',
      momentary: true,
      always: ['frameSelection']
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar)
    this.toolbarButton.classList.add('sheet-button','disabled');

    this.spriteEditor.addHandler(this, 'frameSelection', (selection) => {
      if (selection.length === 1 && !selection[0].group) {
        this.toolbarButton.classList.remove('disabled');
        this.#enabled = true;
      } else {
        this.toolbarButton.classList.add('disabled');
        this.#enabled = false;
      }
    });
  }

  enabled() {
    super.enabled();
    if (this.#enabled)
      this.#addFrameToSpriteSheet()
    
    this.disabled();
  }

  #addFrameToSpriteSheet() {
    const sheetEditor = this.spriteEditor.spriteSheetEditor;
    const selected = this.spriteEditor.organizer.selected;

    if (selected)
      selected.forEach(frame => {
        const spriteName = frame.spriteName;
        let sprite = sheetEditor.getSprite(spriteName);
        if (!sprite) {
          sheetEditor.addSprite(spriteName, frame.width, frame.height, [Math.floor(frame.width / 2), Math.floor(frame.height / 2)]);
          sprite = sheetEditor.getSprite(spriteName);
        }
        
        sprite.addState(SpriteSheetEditor.DEFAULT_STATE_NAME, [frame.workspaceImage]);
      });
  }
}

class DefaultAddStateToSheet extends DefaultOrganizerButton {
  #enabled = false;
  
  constructor() {
    super('StateToSheet', 'Add selected state to sprite sheet');
  }
  
  get icon() {
    return super.icon + 'state.png';
  }

  get options() {
    return {
      hotkey: 'Shift+Alt+A',
      momentary: true,
      always: ['frameSelection']
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar)
    this.toolbarButton.classList.add('sheet-button','disabled');

    this.spriteEditor.addHandler(this, 'frameSelection', (selection) => {
      if (selection.length === 1 && selection[0].group) {
        this.#enabled = true;
        this.toolbarButton.classList.remove('disabled');
      } else {
        this.#enabled = false;
        this.toolbarButton.classList.add('disabled');
      }
    });
  }

  enabled() {
    super.enabled();

    if (this.#enabled)
      this.#addStateToSpriteSheet()

    this.disabled();
  }

  #addStateToSpriteSheet() {
    const sheetEditor = this.spriteEditor.spriteSheetEditor;
    const selected = this.spriteEditor.organizer.selected;

    if (selected) {
      const frame = selected[0];
      const group = frame.group;
      if (group) {
        const spriteName = frame.spriteName;

        let sprite = sheetEditor.getSprite(spriteName);
        if (!sprite) {
          sheetEditor.addSprite(spriteName, frame.width, frame.height, [Math.floor(frame.width / 2), Math.floor(frame.height / 2)]);
          sprite = sheetEditor.getSprite(spriteName);
        }

        sprite.addState(group.name, group.frameImages, group.fps, 'loop', 'linear');
      }
    }
  }
}

class DefaultPlayPause extends DefaultOrganizerButton {
  #enabled = false;
  #frameReq = null;
  #ttl = 0;
  #nextGen = 0;
  
  constructor() {
    super('PlayPause', 'Play or pause the selected animation state');
  }
  
  get icon() {
    return super.icon + 'play.png';
  }

  get options() {
    return {
      momentary: true,
      always: ['frameSelection']
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar)
    this.toolbarButton.classList.add('sheet-button','disabled');

    this.spriteEditor.addHandler(this, 'frameSelection', (selection) => {
      if (selection.length === 1 && selection[0].group) {
        this.#enabled = true;
        this.toolbarButton.classList.remove('disabled');
      } else {
        this.#enabled = false;
        this.toolbarButton.classList.add('disabled');
      }
    });
  }

  enabled() {
    super.enabled();

    if (this.#enabled)
      this.#playPause()

    this.disabled();
  }

  #nextFrame() {
    if (performance.now() > this.#nextGen) {
      const group = this.organizer.selected[0].group;
      group.frames[group.frameIndex].selected = false;

      const nextFrame = group.frameIndex + 1 < group.frames.length ? group.frameIndex + 1 : 0;
      group.frames[nextFrame].selected = true;
      group.frameIndex = nextFrame;

      this.#nextGen = performance.now() + this.#ttl;
    }

    this.#frameReq = requestAnimationFrame(() => { this.#nextFrame(); });
  }

  #playPause() {
    if (this.#frameReq !== null) {
      cancelAnimationFrame(this.#frameReq);
      this.#frameReq = null;
    } else {
      this.#ttl = Math.floor(1000 / this.organizer.selected[0].group.fps);
      this.#nextGen = 0;
      this.#frameReq = requestAnimationFrame(() => { this.#nextFrame(); });    
    }
  }
}

class DefaultStepFrame extends DefaultOrganizerButton {
  #enabled = false;
  
  constructor() {
    super('StepFrame', 'Step through the selected animation state');
  }
  
  get icon() {
    return super.icon + 'step.png';
  }

  get options() {
    return {
      momentary: true,
      always: ['frameSelection']
    };
  }

  activate(editor, bar) {
    super.activate(editor, bar)
    this.toolbarButton.classList.add('sheet-button','disabled');

    this.spriteEditor.addHandler(this, 'frameSelection', (selection) => {
      if (selection.length === 1 && selection[0].group) {
        this.#enabled = true;
        this.toolbarButton.classList.remove('disabled');
      } else {
        this.#enabled = false;
        this.toolbarButton.classList.add('disabled');
      }
    });
  }

  enabled() {
    super.enabled();

    if (this.#enabled)
      this.#stepFrame()

    this.disabled();
  }

  #stepFrame() {
    const group = this.organizer.selected[0].group;
    group.frames[group.frameIndex].selected = false;

    const nextFrame = group.frameIndex + 1 < group.frames.length ? group.frameIndex + 1 : 0;
    group.frames[nextFrame].selected = true;
    group.frameIndex = nextFrame;
  }
}

// add organizer buttons
const organizerButtons = () => {
  Plugins.getInstance().addOrganizerButtons(
    new DefaultAddFrame(), new DefaultCopy(), new DefaultDelete(),
    { spacer: 15 },
    new DefaultPlayPause(), new DefaultStepFrame(),
    {spacer: 15 },
    new DefaultAddFrameToSheet(), new DefaultAddStateToSheet(),
    {spacer: 20 },
    new DefaultGroupFrames(), new DefaultUngroup()
  );
};

export default organizerButtons;