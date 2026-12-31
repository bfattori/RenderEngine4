export default class DefaultActor {
  #type;
  #name;
  #alive = true;
  #pos = [0, 0];

  constructor(type) {
    this.#type = type;
  }

  get type() {
    return this.#type;
  }

  get name() {
    return this.#name;
  }

  set name(name) {
    this.#name = name;
  }

  get position() {
    return this.#pos;
  }

  set position(pos) {
    this.#pos = pos;
  }

  get isAlive() {
    return this.#alive;
  }

  set isAlive(alive) {
    this.#alive = alive;
  }
}