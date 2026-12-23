// UI-STAT-LAYOUT-01 batch 2 (PR #165 review, 2026-12-05): the share image's 国際大会通算 table is drawn like the other
// stat tables (CURRENT_SPEC: measured column widths, 1px steps down to 9px, a rule before the rates). For a pitcher and a
// hitter, with ordinary and with extreme totals, at 1280 and 390px: the header equals intlColumns() in order, the values equal
// formatStat(), no two cells of a row overlap, every cell stays inside the image margins, numbers are right-aligned under
// their header, the size stays in 9..13px (extreme totals must step down), and one vertical rule sits between the counts and
// the rates, running from the header's top to the bottom of the value row's glyphs (textBaseline 'top'). Every text outside the band (from the section title to the next section title) is identical in text, position
// and font to --baseline (default 5c5f281, the fixed-width table), except that the footer must show each build's own version.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {intlColumns,formatStat} from '../docs/src/ui/stat-columns.js';
import {normalizeShareTexts,BATCH3_SHIFT} from './support/share-batch3.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const {chromium}=createRequire(import.meta.url)(arg('playwright')||'playwright');
const baseline=arg('baseline')||'5c5f281574cc305f992b4eb9f922ee4e2ddc18da';
const versions={current:(await import('../docs/src/config.js')).VERSION};
const baselineConfig=execFileSync('git',['show',`${baseline}:docs/src/config.js`],{cwd:root,encoding:'utf8'});
versions.baseline=baselineConfig.match(/^export const VERSION\s*=\s*['"](\d+\.\d+\.\d+)['"]/m)?.[1];
assert.ok(versions.baseline,'fixed baseline declares a version');
const PAD=34,TITLE='国際大会通算（日本代表・',NEXT='通算タイトル（';

const hook=`\nwindow.__shareIntlTest={set:(count,stat)=>{S.intlCount=count;S.intlStat=stat;},image:async()=>{const out=document.createElement('div');document.body.appendChild(out);await shareImage([],out);return Boolean(out.querySelector('img'));}};`;
const server=createServer(async(req,res)=>{try{
  const u=new URL(req.url,'http://localhost'),old=u.pathname.startsWith('/baseline/'),rel=decodeURIComponent(u.pathname.replace(/^\/(baseline\/)?/,''))||'index.html';
  if(rel.includes('..'))throw Error('path');
  if(rel==='favicon.ico'){res.writeHead(204);return res.end();}
  let body=old?execFileSync('git',['show',`${baseline}:docs/${rel}`],{cwd:root,maxBuffer:20e6}):await readFile(path.join(root,'docs',rel));
  if(rel==='src/engine/game.js')body=body.toString()+hook;
  const type={js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2'}[rel.split('.').pop()]||'application/octet-stream';
  res.writeHead(200,{'content-type':type+'; charset=utf-8'});res.end(body);
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const local=`http://127.0.0.1:${server.address().port}`;

// 20-digit totals: wider than the image at 13px, narrower at 9px.
const BIG=99999999999999990000;
const stats={
  P:{ordinary:{G:12,PA:0,AB:0,H:0,HR:0,RBI:0,IP:41.333333,SO:52,ER:9,W:4,SV:1},
     extreme:{G:BIG,PA:0,AB:0,H:0,HR:0,RBI:0,IP:BIG,SO:BIG,ER:BIG,W:BIG,SV:BIG}},
  IF:{ordinary:{G:15,PA:62,AB:55,H:19,HR:4,RBI:13,IP:0,SO:0,ER:0,W:0,SV:0},
      extreme:{G:BIG,PA:BIG,AB:BIG,H:BIG/3,HR:BIG,RBI:BIG,IP:0,SO:0,ER:0,W:0,SV:0}},
};
// Records every fillText (text, position, font, measured width) and every path segment, in drawing order.
const draw=p=>p.evaluate(async()=>{const proto=CanvasRenderingContext2D.prototype,orig={fillText:proto.fillText,moveTo:proto.moveTo,lineTo:proto.lineTo},ops=[];let size=null;
  proto.fillText=function(t,x,y,...r){size??={w:this.canvas.width/this.getTransform().a,h:this.canvas.height/this.getTransform().d};ops.push({k:'text',text:String(t),x,y,font:this.font,w:this.measureText(String(t)).width});return orig.fillText.call(this,t,x,y,...r);};
  proto.moveTo=function(x,y){ops.push({k:'move',x,y});return orig.moveTo.call(this,x,y);};
  proto.lineTo=function(x,y){ops.push({k:'line',x,y});return orig.lineTo.call(this,x,y);};
  try{const ok=await window.__shareIntlTest.image();return {ok,ops,size};}finally{Object.assign(proto,orig);}});
const bandOf=ops=>{const start=ops.findIndex(o=>o.k==='text'&&o.text.startsWith(TITLE)),end=ops.findIndex(o=>o.k==='text'&&o.text.startsWith(NEXT));
  assert.ok(start>=0&&end>start,'国際大会 band found');return {start,end};};
// UI-LAYOUT-COMBO-01 batch 3 (D5): both sides are normalized (header joined, ★/income pairs merged, current y minus the
// approved 34px header growth), so the texts outside the band are compared like before.
// COPY-02 batch 4 E3 (2.18.2): the approved title is 「通算タイトル（N件）」; only that exact text maps back to the baseline's spacing.
let titlesMapped=0;const e3Title=text=>text.replace(/^通算タイトル（(\d+)件）$/,(_,n)=>{titlesMapped++;return `通算タイトル（${n} 件）`;});
const outside=(ops,band,current)=>normalizeShareTexts([...ops.slice(0,band.start+1),...ops.slice(band.end)].filter(o=>o.k==='text').map(({text,x,y,font})=>({text:current?e3Title(text):text,x,y,font})),{current});

const browser=await chromium.launch({channel:arg('browser')||'chrome',headless:true}),errors=[];
let checks=0,shrunk=0,failure;
try{
  for(const width of [1280,390])for(const pos of ['P','IF'])for(const kind of ['ordinary','extreme']){
    const label=`${width} ${pos} ${kind}`,stat=stats[pos][kind],runs={};
    for(const side of ['baseline','current']){
      const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500}),p=await ctx.newPage();
      p.on('pageerror',e=>errors.push(label+' '+e.message));p.on('console',m=>{if(m.type()==='error')errors.push(label+' '+m.text());});
      p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(local))errors.push(r.status()+' '+r.url());});
      await p.goto(local+(side==='baseline'?'/baseline/':'/')+'?seed=share-image-intl');
      await p.waitForFunction(()=>!document.querySelector('#btn-start').disabled);
      await p.locator(`#seg-pos [data-v="${pos}"]`).click();await p.locator('#in-name').fill('代表太郎');await p.locator('#btn-start').click();
      await p.evaluate(([count,s])=>window.__shareIntlTest.set(count,s),[3,stat]);
      runs[side]=await draw(p);assert.ok(runs[side].ok,label+' '+side+': image rendered');
      await ctx.close();
    }
    titlesMapped=0;const cur=runs.current,band=bandOf(cur.ops),base=bandOf(runs.baseline.ops);
    assert.equal(cur.ops[band.start].text,TITLE+'3大会）');
    assert.deepEqual(cur.size,{...runs.baseline.size,h:runs.baseline.size.h+BATCH3_SHIFT},label+': image size unchanged but for the approved header growth');
    const currentOutside=outside(cur.ops,band,true),baselineOutside=outside(runs.baseline.ops,base,false);
    assert.equal(titlesMapped,1,label+': the approved title appears once');
    const currentFooter=currentOutside.pop(),baselineFooter=baselineOutside.pop();
    assert.equal(currentFooter?.text,versions.current,label+': current footer version');
    assert.equal(baselineFooter?.text,versions.baseline,label+': baseline footer version');
    assert.equal(currentFooter.x,cur.size.w-PAD,label+': footer version at right margin');
    assert.equal(currentFooter.y+BATCH3_SHIFT,cur.size.h-40,label+': footer version at bottom margin');
    assert.deepEqual({...currentFooter,text:baselineFooter.text},baselineFooter,label+': footer position and font unchanged');
    assert.deepEqual(currentOutside,baselineOutside,label+': other texts outside the 国際大会 band unchanged');
    const cols=intlColumns(pos==='P'),texts=cur.ops.slice(band.start+1,band.end).filter(o=>o.k==='text'&&o.text!=='');
    const ys=[...new Set(texts.map(o=>o.y))];assert.equal(ys.length,2,label+': one header row and one value row');
    const [head,vals]=ys.map(y=>texts.filter(o=>o.y===y).sort((a,b)=>a.x-b.x));
    assert.equal(ys[1]-ys[0],24,label+': header step');
    assert.deepEqual(head.map(o=>o.text),cols.map(c=>c.label),label+': header names and order');
    assert.deepEqual(vals.map(o=>o.text),cols.map(c=>formatStat(c.key,stat)),label+': values');
    for(const row of [head,vals]){
      row.forEach((o,i)=>{assert.ok(o.x>=PAD-0.5&&o.x+o.w<=cur.size.w-PAD+0.5,label+': inside the margins '+JSON.stringify(o));
        if(i)assert.ok(row[i-1].x+row[i-1].w<=o.x,label+': no overlap '+JSON.stringify([row[i-1],o]));});}
    head.forEach((h,i)=>assert.ok(Math.abs(h.x+h.w-(vals[i].x+vals[i].w))<0.5,label+': right-aligned column '+h.text));
    const px=[...new Set(texts.map(o=>Number(o.font.match(/(\d+(?:\.\d+)?)px/)[1])))];
    assert.equal(px.length,1,label+': one size');assert.ok(px[0]>=9&&px[0]<=13,label+': size '+px[0]);
    if(kind==='ordinary')assert.equal(px[0],13,label+': ordinary totals keep 13px');
    else{assert.ok(px[0]<13,label+': extreme totals step down, got '+px[0]);shrunk++;}
    const rate=cols.findIndex(c=>c.rate),seg=cur.ops.slice(band.start,band.end);
    const rules=seg.flatMap((o,i)=>o.k==='move'&&seg[i+1]?.k==='line'&&seg[i+1].x===o.x?[{x:o.x,from:o.y,to:seg[i+1].y}]:[]);
    const left=Math.max(head[rate-1].x+head[rate-1].w,vals[rate-1].x+vals[rate-1].w),right=Math.min(head[rate].x,vals[rate].x);
    assert.equal(rules.length,1,label+': one vertical rule');assert.ok(rules[0].x>left&&rules[0].x<right,label+': rule between counts and rates '+JSON.stringify({rule:rules[0],left,right}));
    assert.deepEqual({from:rules[0].from,to:rules[0].to},{from:ys[0],to:ys[1]+px[0]},label+': rule from the header top to the value row bottom');
    checks++;
  }
  assert.deepEqual(errors,[]);assert.equal(checks,8);assert.equal(shrunk,4);
  console.log(`share-image-intl-e2e: ${checks} checks PASS (1280/390 x P/IF x ordinary/extreme; fixed baseline ${baseline}; each build's footer version verified)`);
}catch(e){failure=e;}
finally{server.closeAllConnections();server.close();await browser.close();}
if(failure){console.error(failure.stack);process.exit(1);}process.exit(0);
