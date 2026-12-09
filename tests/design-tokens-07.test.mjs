// UI-DESIGN-TOKENS-07 (tasks/DESIGN_SYSTEM_PLAN.md §15 T5): the share image takes its font families from the --sans/--mono
// tokens. The original canvas font assignments retain their sizes; one approved subtitle-fit assignment uses --sans, and the shared
// stat-table renderer (UI-STAT-LAYOUT-01 batch 2, F4) replaces the 4 fixed table mono sites (the 国際大会通算 one since the PR #165 review) with 4 sites that step
// the size down to fit. readThemeFonts
// trims the computed values and throws when a token is missing. Font loading and drawing are proven by design-tokens-07-e2e.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readThemeFonts} from '../docs/src/ui/share-image.js';

const src=readFileSync(new URL('../docs/src/ui/share-image.js',import.meta.url),'utf8');
let pass=0;const test=(name,fn)=>{fn();pass++;console.log('PASS '+name);};

test('no generic font family literal is left in share-image.js',()=>{
  assert.doesNotMatch(src,/sans-serif|monospace/);
});
test('the original canvas fonts stay exact; the extra sites fit the subtitle (sans) and the stat tables (mono, F4)',()=>{
  const all=[...src.matchAll(/c\.font=([^;]*);/g)].map(m=>m[1]);
  const fit="(Math.floor(15*(W-PAD*2)/subtitleWidth*10)/10)+'px '+sans";
  assert.equal(all.filter(v=>v===fit).length,1,'one exact approved subtitle fit site');
  // UI-STAT-LAYOUT-01 batch 2 F4 (approved 2026-12-05): drawStatTable measures and draws its head (bold) and rows at a size that
  // starts at 12/13px and steps down to fit; it replaces the former 13px head/row ternary and the bold 12px / 12px yearly sites.
  // PR #165 review (2026-12-05, option A): the 国際大会通算 table uses it too, replacing its fixed 13px head/row ternary.
  const table=["'bold '+px+'px '+mono","px+'px '+mono"];
  for(const v of table)assert.equal(all.filter(x=>x===v).length,2,'stat table site '+v);
  const sites=all.filter(v=>v!==fit&&!table.includes(v));assert.equal(sites.length,16);
  assert.equal(sites.filter(v=>/\+sans$/.test(v)).length,13,'sans sites');
  assert.equal(sites.filter(v=>/\+mono$/.test(v)).length,3,'mono sites');
  assert.deepEqual(sites.filter(v=>!/px '\+(sans|mono)$/.test(v)),[],'every site ends in "<n>px "+token');
  assert.deepEqual(sites.map(v=>v.match(/(\d+)px/)?.[1]??'size').sort(),
    ['11','11','12','12','12','13','13','13','13','13','15','16','16','36','size','size'].sort());
  assert.match(src,/for\(;;px--\)\{[^]*?if\(used<=room\|\|px<=9\)/,'table size steps down to a 9px floor');
});
test('native subtitle block keeps short copy at 15px and fits long copy without truncation',()=>{
  const start=src.indexOf('  const careerSubtitle='),end=src.indexOf('  // 特性列',start);assert.ok(start>0&&end>start);
  const draw=new Function('c','W','PAD','sans','primaryPos','playerType','hist','S',src.slice(start,end));
  for(const position of ['先発投手','ユーティリティープレーヤー('+Array(8).fill('遊撃手').join('、')+')']){
    const writes=[],paint=[],token='__PROBE_SANS__';let font='15px '+token;
    const c={get font(){return font;},set font(v){writes.push(v);font=v;},measureText:t=>({width:parseFloat(font)*t.length}),fillText:(...args)=>paint.push(args)};
    const state={year:2040,age:30,pos:'IF'},expected=position+'｜発展途上型｜2026–2040｜引退時30歳';
    draw(c,920,34,token,()=>position,()=> '発展途上型',[{y:2026}],state);
    assert.deepEqual(paint,[[expected,34,98]],'full copy and position preserved');assert.ok(c.measureText(expected).width<=852);
    if(position==='先発投手'){assert.equal(font,'15px '+token);assert.deepEqual(writes,[]);}else{assert.equal(writes.length,1);assert.ok(font.endsWith('px '+token));assert.ok(parseFloat(font)<15);}
  }
});
const fake=values=>({documentRef:{documentElement:{}},styleOf:()=>({getPropertyValue:name=>values[name]??''})});
test('readThemeFonts returns the trimmed token values',()=>{
  assert.deepEqual(readThemeFonts(fake({'--sans':"  'Noto Sans JP',sans-serif ",'--mono':" 'IBM Plex Mono',monospace"})),
    {sans:"'Noto Sans JP',sans-serif",mono:"'IBM Plex Mono',monospace"});
});
test('readThemeFonts throws on a missing or blank token',()=>{
  assert.throws(()=>readThemeFonts(fake({'--sans':'serif'})),/SHARE_FONT_TOKEN_MISSING: --mono/);
  assert.throws(()=>readThemeFonts(fake({'--sans':'  ','--mono':'monospace'})),/SHARE_FONT_TOKEN_MISSING: --sans/);
});
console.log(`design-tokens-07.test: ${pass} PASS`);
