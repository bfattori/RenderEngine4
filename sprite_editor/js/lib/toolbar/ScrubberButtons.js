
import DefaultToolbarButton from './DefaultToolbarButton.js';

class DefaultAnimationButton extends DefaultToolbarButton {
  activate(editor, bar) {
    super.activate(editor, bar);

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
    this.#captureFrame();
    this.disabled();
  }

  //--------------------------------

  #captureFrame() {
    this.spriteEditor.scrubber.addFrame();

  }  
}

class DefaultCopyFrame extends DefaultAnimationButton {
  constructor() {
    super('DupeFrame', 'Copy current frame\nas a new frame');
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
    this.#copyFrame();
    this.disabled();
  }

  //--------------------------------

  #copyFrame() {
    this.spriteEditor.scrubber.copyFrame();
  }  
}

class DefaultDeleteFrame extends DefaultAnimationButton {
  constructor() {
    super('DeleteFrame', 'Delete the current frame');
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
    this.#deleteFrame();
    this.disabled();
  }

  //--------------------------------

  #deleteFrame() {
    this.spriteEditor.scrubber.deleteFrame();
  }  
}

class DefaultSaveAsAnimation extends DefaultAnimationButton {
  constructor() {
    super('SaveAnimation', 'Save the animation to the sprite sheet');
  }
  
  get icon() {
    return super.icon + 'filmstrip.png';
  }

  get options() {
    return {
      hotkey: 'Alt+S',
      momentary: true
    };
  }

  enabled() {
    super.enabled();
    this.#saveFrames();
    this.disabled();
  }

  //--------------------------------

  #saveFrames() {
    this.spriteEditor.scrubber.saveAnimation();
  }  
}


export {
  DefaultAddFrame,
  DefaultCopyFrame,
  DefaultDeleteFrame,
  DefaultSaveAsAnimation
};