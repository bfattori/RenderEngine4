import DefaultAppPlugin from './DefaultAppPlugin.js';

import ColorUtil from '../ColorUtil.js';
import Plugins from '../Plugins.js';

class ColorTools extends DefaultAppPlugin {
  #headerEl;
  #containerEl;

  constructor() {
    super('ColorTools', 'A set of color tools used across the Sprite Editor');
    this.#headerEl = document.getElementById('color-tools-header');
    this.#containerEl = document.getElementById('color-tools');
  }

  load(editor) {
    super.load(editor);

    editor.addHandler(this, 'fgColor', (color) => { this.#doColorfulStuff(color); });
    editor.addHandler(this, 'recentSwatch', (color) => { this.#doColorfulStuff(color); });
    editor.addHandler(this, 'paletteSwatch', (color) => { this.#doColorfulStuff(color); });
  }

  #makeSwatch(color) {
    const rgba = ColorUtil.getRGBA(color);
    const newSwatch = document.createElement('div');
    newSwatch.classList.add('color-swatch','bg-checkerboard-8');

    // update the palette box
    const fg = document.createElement('div');
    fg.classList.add('fg');
    fg.style.background = color;
    fg.title = `${color}\n${rgba}`;
    newSwatch.appendChild(fg);

    fg.addEventListener('click', (e) => {
      this.spriteEditor.setFgColor(e.target.style.backgroundColor);
    });

    return newSwatch;
  }

  #makeWedge(color, angle) {
    const rgba = ColorUtil.getRGBA(color);
    const newWedge = document.createElement('div');
    newWedge.classList.add('color-wedge');
    newWedge.style.rotate = `${angle}deg`;
    newWedge.style.backgroundColor = color;
    newWedge.title = `${color}\n${rgba}`;

    const fg = document.createElement('div');
    fg.classList.add('fg');
    newWedge.appendChild(fg);

    newWedge.addEventListener('click', (e) => {
      this.spriteEditor.setFgColor(e.target.style.backgroundColor);
    });

    return newWedge;
  }

  #doColorfulStuff(color) {
    this.#headerEl.textContent = 'Color Wheel';
    const color8h = ColorUtil.color8Hex(color);
    const channels = ColorUtil.extractColorChannels(color);
    let hsl = this.#rgbToHsl(channels[0], channels[1], channels[2]);
    
    this.#containerEl.innerHTML = '';

    let group = document.createElement('div');
    group.classList.add('color-wheel-bg', 'bg-checkerboard-24');
    let angle = 0;
    do {
      group.appendChild(this.#makeWedge(this.#getHueComplement(color8h, angle, (channels[3] / 255).toFixed(2)), angle));
      angle += 28;
    } while (angle < 360);
    this.#containerEl.appendChild(group);

    // Shades (color and compliment)
    let bOpts = document.createElement('div');
    bOpts.classList.add('section-title');
    bOpts.textContent = 'Color & Compliment Shades';
    this.#containerEl.appendChild(bOpts);

    group = document.createElement('div');
    for (let lum = 100; lum > 0; lum -= 14) {
      group.appendChild(this.#makeSwatch(`hsla(${hsl[0].toFixed(1)}, ${hsl[1].toFixed(1)}%, ${lum}%, ${(channels[3] / 255).toFixed(2)})`));
    }
    this.#containerEl.appendChild(group);

    group = document.createElement('div');
    let compliment = this.#getHueComplement(color8h, 180, (channels[3] / 255).toFixed(2));
    let cChannels = ColorUtil.extractColorChannels(compliment);
    let hslC = this.#rgbToHsl(cChannels[0], cChannels[1], cChannels[2]);
    for (let lum = 100; lum > 0; lum -= 14) {
      group.appendChild(this.#makeSwatch(`hsla(${hslC[0].toFixed(1)}, ${hslC[1].toFixed(1)}%, ${lum}%, ${(channels[3] / 255).toFixed(2)})`));
    }
    this.#containerEl.appendChild(group);

    bOpts = document.createElement('div');
    bOpts.classList.add('section-title');
    bOpts.textContent = 'Transparencies';
    this.#containerEl.appendChild(bOpts);

    group = document.createElement('div');
    for (let t = 1.0; t > 0.0; t -= 0.14) {
      group.appendChild(this.#makeSwatch(`hsla(${hsl[0].toFixed(1)}, ${hsl[1].toFixed(1)}%, ${hsl[2].toFixed(1)}%, ${t.toFixed(1)})`));
    }
    this.#containerEl.appendChild(group);

    group = document.createElement('div');
    for (let t = 1.0; t > 0.0; t -= 0.14) {
      group.appendChild(this.#makeSwatch(`hsla(${hslC[0].toFixed(1)}, ${hslC[1].toFixed(1)}%, ${hslC[2].toFixed(1)}%, ${t.toFixed(1)})`));
    }
    this.#containerEl.appendChild(group);

  }

  #hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const full = clean.length === 3
      ? clean.replace(/(.)/g, '$1$1')
      : clean;
    const n = parseInt(full, 16);
    return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
  }

  #rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h *= 60;
    }
    return [h, s * 100, l * 100];
  }

  #getHueComplement(hex, offset = 180, alpha = 1) {
    const [r, g, b] = this.#hexToRgb(hex);
    const [h, s, l] = this.#rgbToHsl(r, g, b);
    const nextHue = (h + offset + 360) % 360;
    return `hsla(${nextHue.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%, ${alpha})`;
  }  
}


const colorTools = () => {
  // Load the buttons into the editor toolbar
  Plugins.getInstance().addAppPlugin(new ColorTools());
};

export default colorTools;