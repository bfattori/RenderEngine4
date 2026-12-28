/**
 * EditorWindow / WindowManager
 * ----------------------
 * OS-like window used to keep the workarea uncluttered. Features:
 *  - title bar with minimize + close buttons,
 *  - drag the window by its title bar; docks (snaps) flush to the edges of
 *    the workspace when moved close to them,
 *  - resize by dragging any edge or the bottom-right corner,
 *  - minimizing shrinks the window to a labelled rectangle with a close
 *    button; minimized dialogs line up along the bottom of the workspace,
 *  - clicking a minimized rectangle restores the dialog.
 *
 * Content is intentionally empty -- functionality is populated later via
 * WindowManager.get(id).content or EditorWindow.setContent(node).
 */

const DOCK_THRESHOLD = 28; // px from an edge to snap/dock

class EditorWindow {
  #manager;
  #id;
  #el;
  #titleBar;
  #content;
  #minimized = false;
  #closed = false;
  #dock = null; // 'left' | 'right' | 'top' | 'bottom' | null

  constructor(manager, id, title, width = 320, height = 220, max = null, min = null) {
    this.#manager = manager;
    this.#id = id;

    this.#el = document.createElement('section');
    this.#el.className = 'tm-dialog';
    this.#el.dataset.dialog = id;
    this.#el.style.left = `${40 + manager.dialogs.size * 24}px`;
    this.#el.style.top = `${40 + manager.dialogs.size * 24}px`;
    this.#el.style.width = `${width}px`;
    this.#el.style.height = `${height}px`;
    if (max) {
      this.#el.style.maxWidth = `${max[0] ? max[0] + 'px' : ''}`;
      this.#el.style.maxHeight = `${max[1]? max[1] + 'px' : ''}`;
    }
    if (min) {
      this.#el.style.minWidth = `${min[0] ? min[0] + 'px' : ''}`;
      this.#el.style.minHeight = `${min[1]? min[1] + 'px' : ''}`;
    }

    this.#titleBar = document.createElement('header');
    this.#titleBar.className = 'tm-dialog-titlebar';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'tm-dialog-title';
    titleSpan.textContent = title;

    const minimizeBtn = document.createElement('button');
    minimizeBtn.className = 'tm-dialog-min';
    minimizeBtn.textContent = '–';
    minimizeBtn.title = 'Minimize';
    minimizeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.minimize();
    });

    const closeBtn = document.createElement('button');
    closeBtn.className = 'tm-dialog-close';
    closeBtn.textContent = '✕';
    closeBtn.title = 'Close';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });

    this.#titleBar.append(titleSpan, minimizeBtn, closeBtn);

    this.#content = document.createElement('div');
    this.#content.className = 'tm-dialog-content';

    this.#el.append(this.#titleBar, this.#content);

    this.#bindDrag();
    this.#bindResize();
    this.#el.addEventListener('pointerdown', () => this.#manager.bringToFront(this), true);
  }

  get id() { return this.#id; }
  get element() { return this.#el; }
  get content() { return this.#content; }
  get minimized() { return this.#minimized; }
  get closed() { return this.#closed; }
  get dock() { return this.#dock; }

  setContent(node) {
    this.#content.replaceChildren(node);
  }

  setTitle(title) {
    this.#titleBar.querySelector('.tm-dialog-title').textContent = title;
  }

  minimize() {
    if (this.#minimized) return;
    this.#minimized = true;
    this.#el.classList.add('tm-minimized');
    this.#manager.layoutMinimized();
  }

  restore() {
    if (!this.#minimized) return;
    this.#minimized = false;
    this.#el.classList.remove('tm-minimized');
    this.#el.style.left = '';
    this.#el.style.top = '';
    this.#manager.layoutMinimized();
    this.#manager.bringToFront(this);
  }

  close() {
    if (this.#closed) return;
    this.#closed = true;
    this.#el.remove();
    this.#manager.remove(this);
  }

  // ------------------------------------------------------------ dragging

  #bindDrag() {
    this.#titleBar.addEventListener('pointerdown', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      e.preventDefault();
      const startX = e.clientX, startY = e.clientY;
      const rect = this.#el.getBoundingClientRect();
      const layerRect = this.#manager.layer.getBoundingClientRect();
      const offX = startX - rect.left;
      const offY = startY - rect.top;
      this.#dock = null;
      this.#el.classList.remove('tm-docking');

      const move = (ev) => {
        let x = ev.clientX - layerRect.left - offX;
        let y = ev.clientY - layerRect.top - offY;
        // Dock to edges when moved close.
        let dock = null;
        if (ev.clientX - layerRect.left < DOCK_THRESHOLD) dock = 'left';
        else if (layerRect.right - ev.clientX < DOCK_THRESHOLD) dock = 'right';
        if (ev.clientY - layerRect.top < DOCK_THRESHOLD) dock = 'top';
        if (layerRect.bottom - ev.clientY < DOCK_THRESHOLD) dock = 'bottom';
        this.#dock = dock;
        this.#el.classList.toggle('tm-docking', !!dock);
        x = Math.max(-rect.width + 60, Math.min(x, layerRect.width - 60));
        y = Math.max(0, Math.min(y, layerRect.height - 30));
        this.#el.style.left = `${x}px`;
        this.#el.style.top = `${y}px`;
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        this.#applyDock();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
  }

  #applyDock() {
    this.#el.classList.remove('tm-docking');
    if (!this.#dock) return;
    const rect = this.#el.getBoundingClientRect();
    const layerRect = this.#manager.layer.getBoundingClientRect();
    switch (this.#dock) {
      case 'left':
        this.#el.style.left = '0px';
        this.#el.style.top = '0px';
        this.#el.style.height = `${layerRect.height}px`;
        break;
      case 'right':
        this.#el.style.left = `${layerRect.width - rect.width}px`;
        this.#el.style.top = '0px';
        this.#el.style.height = `${layerRect.height}px`;
        break;
      case 'top':
        this.#el.style.left = '0px';
        this.#el.style.top = '0px';
        this.#el.style.width = `${layerRect.width}px`;
        break;
      case 'bottom':
        this.#el.style.left = '0px';
        this.#el.style.top = `${layerRect.height - rect.height}px`;
        this.#el.style.width = `${layerRect.width}px`;
        break;
    }
  }

  // ------------------------------------------------------------ resizing

  #bindResize() {
    const handles = ['n', 's', 'e', 'w', 'se'];
    for (const dir of handles) {
      const handle = document.createElement('div');
      handle.className = `tm-resize tm-resize-${dir}`;
      handle.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.#minimized) return;
        const startX = e.clientX, startY = e.clientY;
        const rect = this.#el.getBoundingClientRect();
        const move = (ev) => {
          let { left, top } = rect;
          let width = rect.width, height = rect.height;
          const dx = ev.clientX - startX, dy = ev.clientY - startY;
          if (dir.includes('e')) width = Math.max(160, rect.width + dx);
          if (dir.includes('s')) height = Math.max(100, rect.height + dy);
          if (dir.includes('w')) { width = Math.max(160, rect.width - dx); left = rect.left + dx; }
          if (dir.includes('n')) { height = Math.max(100, rect.height - dy); top = rect.top + dy; }
          const layerRect = this.#manager.layer.getBoundingClientRect();
          this.#el.style.left = `${left - layerRect.left}px`;
          this.#el.style.top = `${top - layerRect.top}px`;
          this.#el.style.width = `${width}px`;
          this.#el.style.height = `${height}px`;
        };
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      });
      this.#el.appendChild(handle);
    }
  }
}

export default class WindowManager {
  #editor;
  #layer;
  #dialogs = new Map();
  #z = 10;

  /** @param {HTMLElement} layer absolutely-positioned overlay over the workspace */
  constructor(tileMapEditor, layer) {
    this.#editor = tileMapEditor;
    this.#layer = layer;
  }

  get tileMapEditor() {
    return this.#editor;
  }

  get layer() { return this.#layer; }

  get dialogs() { return this.#dialogs; }

  /** Open (or focus) a dialog. Returns the Dialog. */
  open(id, title, width, height, max, min) {
    let dialog = this.#dialogs.get(id);
    if (dialog && !dialog.closed) {
      if (dialog.minimized) dialog.restore();
      this.bringToFront(dialog);
      return dialog;
    }
    dialog = new EditorWindow(this, id, title || id, width, height, max, min);
    this.#dialogs.set(id, dialog);
    this.#layer.appendChild(dialog.element);
    this.bringToFront(dialog);
    return dialog;
  }

  close(id) {
    const dialog = this.#dialogs.get(id);
    if (dialog) dialog.close();
  }

  remove(dialog) {
    this.#dialogs.delete(dialog.id);
    this.layoutMinimized();
  }

  bringToFront(dialog) {
    this.#z += 1;
    dialog.element.style.zIndex = String(this.#z);
    self.mapEditor.isEditingText = true;
  }

  /** Line minimized dialogs up along the bottom of the workspace. */
  layoutMinimized() {
    let x = 0;
    for (const dialog of this.#dialogs.values()) {
      if (dialog.minimized) {
        dialog.element.style.left = `${x}px`;
        dialog.element.style.top = '';
        dialog.element.style.bottom = '0px';
        x += 140;
      } else {
        dialog.element.style.bottom = '';
      }
    }
  }
}

export { EditorWindow };