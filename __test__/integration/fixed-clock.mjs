// Chargé par le serveur testé (`node --import`) : son horloge démarre à TEST_NOW.
const RealDate = Date;
const offset = RealDate.parse(process.env.TEST_NOW) - RealDate.now();

globalThis.Date = class extends RealDate {
  // Next.js recopie les propriétés propres de Date, pas celles héritées.
  static UTC = RealDate.UTC;
  static parse = RealDate.parse;

  constructor(...args) {
    if (args.length === 0) super(RealDate.now() + offset);
    else super(...args);
  }

  static now() {
    return RealDate.now() + offset;
  }
};
