// UX-MOBILE-01 I-2 (tasks/UX_MOBILE_I2_PLAN.md): the steps recorded after the last year-start save, kept in the save
// store's separate "progress" entry. Resuming replays them through the product from that year start, so no mid-year
// state is stored. Pure data: no DOM, no RNG, no storage.
// It is bound to the save by careerId, year and base (the recorder's step count at that year start) and to the game
// version; it is not sealed, because every step is checked again by the product while it is replayed (§3-1, Q3).
import {CHOICE_STEP} from './choice-recorder.js';

export const PROGRESS_FORMAT='yakyujinsei-progress';
export const PROGRESS_SCHEMA=1;
export const PROGRESS_STEP_LIMIT=4096;

const KEYS=['format','schemaVersion','gameVersion','careerId','year','base','writer','steps'];

// The record for steps (an array of recorder steps), or null when they exceed PROGRESS_STEP_LIMIT.
export function createProgressRecord({gameVersion,careerId,year,base,writer,steps}){
  if(steps.length>PROGRESS_STEP_LIMIT)return null;
  return {format:PROGRESS_FORMAT,schemaVersion:PROGRESS_SCHEMA,gameVersion,careerId,year,base,writer,steps:steps.join(' ')};
}

// The stored steps when the record continues this save in this game version, otherwise null with the reason.
export function readProgressRecord(record,{gameVersion,careerId,year,base}){
  if(record===undefined||record===null)return {steps:null,reason:null};
  const drop=reason=>({steps:null,reason});
  if(typeof record!=='object'||Array.isArray(record)||Object.keys(record).length!==KEYS.length||!KEYS.every(k=>Object.hasOwn(record,k))||
     record.format!==PROGRESS_FORMAT||record.schemaVersion!==PROGRESS_SCHEMA||typeof record.gameVersion!=='string'||
     typeof record.careerId!=='string'||!Number.isSafeInteger(record.year)||!Number.isSafeInteger(record.base)||record.base<0||
     typeof record.writer!=='string'||typeof record.steps!=='string')return drop('PROGRESS_SHAPE');
  if(record.gameVersion!==gameVersion)return drop('PROGRESS_VERSION');
  if(record.careerId!==careerId)return drop('PROGRESS_CAREER');
  if(record.year!==year)return drop('PROGRESS_YEAR');
  if(record.base!==base)return drop('PROGRESS_BASE');
  const steps=record.steps===''?[]:record.steps.split(' ');
  if(steps.length>PROGRESS_STEP_LIMIT)return drop('PROGRESS_SIZE');
  if(!steps.every(step=>CHOICE_STEP.test(step)))return drop('PROGRESS_STEP');
  return {steps,reason:null};
}
