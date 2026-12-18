// META-DAILY-01: the daily seed is a plain string from the Japan date; it only fills the seed field.
// No RNG, game state, storage or URL writes: starting a career reads #seed-show as for a typed seed.
const JAPAN_DATE=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'});

function japanDate(now){
  const part=Object.fromEntries(JAPAN_DATE.formatToParts(now).map(({type,value})=>[type,value]));
  return {year:part.year,month:part.month,day:part.day};
}
export function dailySeed(now=new Date()){
  const {year,month,day}=japanDate(now);
  return `daily-${year}-${month}-${day}`;
}
export function dailyLabel(now=new Date()){
  const {month,day}=japanDate(now);
  return `今日のシード（${Number(month)}/${Number(day)}）`;
}
export function initializeDailySeed({documentRef=document,now=()=>new Date()}={}){
  const trigger=documentRef.getElementById('seed-daily'),field=documentRef.getElementById('seed-show');
  if(!trigger||!field)return;
  trigger.textContent=dailyLabel(now());
  trigger.addEventListener('click',event=>{
    event.preventDefault();
    const current=now();
    field.value=dailySeed(current);
    trigger.textContent=dailyLabel(current);
  });
}
