import Filtering, { FilterKernels, FilterTools } from './Kernels.js';

export default class Filters {
  #filterFn;
  #editor;

  constructor(spriteEditor) {
    this.#editor = spriteEditor;
  }

  get spriteEditor() {
    return this.#editor;
  }

  get grid() {
    return this.#editor.grid;
  }

  loadFilters() {
    const select = document.getElementById('filter-list');
    select.addEventListener('change', (e) => {
      const v = e.target.selectedOptions[0].value.split(':');
      this.#selectFilter(v[0], v[1]);
    });

    let header = document.createElement('optgroup');
    header.label = 'Image Filters'
    select.appendChild(header);
    Object.keys(FilterKernels).forEach(k => {
      const opt = document.createElement('option');
      opt.label = k;
      opt.value = `image:${k}`;
      select.appendChild(opt);
    });

    header = document.createElement('optgroup');
    header.label = 'Color Adjustment'
    select.appendChild(header);
    Object.keys(FilterTools).forEach(k => {
      const opt = document.createElement('option');
      opt.label = k;
      opt.value = `tool:${k}`;
      select.appendChild(opt);
    });

    this.#selectFilter('image', 'Blur');
  }

  /**
   * Get the DOM elements associated with the variable name
   * @param {String} varB - The variable name
   * @returns {...HTMLInputElement} The DOM elements 
   */
  #getInputsForVariable(varB) {
    const tool = document.getElementById('tool-inputs');
    let inp = tool.querySelectorAll(`input[name=${varB}]`);
    if (inp.length === 0)
      inp = tool.querySelectorAll(`select[name=${varB}]`);

    return inp;
  }

  /**
   * Get the value from the DOM element for the variable name
   * @param {String} varB - The variable name
   * @returns {String} The value of the variable
   */
  #getValueForVariable(varB) {
    let inp = this.#getInputsForVariable(varB);
    if (inp.length === 0) {
      throw new Error(`No input found for variable "${varB}"`);
    } else if (inp.length === 1) {
      inp = inp.item(0);
    } else {
      let tmp;
      inp.forEach(el => {
        if (el.checked)
          tmp = el;
      });
      inp = tmp;
    }

    return inp.value;
  }

  /**
   * Make the named filter active
   * @param {String} type - The filter type: `image` or `tool`
   * @param {String} name - The name of the filter
   */
  #selectFilter(type, name) {
    const btn = document.getElementById('apply-filter');
    const tool = document.getElementById('tool-inputs');

    if (this.#filterFn)
      btn.removeEventListener('click', this.#filterFn);

    // show input display
    tool.classList.add('visible');    // Filter tool inputs
    tool.replaceChildren();

    const filter = type === Filtering.TYPE.Tool ? FilterTools[name] : FilterKernels[name];
    const vars = filter.inputs ? filter.inputs.map(e => e.var) : null;

    this.#filterFn = () => { 
      this.spriteEditor.triggerHandler('captureUndo');

      const preMult = document.getElementById('filter-premult').checked;

      const fields = {};
      if (vars)
        vars.forEach(varB => {
          fields[varB] = this.#getValueForVariable(varB);
        });

      const matrix = filter.filter ? filter.filter(fields) : filter.matrix(fields);
      let result;

      // what are we filtering? The whole sprite, just the layer, a selection within the layer?
      const allLayers = document.getElementById('filter-sprite').checked;

      switch (type) {
        case Filtering.TYPE.Image: 
          result = !filter.colorspace ? 
            Filtering.apply2dKernel(this.spriteEditor.organizer.currentFrame.activeLayerImageData, matrix.matrix, matrix.divisor, matrix.offset, preMult) :
            Filtering.applyColorSpace(this.spriteEditor.organizer.currentFrame.activeLayerImageData, matrix, preMult);
          break;
        case Filtering.TYPE.Tool:
          result = Filtering.applyColorSpace(this.spriteEditor.organizer.currentFrame.activeLayerImageData, matrix, preMult);
          break;
      }
      this.grid.loadContentsFromImage(result, false);
      this.spriteEditor.refreshPreview();
      this.spriteEditor.triggerHandler('filtered');
    };

    // build the user inputs and wire them up
    if (filter.inputs) {
      filter.inputs.forEach(input => {

        let i = document.createElement('div');
        let label = document.createElement('label');
        label.textContent = `${input.name}: `;

        let el, delayed = [];

        if ([Filtering.INPUTS.slider,
            Filtering.INPUTS.text,
            Filtering.INPUTS.select].includes(input.type)) {
          el = document.createElement(input.type === Filtering.INPUTS.select ? Filtering.INPUTS.select : 'input');
          el.id = `filter-input-${input.var}`;
          el.name = input.var;
          el.value = input.val;
        }

        if (![Filtering.INPUTS.select, 
              Filtering.INPUTS.oneOf, 
              Filtering.INPUTS.manyOf].includes(input.type))
          el.type = input.type;

        switch(input.type) {
          case Filtering.INPUTS.slider:
            el.min = input.min;
            el.max = input.max;
            if (input.decimal)
              el.step = input.stepSize || 0.01;
            else
              el.step = input.stepSize || 1;
            
            if (input.low || input.high) {
              const temp = document.createElement('div');
              temp.classList.add('labeled-slider');
              temp.appendChild(el);
              el = temp;

              if (input.low) {
                const prefix = document.createElement('div');
                prefix.classList.add('slider-prefix');
                prefix.textContent = input.low;
                el.appendChild(prefix);
              }

              if (input.high) {
                const suffix = document.createElement('div');
                suffix.classList.add('slider-suffix');
                suffix.textContent = input.high;
                el.appendChild(suffix);
              }
            }
            break;
          case Filtering.INPUTS.text:
            el.maxLength = input.len || 10;
            el.placeholder = input.placeholder || '';
            break;
          case Filtering.INPUTS.select:
            input.options.forEach(option => {
              const opt = document.createElement('option');
              opt.value = option;
              opt.textContent = option;
              el.appendChild(opt);
            });
            break;

          case Filtering.INPUTS.oneOf:
            el = document.createElement('span');
            input.options.forEach(opt => {
              const radio = document.createElement('input');
              radio.type = 'radio';
              radio.name = input.var;
              radio.value = opt;
              if (opt === input.selected) {
                radio.checked = true;  
              }
              el.appendChild(radio);
              let spn = document.createElement('span');
              spn.classList.add('radio-option');
              spn.textContent = opt;
              el.appendChild(spn);
            });
            break;
          case Filtering.INPUTS.manyOf:
            el = document.createElement('span');
            input.options.forEach(opt => {
              const check = document.createElement('input');
              check.type = 'checkbox';
              check.name = input.var;
              check.value = opt;
              if (opt === input.selected) 
                check.checked = true;  
              el.appendChild(check);
              let spn = document.createElement('span');
              spn.classList.add('check-option');
              spn.textContent = opt;
              el.appendChild(spn);
            });
            break;
        }

        if (input.when) {
          // only visible when the named input has one of the values
          delayed.push(((when,  varName, values) => {
            // an iife to setup the inputs
            return () => {
              // disable the target(s) when the selected option 
              // does not match any item in values
              const inputs = this.#getInputsForVariable(when);
              const targets = this.#getInputsForVariable(varName);
              inputs.forEach(elm => {
                elm.addEventListener('change', () => {
                  const enabled = values.includes(this.#getValueForVariable(when)); 
                  targets.forEach(t => t.disabled = !enabled);
                });
              });

              // set the default
              const curValue = this.#getValueForVariable(when);
              if (!values.includes(curValue)) {
                targets.forEach(t => t.disabled = true);
              }
            }
          })(input.when, input.var, input.is));
        }

        label.appendChild(el);

        if (input.suffix) {
          const sufSpan = document.createElement("span");
          sufSpan.textContent = input.suffix;
          label.appendChild(sufSpan);
        }

        if (input.type === Filtering.INPUTS.slider) {
            const vis = document.createElement('span');
            vis.classList.add('slider-val');
            vis.textContent = input.val;
            el.addEventListener('input', e => {
              vis.textContent = e.target.value;
            });
            el.after(vis);
        }

        i.appendChild(label);
        tool.appendChild(i);

        while(delayed.length > 0) {
          delayed.shift()();
        }
      });
    }

    btn.addEventListener('click', this.#filterFn);
  }
}
