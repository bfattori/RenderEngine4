import TileMapEditor from '../../TileMapEditor.js';

export default class Util {

  static openWindow(id, title, content = null, width, height, max, min) {
    const newWindow = TileMapEditor.getInstance().windowManager.open(id, title, width, height, max, min);
    if (content === null) {
      content = document.createElement('p');
      content.style.color = '#8b93a5';
      content.textContent = `${title} window (content to be implemented).`;
    } else if (typeof content === 'string') {
      // render out the state
      const d = document.createElement('div');
      d.classList.add('window-content-container');
      d.innerHTML = content;
      content = d;
    }

    newWindow.setContent(content);
    return newWindow;
  }

}