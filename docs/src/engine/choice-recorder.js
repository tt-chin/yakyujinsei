// QA-REPLAY-01 phase 2a (tasks/QA_REPLAY_PLAN.md §9): keeps, in memory only, every player input that changes the career
// state, so seed + start inputs + steps replay the same career. Pure data: no DOM, no RNG, never reads or writes S.
// Steps (compact encoding, §8-4 R2): c<index> option, r:<abilityKey> allocation row, u undo, x reset, a allocation
// confirm, j<number>/j- entry jersey dialog result/cancel, n<number> board jersey change. Phase 2d (§11) keeps it in the
// year-start save (envelope v4), so a continued career goes on with the same sequence.
export const CHOICE_SEQUENCE_FORMAT='yakyujinsei-choice-sequence';
export const CHOICE_SEQUENCE_SCHEMA=2;
export const CHOICE_STEP=/^(c\d+|r:[a-z]+|u|x|a|j(\d+|-)|n\d+)$/;

export class ChoiceRecorder {
  #gameVersion;#sequence=null;#quiet=0;#onRecord;
  // onRecord runs after every step the sequence takes (or the step that makes it unusable); UX-MOBILE-01 I-2 saves the
  // steps after the year start from it.
  constructor({gameVersion,onRecord=()=>{}}){this.#gameVersion=gameVersion;this.#onRecord=onRecord;}
  // A new career from the title screen.
  start({seed,pos,name}){this.#sequence=this.#create({seed,pos,name},{kind:'START'});}
  // A career continued from a year-start save. The v4 save's sequence (saved) goes on with its own start and from when
  // it fits this career; otherwise (v2/v3 save, or a sequence decodeChoiceSequence drops, §11 Q3) the earlier steps are
  // not known and a new sequence starts at that year. Returns the drop reason, or null.
  resume({seed,pos,name,year,saved=null}){
    const {sequence,reason}=decodeChoiceSequence(saved,{seed,pos,name,year});
    if(reason)console.warn('CHOICE_SEQUENCE_DROPPED',reason);
    this.#sequence=sequence??this.#create({seed,pos,name},{kind:'SAVE',year});
    return reason;
  }
  record(step){
    if(!this.#sequence||this.#quiet)return;
    // A recorder fault must never stop play: the sequence is marked unusable instead of throwing.
    if(typeof step!=='string'||!CHOICE_STEP.test(step)){this.#sequence.invalid=true;this.#notify();return;}
    this.#sequence.steps.push(step);
    this.#notify();
  }
  #notify(){try{this.#onRecord();}catch(error){console.warn('CHOICE_RECORD_LISTENER',error?.message);}}
  // Inputs the product makes itself (the entry jersey prompt confirming the picked number) are not player steps.
  quiet(action){this.#quiet++;try{return action();}finally{this.#quiet--;}}
  snapshot(){return this.#sequence?JSON.parse(JSON.stringify(this.#sequence)):null;}
  #create(start,from){return {format:CHOICE_SEQUENCE_FORMAT,schemaVersion:CHOICE_SEQUENCE_SCHEMA,gameVersion:this.#gameVersion,start:{seed:start.seed,pos:start.pos,name:start.name},from,steps:[]};}
}

// Phase 2c (§12): what a bug report may attach, for a snapshot() of this career. Built field by field so the player name can
// never be included. Only a complete sequence from the career start can be replayed; otherwise the reason is returned.
export const REPORT_CHOICES_LIMIT=16*1024;
export function reportChoiceSequence(sequence){
  if(!sequence?.steps.length)return null;
  if(sequence.from.kind!=='START')return {reason:'SAVE'};
  if(sequence.invalid)return {reason:'INVALID'};
  const {format,schemaVersion,gameVersion,start,steps}=sequence;
  const text=JSON.stringify({format,schemaVersion,gameVersion,start:{seed:start.seed,pos:start.pos},from:{kind:'START'},steps:steps.join(' ')});
  return text.length>REPORT_CHOICES_LIMIT?{reason:'SIZE'}:{text,steps:steps.length};
}

// Phase 2d: the save keeps the steps joined by single spaces in one string, so a long career never meets the save's
// 1024-entry array limit.
export function encodeChoiceSequence(sequence){
  if(sequence===null)return null;
  const {steps,...rest}=sequence;return {...rest,steps:steps.join(' ')};
}
// The saved sequence in recorder form, or null with the reason when it cannot continue this career; the save itself is
// still used (§11 Q3). career is the restored state's {seed,pos,name,year}.
export function decodeChoiceSequence(saved,{seed,pos,name,year}){
  if(saved===null)return {sequence:null,reason:null};
  const drop=reason=>({sequence:null,reason});
  const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const keys=(v,allowed,required=allowed)=>plain(v)&&Object.keys(v).every(k=>allowed.includes(k))&&required.every(k=>Object.hasOwn(v,k));
  if(!keys(saved,['format','schemaVersion','gameVersion','start','from','steps','invalid'],['format','schemaVersion','gameVersion','start','from','steps'])||
     saved.format!==CHOICE_SEQUENCE_FORMAT||saved.schemaVersion!==CHOICE_SEQUENCE_SCHEMA||
     typeof saved.gameVersion!=='string'||!/^\d+\.\d+\.\d+$/.test(saved.gameVersion)||
     (Object.hasOwn(saved,'invalid')&&saved.invalid!==true)||typeof saved.steps!=='string')return drop('CHOICE_SEQUENCE_SHAPE');
  const start=saved.start,from=saved.from;
  if(!keys(start,['seed','pos','name'])||start.seed!==seed||start.pos!==pos||start.name!==name)return drop('CHOICE_SEQUENCE_START');
  const fromStart=keys(from,['kind'])&&from.kind==='START';
  const fromSave=keys(from,['kind','year'])&&from.kind==='SAVE'&&Number.isSafeInteger(from.year)&&from.year>=1&&from.year<=year;
  if(!fromStart&&!fromSave)return drop('CHOICE_SEQUENCE_FROM');
  const steps=saved.steps===''?[]:saved.steps.split(' ');
  if(!steps.every(step=>CHOICE_STEP.test(step)))return drop('CHOICE_SEQUENCE_STEP');
  return {sequence:{...saved,start:{...start},from:{...from},steps},reason:null};
}
