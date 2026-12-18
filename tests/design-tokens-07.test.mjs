// UI-DESIGN-TOKENS-07 (tasks/DESIGN_SYSTEM_PLAN.md §15 T5): the share image takes its font families from the --sans/--mono
// tokens (and, since UI-LAYOUT-COMBO-01 batch 3, --font-display/--font-board for the name, year/age and income amounts). The original canvas font assignments retain their sizes; the subtitle is measured and drawn in parts (--sans/--font-board, 2 sites), and the shared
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
test('the canvas fonts stay exact; approved extra sites fit the subtitle, the stat tables (F4) and the income pairs',()=>{
  const all=[...src.matchAll(/c\.font=([^;]*);/g)].map(m=>m[1]);
  // UI-LAYOUT-COMBO-01 batch 3 (tasks/LAYOUT_COMBO_BATCH3_PLAN.md D2/D6): the subtitle is drawn in parts (sans, and the board
  // face for the year span and age) measured at 15px and drawn at one shared size that fits the image.
  const subtitle=["'15px '+face","subtitleSize+'px '+face"];
  for(const v of subtitle)assert.equal(all.filter(x=>x===v).length,1,'subtitle site '+v);
  const parts=src.match(/const subtitleParts=\[(.*)\];/)?.[1];assert.ok(parts,'subtitle parts');
  assert.deepEqual([...parts.matchAll(/,(\w+)(?:,true)?\]/g)].map(m=>m[1]),['sans','board','sans','board','sans'],'subtitle faces');
  // UI-STAT-LAYOUT-01 batch 2 F4 (approved 2026-12-05): drawStatTable measures and draws its head (bold) and rows at a size that
  // starts at 12/13px and steps down to fit; it replaces the former 13px head/row ternary and the bold 12px / 12px yearly sites.
  // PR #165 review (2026-12-05, option A): the 国際大会通算 table uses it too, replacing its fixed 13px head/row ternary.
  const table=["'bold '+px+'px '+mono","px+'px '+mono"];
  for(const v of table)assert.equal(all.filter(x=>x===v).length,2,'stat table site '+v);
  // Income: the label (bold sans) and the amount (board face) shrink together in 0.25px steps (measure and draw).
  const income=["'bold '+size+'px '+sans","size+'px '+board"];
  for(const v of income)assert.equal(all.filter(x=>x===v).length,2,'income site '+v);
  const sites=all.filter(v=>!subtitle.includes(v)&&!table.includes(v)&&!income.includes(v));assert.equal(sites.length,14);
  assert.equal(sites.filter(v=>/\+sans$/.test(v)).length,10,'sans sites');
  assert.equal(sites.filter(v=>/\+mono$/.test(v)).length,3,'mono sites');
  assert.deepEqual(sites.filter(v=>/\+display$/.test(v)),["'46px '+display"],'the player name is the only display site');
  assert.deepEqual(sites.filter(v=>!/px '\+(sans|mono|display)$/.test(v)),[],'every site ends in "<n>px "+token');
  assert.deepEqual(sites.map(v=>v.match(/(\d+)px/)[1]).sort(),
    ['11','11','12','12','12','12','13','13','13','13','13','16','16','46'].sort());
  assert.match(src,/for\(;;px--\)\{[^]*?if\(used<=room\|\|px<=9\)/,'table size steps down to a 9px floor');
});
test('native subtitle block keeps short copy at 15px and fits long copy at one shared size without truncation',()=>{
  const start=src.indexOf('  const subtitleParts='),end=src.indexOf('  // 特性列',start);assert.ok(start>0&&end>start);
  const draw=new Function('c','W','PAD','sans','board','band','HEADER_SHIFT','primaryPos','playerType','hist','S',src.slice(start,end));
  for(const position of ['先発投手','ユーティリティープレーヤー('+Array(8).fill('遊撃手').join('、')+')']){
    const paint=[],SANS='__PROBE_SANS__',BOARD='__PROBE_BOARD__';let font='13px '+SANS,fill='';
    const c={get font(){return font;},set font(v){font=v;},get fillStyle(){return fill;},set fillStyle(v){fill=v;},
      measureText:t=>({width:parseFloat(font)*t.length}),fillText:(t,x,y)=>paint.push({t,x,y,font,fill})};
    const state={year:2040,age:30,pos:'IF'},expected=position+'｜発展途上型｜2026–2040｜引退時30歳';
    draw(c,920,34,SANS,BOARD,{text:'TEXT',accent:'ACCENT'},16,()=>position,()=> '発展途上型',[{y:2026}],state);
    assert.equal(paint.map(p=>p.t).join(''),expected,'full copy preserved');
    assert.deepEqual(paint.filter(p=>p.font.endsWith(BOARD)).map(p=>[p.t,p.fill]),[['2026–2040','ACCENT'],['30','ACCENT']],'year span and age in the board face and accent');
    assert.ok(paint.every(p=>p.y===114),'subtitle row');assert.equal(paint[0].x,34);
    paint.slice(1).forEach((p,i)=>assert.equal(p.x,paint[i].x+parseFloat(paint[i].font)*paint[i].t.length,'parts follow each other'));
    const sizes=new Set(paint.map(p=>parseFloat(p.font)));assert.equal(sizes.size,1,'one shared size');
    const [size]=sizes;assert.ok(size*expected.length<=852+1e-9);
    if(position==='先発投手')assert.equal(size,15);else assert.ok(size<15);
  }
});
const fake=values=>({documentRef:{documentElement:{}},styleOf:()=>({getPropertyValue:name=>values[name]??''})});
const fonts={'--sans':"  'Noto Sans JP',sans-serif ",'--mono':" 'IBM Plex Mono',monospace",'--font-display':" 'Dela Gothic One','Noto Sans JP',sans-serif",'--font-board':"'DotGothic16','IBM Plex Mono',monospace "};
test('readThemeFonts returns the trimmed token values',()=>{
  assert.deepEqual(readThemeFonts(fake(fonts)),
    {sans:"'Noto Sans JP',sans-serif",mono:"'IBM Plex Mono',monospace",display:"'Dela Gothic One','Noto Sans JP',sans-serif",board:"'DotGothic16','IBM Plex Mono',monospace"});
});
test('readThemeFonts throws on a missing or blank token',()=>{
  assert.throws(()=>readThemeFonts(fake({'--sans':'serif'})),/SHARE_FONT_TOKEN_MISSING: --mono/);
  assert.throws(()=>readThemeFonts(fake({'--sans':'  ','--mono':'monospace'})),/SHARE_FONT_TOKEN_MISSING: --sans/);
  assert.throws(()=>readThemeFonts(fake({...fonts,'--font-display':' '})),/SHARE_FONT_TOKEN_MISSING: --font-display/);
  assert.throws(()=>readThemeFonts(fake({...fonts,'--font-board':''})),/SHARE_FONT_TOKEN_MISSING: --font-board/);
});
console.log(`design-tokens-07.test: ${pass} PASS`);
