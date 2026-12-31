const fakeNames = ['Alex','Bailey','Blair','Blake','Cameron','Casey','Charlie','Corey','Dana','Devin',
'Drew','Jamie','Jesse','Jordan','Kelly','Lee','Morgan','Robin','Sam','Taylor','Avery','Dakota','Dylan',
'Eden','Elliot','Emerson','Finley','Harper','Hayden','Kai','Kendall','Kennedy','Logan','Parker','Peyton',
'Quinn','Reese','Remy','Riley','Sawyer','Skyler','Tatum','Arden','Ash','Phoenix','River','Rowan','Sage',
'Shiloh','Wren'];

export default class DefaultActor {
  #type;
  #name;
  #alive = true;
  #pos = [0, 0];

  constructor(type) {
    this.#type = type;
    this.#name = fakeNames[Math.floor(Math.random() * 50)];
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