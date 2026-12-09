// Registration days, not career appearances or the old five-year control flag.
export const NPB_REGISTRATION_DAYS=145;
const count=value=>Number.isSafeInteger(value)&&value>=0?value:0;
export function initialNpbRegistration(){return {schemaVersion:1,lifetimeDays:0,sinceExerciseDays:0,hasExercised:false,lifetimeExact:true,progressExact:true,lastAccruedYear:null,lastExerciseYear:null};}
export function validateNpbRegistration(value){
  if(!value||value.schemaVersion!==1||!['lifetimeDays','sinceExerciseDays'].every(k=>Number.isSafeInteger(value[k])&&value[k]>=0)||value.sinceExerciseDays>value.lifetimeDays||!['hasExercised','lifetimeExact','progressExact'].every(k=>typeof value[k]==='boolean')||!(value.lastAccruedYear===null||Number.isSafeInteger(value.lastAccruedYear)&&value.lastAccruedYear>0))throw Error('SAVE_NPB_REGISTRATION');
  if(!value.hasExercised&&value.sinceExerciseDays!==value.lifetimeDays)throw Error('SAVE_NPB_REGISTRATION');
  if(!(value.lastExerciseYear===null||Number.isSafeInteger(value.lastExerciseYear)&&value.lastExerciseYear>0))throw Error('SAVE_NPB_REGISTRATION');
  return value;
}
export function npbRegistration(state={}){
  if(state.npbRegistration)return validateNpbRegistration(state.npbRegistration);
  const seasons=Math.max(count(state.serviceTime?.NPB),count(state.npbFaSeasons)),remainder=count(state.npbRosterDays);
  const lifetimeDays=seasons*145+remainder,hasExercised=state.faUsed===true;
  // The counters overlap. Never sum them or infer service from games/stat totals.
  // Old exercise cleared the season counter but retained up to 144 prior days.
  // Subtract that possible carry from the post-exercise lower bound.
  const sinceExerciseDays=hasExercised?Math.min(lifetimeDays,Math.max(0,count(state.npbFaSeasons)*145+remainder-144)):lifetimeDays;
  return {schemaVersion:1,lifetimeDays,sinceExerciseDays,hasExercised,lifetimeExact:!hasExercised,progressExact:!hasExercised,lastAccruedYear:state.serviceTimeAccruedYear??null,lastExerciseYear:null};
}
export function reconcileNpbRegistration(state){
  if(!state.npbRegistration&&state.org!=='NPB'&&state.faUsed!==true)return null;
  const value=npbRegistration(state);state.npbRegistration=value;
  state.serviceTime??={NPB:0,MLB:0,KBO:0,CPBL:0};
  state.serviceTime.NPB=Math.floor(value.lifetimeDays/145);
  state.npbRosterDays=value.lifetimeDays%145;
  state.npbFaSeasons=Math.floor((value.hasExercised?value.sinceExerciseDays:value.lifetimeDays)/145);
  if(state.org==='NPB')state.faElig=npbFaStatus(state).domestic;
  return value;
}
export function npbFaStatus(state){
  const registration=npbRegistration(state),lifetimeSeasons=Math.floor(registration.lifetimeDays/145),sinceExerciseSeasons=Math.floor(registration.sinceExerciseDays/145);
  const domestic=registration.hasExercised?sinceExerciseSeasons>=4:lifetimeSeasons>=8;
  return {...registration,lifetimeSeasons,sinceExerciseSeasons,domestic,overseas:domestic&&lifetimeSeasons>=9};
}
export function accrueNpbRegistration(state){
  const value=reconcileNpbRegistration(state);
  if(!value)return;
  if(value.lastAccruedYear===state.year||state.serviceTimeAccruedYear===state.year)return;
  if(state.org==='NPB'&&state.lv==='NPB1'&&state.seasonFactor>0){
    const days=Math.round(145*state.seasonFactor);
    value.lifetimeDays+=days;value.sinceExerciseDays+=days;
  }
  value.lastAccruedYear=state.year;reconcileNpbRegistration(state);
}
export function exerciseNpbFa(state,type){
  const status=npbFaStatus(state);
  if(!(type==='DOMESTIC'?status.domestic:type==='OVERSEAS'&&status.overseas))throw Error('NPB_FA_INELIGIBLE');
  const value=reconcileNpbRegistration(state);
  state.npbRegistration={...value,hasExercised:true,sinceExerciseDays:0,progressExact:true,lastExerciseYear:state.year};
  state.faUsed=true;state.faType=type;state.faElig=false;reconcileNpbRegistration(state);
}
export function npbFaTitle(state){
  const s=npbFaStatus(state),total=`通算登録${s.lifetimeSeasons}シーズン${s.lifetimeExact?'':'以上（旧記録）'}`;
  return `${s.domestic?'FA権取得・':''}${total}${s.hasExercised?`｜前回行使後：${s.sinceExerciseSeasons}シーズン${s.progressExact?'':'以上（旧記録）'}`:''}`;
}
