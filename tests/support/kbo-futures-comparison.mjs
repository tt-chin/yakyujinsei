// COPY-KBO-FUTURES-01 (2.17.2, approved 2026-12-19): the KBO2 level name changed from KBOフューチャース to
// KBOフューチャーズ. For historical career comparisons only: maps the candidate's new name back to the baseline
// spelling, so every other value is still compared strictly. Never call on live S or RNG.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';

export const KBO_FUTURES_NEW='KBOフューチャーズ';
export const KBO_FUTURES_OLD='KBOフューチャース';

// True when the baseline predates 2.17.2: its product source lacks the new name.
// Search docs/src only; tasks/ and docs/reviews quote the new name before it shipped.
export function baselineNeedsKboFutures(ref,root=process.cwd()){
  try{execFileSync('git',['grep','-q','-F',KBO_FUTURES_NEW,ref,'--','docs/src'],{cwd:root,stdio:'ignore'});return false;}
  catch(error){if(error.status===1)return true;throw error;}
}

// Career = {actions:[{action,before,after,beforeState,afterState}],state,...} as recorded by the exact-career E2Es
// (before/after = sha256 of JSON.stringify of the state). Returns {career, hits}: hits counts projected strings.
// A step hash is recomputed only when its state changed, so untouched steps keep the recorded hash.
export function projectKboFuturesCareer(career){
  let hits=0;
  const map=value=>{
    if(typeof value==='string'){
      if(value.includes(KBO_FUTURES_OLD))throw Error('KBO_FUTURES_OLD_NAME_IN_CANDIDATE');
      if(!value.includes(KBO_FUTURES_NEW))return value;
      hits++;return value.split(KBO_FUTURES_NEW).join(KBO_FUTURES_OLD);
    }
    if(Array.isArray(value))return value.map(map);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>{
      if(key.includes(KBO_FUTURES_OLD))throw Error('KBO_FUTURES_OLD_NAME_IN_CANDIDATE');
      if(key.includes(KBO_FUTURES_NEW)){hits++;key=key.split(KBO_FUTURES_NEW).join(KBO_FUTURES_OLD);}
      return [key,map(item)];
    }));
    return value;
  };
  const hash=state=>createHash('sha256').update(JSON.stringify(state)).digest('hex');
  const step=row=>{
    const beforeState=map(row.beforeState),afterState=map(row.afterState);
    return {...row,action:map(row.action),
      before:isDeepStrictEqual(beforeState,row.beforeState)?row.before:hash(beforeState),
      after:isDeepStrictEqual(afterState,row.afterState)?row.after:hash(afterState),
      beforeState,afterState};
  };
  const projected={...career,actions:career.actions.map(step),state:map(career.state)};
  return {career:projected,hits};
}
