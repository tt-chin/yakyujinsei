// QA-REPLAY-01 phase 2a (tasks/QA_REPLAY_PLAN.md §9): keeps, in memory only, every player input that changes the career
// state, so seed + start inputs + steps replay the same career. Pure data: no DOM, no RNG, never reads or writes S.
// Steps (compact encoding, §8-4 R2): c<index> option, r:<abilityKey> allocation row, u undo, x reset, a allocation
// confirm, j<number>/j- entry jersey dialog result/cancel, n<number> board jersey change. Not saved (phase 2d).
export const CHOICE_SEQUENCE_FORMAT='yakyujinsei-choice-sequence';
export const CHOICE_SEQUENCE_SCHEMA=2;
export const CHOICE_STEP=/^(c\d+|r:[a-z]+|u|x|a|j(\d+|-)|n\d+)$/;

export class ChoiceRecorder {
  #gameVersion;#sequence=null;#quiet=0;
  constructor({gameVersion}){this.#gameVersion=gameVersion;}
  // A new career from the title screen.
  start({seed,pos,name}){this.#sequence=this.#create({seed,pos,name},{kind:'START'});}
  // A career continued from a year-start save: the earlier steps are not known, so a new sequence starts at that year.
  resume({seed,pos,name,year}){this.#sequence=this.#create({seed,pos,name},{kind:'SAVE',year});}
  record(step){
    if(!this.#sequence||this.#quiet)return;
    // A recorder fault must never stop play: the sequence is marked unusable instead of throwing.
    if(typeof step!=='string'||!CHOICE_STEP.test(step)){this.#sequence.invalid=true;return;}
    this.#sequence.steps.push(step);
  }
  // Inputs the product makes itself (the entry jersey prompt confirming the picked number) are not player steps.
  quiet(action){this.#quiet++;try{return action();}finally{this.#quiet--;}}
  snapshot(){return this.#sequence?JSON.parse(JSON.stringify(this.#sequence)):null;}
  #create(start,from){return {format:CHOICE_SEQUENCE_FORMAT,schemaVersion:CHOICE_SEQUENCE_SCHEMA,gameVersion:this.#gameVersion,start:{seed:start.seed,pos:start.pos,name:start.name},from,steps:[]};}
}
