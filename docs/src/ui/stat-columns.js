// UI-STAT-LAYOUT-01: shared stat column labels and value formatting for the sidebar/mobile summary and the yearly table.
// Pure read-only formatting of existing season (S.log[].st) and level-total (statsByLevel) objects. No DOM, state or RNG.
// Callers pass only rows that have an st object: amateur rows (no st) and non-PRO rehab rows (st:null) are shown by their line.
import {fmtIP,slgOf} from './stat-format.js';

export const ESTIMATE_NOTE='長打率・OPSは二塁打・三塁打を記録しないための推定値';

const col=(key,label,rate=false)=>Object.freeze({key,label,rate});
const list=(...cols)=>Object.freeze(cols);

const YEARLY_HITTER=list(col('G','試合'),col('PA','打席'),col('AB','打数'),col('H','安打'),col('HR','本塁打'),col('RBI','打点'),col('SB','盗塁'),col('BB','四球'),
  col('avg','打率',true),col('obp','出塁率',true),col('slg','長打率',true),col('ops','OPS',true),col('DEF','守備貢献（推定）'));
const YEARLY_PITCHER=list(col('G','登板'),col('W','勝利'),col('L','敗戦'),col('SV','セーブ'),col('HLD','ホールド'),col('IP','投球回'),col('SO','奪三振'),col('BB','与四球'),
  col('era','防御率',true),col('whip','WHIP',true));
const SUMMARY_HITTER=list(col('AB','打数'),col('avg','打率',true),col('HR','本塁打'),col('RBI','打点'),col('SB','盗塁'),col('ops','OPS',true));
const SUMMARY_PITCHER=list(col('G','登板'),col('WL','勝敗'),col('era','防御率',true),col('IP','投球回'),col('SO','奪三振'),col('whip','WHIP',true));
const KEY_HITTER=list(col('avg','打率',true),col('HR','本塁打'),col('RBI','打点'));
const KEY_PITCHER=list(col('era','防御率',true),col('WL','勝敗'),col('SO','奪三振'));
// Batch 2 (plan E4): level totals = 年数 + the yearly columns (hitters thereby gain 打数/四球, decision 8).
const TOTAL_HITTER=list(col('yr','年数'),...YEARLY_HITTER),TOTAL_PITCHER=list(col('yr','年数'),...YEARLY_PITCHER);
// Batch 2 (plan E6): international totals keep their fields, rates last. S.intlStat has no BB, so no WHIP/OBP.
const INTL_HITTER=list(col('G','出場'),col('PA','打席'),col('H','安打'),col('HR','本塁打'),col('RBI','打点'),col('avg','打率',true));
const INTL_PITCHER=list(col('G','出場'),col('IP','投球回'),col('W','勝利'),col('SV','セーブ'),col('SO','奪三振'),col('era','防御率',true));

export function yearlyColumns(isPitcher){return isPitcher?YEARLY_PITCHER:YEARLY_HITTER;}
export function summaryColumns(isPitcher){return isPitcher?SUMMARY_PITCHER:SUMMARY_HITTER;}
export function keyColumns(isPitcher){return isPitcher?KEY_PITCHER:KEY_HITTER;}
export function totalColumns(isPitcher){return isPitcher?TOTAL_PITCHER:TOTAL_HITTER;}
export function intlColumns(isPitcher){return isPitcher?INTL_PITCHER:INTL_HITTER;}

const NONE='—';
const num=value=>Number(value)||0;
const rate3=value=>value.toFixed(3).replace(/^0/,'');
const finiteRate3=value=>Number.isFinite(value)?rate3(value):NONE;
// A season row keeps its simulated rate (what the season card showed); a level total has none and is computed.
const stored=(st,key,compute)=>Number.isFinite(st[key])?st[key]:compute();
const obpOf=st=>(num(st.H)+num(st.BB))/num(st.PA);

const COUNT_KEYS=new Set(['yr','G','PA','AB','H','HR','RBI','SB','BB','W','L','SV','HLD','SO']);

export function formatStat(key,st){
  if(COUNT_KEYS.has(key))return String(num(st[key]));
  switch(key){
    case 'WL':return `${num(st.W)}勝${num(st.L)}敗`;
    case 'IP':return fmtIP(num(st.IP));
    case 'DEF':{const def=num(st.DEF);return def>0?'+'+def:String(def);}
    case 'avg':return num(st.AB)>0?rate3(stored(st,'avg',()=>num(st.H)/num(st.AB))):NONE;
    case 'obp':return num(st.PA)>0?rate3(obpOf(st)):NONE;
    case 'slg':return num(st.AB)>0?finiteRate3(slgOf(st)):NONE;
    case 'ops':return num(st.AB)>0?finiteRate3((num(st.PA)>0?obpOf(st):0)+slgOf(st)):NONE;
    case 'era':return num(st.IP)>0?stored(st,'era',()=>num(st.ER)*9/num(st.IP)).toFixed(2):NONE;
    case 'whip':return num(st.IP)>0?stored(st,'WHIP',()=>(num(st.H)+num(st.BB))/num(st.IP)).toFixed(2):NONE;
    default:throw new Error('unknown stat column: '+key);
  }
}
