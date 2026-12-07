
import DefaultToolbarButton from './DefaultToolbarButton.js';
import { TrackItem, Frame, FrameGroup } from '../app/Scrubber.js';

class DefaultAnimationButton extends DefaultToolbarButton {
  #scrubber;

  get scrubber() {
    return this.#scrubber;
  }

  activate(editor, bar) {
    super.activate(editor, bar);
    this.#scrubber = editor.scrubber;

    this.toolbarButton.classList.add('anim');
  }
}

class DefaultAddFrame extends DefaultAnimationButton {
  constructor() {
    super('AddFrame', 'Add a new, empty frame');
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
    this.spriteEditor.scrubber.addTrackItem();
    this.spriteEditor.grid.clear();
    this.disabled();
  }
}

class DefaultCopy extends DefaultAnimationButton {
  constructor() {
    super('CopyItems', 'Copy selected items into new items at the end of the track');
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
    this.spriteEditor.triggerHandler('trackCopy', this.scrubber.selected, this.scrubber.trackLength);

    this.scrubber.selected.forEach(item => {
      this.scrubber.addTrackItem(item.type, item);
    });

    this.scrubber.grid.updatePreview();
  }
}

class DefaultDelete extends DefaultAnimationButton {
  constructor() {
    super('DeleteItem', 'Delete selection from the scrubber');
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
    if (this.scrubber.selected.length === 0) return;
    if (this.#okayToDelete()) {
      this.spriteEditor.triggerHandler('trackDelete', this.scrubber.selected);
      let items = this.scrubber.selected.toReversed();
      items.forEach(item => {
        this.scrubber.track.splice(item.trackIndex, 1);
      });

      const lowest = items[0].trackIndex;
      if (lowest > this.scrubber.trackLength - 1)
        this.scrubber.trackIndex = this.scrubber.trackLength - 1;
      else 
        this.scrubber.update(); // prevent double update
    }
  }  

  #okayToDelete() {
    return window.confirm('Are you sure you want to the selected items?');
  }
}

class DefaultGroupFrames extends DefaultAnimationButton {
  constructor() {
    super('GroupFrames', 'Group frames into an animation state');
  }
  
  get icon() {
    return super.icon + 'filmstrip.png';
  }

  get options() {
    return {
      hotkey: 'G',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#groupFrames(this.scrubber.selected);
    this.disabled();
  }

  //--------------------------------

  #groupFrames(selection) {
    if (selection.find(item => item.type === TrackItem.FrameGroup)) {
        alert('Cannot add a group to another group - Only frames');
        return;
    }

    // frames must be sequential
    if (selection.length > 1) {
      const seq = selection.every((item, i) => i === 0 || item.trackIndex === selection[i - 1].trackIndex + 1);
      if (!seq) {
        alert(`The selected frames aren't sequential!`);
        return;
      }
    }

    // ask for a name to give the group
    // ...
    let name = window.prompt('Enter a name for your group: ', 'New Group');

    // find the lowest track index
    let sorted = selection.map(item => item.trackIndex);
    sorted = sorted.sort();
    const lowest = sorted[0], len = sorted.length;

    const frameGroup = new FrameGroup(this.scrubber, name, lowest, selection);

    // splice out the selected frames from the scrubber's frame array
    this.scrubber.track.splice(lowest, len);

    // splice in the frame group
    this.scrubber.insertTrackItem(lowest, TrackItem.FrameGroup, frameGroup, false);
    this.spriteEditor.triggerHandler('group', selection, lowest, frameGroup);
  }
}

export {
  DefaultAddFrame,
  DefaultCopy,
  DefaultDelete,
  DefaultGroupFrames
};