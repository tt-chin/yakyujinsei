import {createHash} from 'node:crypto';
// UI-DESIGN-TOKENS-03 (tasks/DESIGN_SYSTEM_PLAN.md §10 T4): the share image reads its colors from the CSS
// theme tokens. UI-DESIGN-TOKENS-05 (§13 T5) derives those tokens with color-mix(): the probe-read colors equal
// tests/support/theme-colors.mjs (±1/255) and are read without a canvas. With the 629addc share colors written
// into documentElement.style, standard and classic stay identical to the pre-change tree (9956ca3) outside the approved
// 通算成績 table band (see below), which proves layout and drawing are otherwise unchanged; with the derived colors every
// theme's PNG differs from it outside that band.
// Since 1.16.6 (UI-DESIGN-TOKENS-07) the legacy and new runs write the generic fonts sans-serif/monospace, so fonts never
// cause or hide a difference. Exact approved NAME-07/08 copy is checked separately, then shared by both runs. The VERSION footer text is skipped on both sides (the release bump changes it). --shots=<dir> writes the
// before/after PNGs of every theme and viewport.
// UI-STAT-LAYOUT-01 batch 2 (E7/F4, approved 2026-12-05) redraws the 通算成績 table (Japanese columns, measured widths, size
// steps). Its exact header mapping is checked as text; the legacy-color PNG must equal the baseline pixel for pixel outside
// that table band (everything above it at the same rows, everything from the next section's rule on at the shifted rows).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {themeColors,legacyShareColors,SHARE_TOKEN_NAMES} from './support/theme-colors.mjs';
import {revertCopy02Batch4E3Source} from './support/copy-02-comparison.mjs';
import {normalizeShareTexts,sectionRanges,compareRowRanges} from './support/share-batch3.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const {chromium}=createRequire(import.meta.url)(arg('playwright')||'playwright');
const baseline=arg('baseline')||'9956ca3',legacyTree='629addc';
const output=path.resolve(arg('output')||path.join(os.tmpdir(),'design-tokens-03-copy-control'));await mkdir(output,{recursive:true});

const special=['legend','taiwan','goldcloth','genius','mrteam','glass','scum','yips','distract','cancer','ambience','thief','latepractice'];
const hook=`\nwindow.__shareColorTest={rich:()=>{S.removed=['旧特性'];Object.assign(S.traits,{legend:true,taiwan:true,goldcloth:true,genius:true,glass:true,mrteam:true});S.mrTeamName='NPB_PL_FUK';const plain=Object.keys(traitNames()).find(k=>!${JSON.stringify(special)}.includes(k));S.traits[plain]=true;return plain;},copy:()=>({mrteam:displayTrait('mrteam'),type:playerType(),position:primaryPos()}),state:()=>JSON.parse(JSON.stringify(S)),setApprovedCopy:label=>{const original=displayTrait,originalType=playerType;displayTrait=key=>key==='mrteam'?label:original(key);playerType=()=>{const value=originalType();return value==='期待の若手'?'発展途上型':value;};},image:async()=>{const out=document.createElement('div');document.body.appendChild(out);await shareImage([],out);return out.querySelector('img').src;}};`;
const server=createServer(async(req,res)=>{try{
  const u=new URL(req.url,'http://localhost'),old=u.pathname.startsWith('/baseline/'),rel=decodeURIComponent(u.pathname.replace(/^\/(baseline\/)?/,''))||'index.html';
  if(rel.includes('..'))throw Error('path');
  if(rel==='favicon.ico'){res.writeHead(204);return res.end();}
  let body=old?execFileSync('git',['show',`${baseline}:docs/${rel}`],{cwd:root,maxBuffer:20e6}):await readFile(path.join(root,'docs',rel));
  // COPY-02 batch 4 E3 (2.18.2): the current share-image.js is served with its one approved wording change (「（N件）」) reverted, so
  // texts and pixels stay strict against the older baseline; share-image-intl-e2e checks the new title on the unmodified file.
  if(!old&&rel==='src/ui/share-image.js')body=revertCopy02Batch4E3Source(rel,body.toString());
  if(rel==='src/engine/game.js'){
    // Both historical/current factories capture playerType by value. Forward only this display
    // dependency through the test hook so the exact approved NAME-08 mapping reaches the PNG.
    const binding='teamNick,roleN,playerType,primaryPos,traitNames,fmtIP,slgOf,fmtMoney});';
    const source=body.toString();assert.equal(source.split(binding).length,2,'one exact share display binding');
    body=source.replace(binding,'teamNick,roleN,playerType:()=>playerType(),primaryPos,traitNames,fmtIP,slgOf,fmtMoney});')+hook;
  }
  const type={js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2'}[rel.split('.').pop()]||'application/octet-stream';
  res.writeHead(200,{'content-type':type+'; charset=utf-8'});res.end(body);
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const local=`http://127.0.0.1:${server.address().port}`;

const colors=themeColors(await readFile(path.join(root,'docs/styles/themes.css'),'utf8'));
const legacyCss=execFileSync('git',['show',`${legacyTree}:docs/styles/themes.css`],{cwd:root,encoding:'utf8'});
const tokenNames=SHARE_TOKEN_NAMES,BAND_TOKENS=['--band-bg','--band-text','--band-dim','--band-accent'];
// true: compare with the legacy colors written (identical to the baseline outside the 通算成績 band); every theme differs without them.
const legacyIdentical={standard:true,classic:true,night:false,scoreboard:false};
// Reads the share colors and counts canvases created meanwhile (all computed formats must be converted without one).
const readShare=(p,names)=>p.evaluate(async names=>{const make=document.createElement;let canvases=0;
  document.createElement=function(tag,...r){if(String(tag).toLowerCase()==='canvas')canvases++;return make.call(this,tag,...r);};
  try{return {colors:(await import('./src/ui/share-image.js')).readThemeColors(names),canvases};}finally{document.createElement=make;}},names);
// Independent oracle for derived tokens (P3 will use color-mix): mix #a71930 20% with white in sRGB and in OKLab.
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,gam=v=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
const toLab=([r,g,b])=>{const [l,m,s]=[[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]].map(k=>Math.cbrt(k[0]*r+k[1]*g+k[2]*b));
  return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];};
const fromLab=([L,a,b])=>{const [l,m,s]=[L+.3963377774*a+.2158037573*b,L-.1055613458*a-.0638541728*b,L-.0894841775*a-1.291485548*b].map(v=>v**3);
  return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s];};
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),toByte=v=>Math.round(Math.min(1,Math.max(0,v))*255);
const mixSrgb=rgb('#a71930').map((v,i)=>toByte(.2*v+.8*rgb('#ffffff')[i]));
const [la,lb]=[rgb('#a71930'),rgb('#ffffff')].map(c=>toLab(c.map(lin)));
const mixOklab=fromLab(la.map((v,i)=>.2*v+.8*lb[i])).map(v=>toByte(gam(v)));
const hexBytes=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const near=(hex,bytes,label)=>{const got=rgb(hex).map(v=>Math.round(v*255));assert.ok(got.every((v,i)=>Math.abs(v-bytes[i])<=1),`${label}: ${hex} vs ${bytes}`);};
let mixChecks=0;
const browser=await chromium.launch({channel:arg('browser')||'chrome',headless:true}),errors=[];
let checks=0,copyChecks=0,negativeChecks=0,failure,cleanupWarning;const copyEvidence=[],rawEvidence=[];
const pngHash=png=>createHash('sha256').update(Buffer.from(png.split(',')[1],'base64')).digest('hex');
const identical=(a,b,label)=>assert.ok(a===b,label+'; actual SHA256='+pngHash(a)+' expected SHA256='+pngHash(b));
const different=(a,b,label)=>assert.ok(a!==b,label+'; SHA256='+pngHash(a));
// UI-STAT-LAYOUT-01 batch 2 (E7, G1 column names): the pitcher totals header, old → new, mapped exactly once.
const OLD_TOTALS_HEAD=['League','Yrs','G','IP','W','L','SV','HLD','SO','BB','ERA','WHIP'],NEW_TOTALS_HEAD=['','年数','登板','勝利','敗戦','セーブ','ホールド','投球回','奪三振','与四球','防御率','WHIP'];
const approvedTotalsHead=list=>{const at=list.map((_,i)=>i).filter(i=>OLD_TOTALS_HEAD.every((v,k)=>list[i+k]===v));assert.equal(at.length,1,'one original totals header');return [...list.slice(0,at[0]),...NEW_TOTALS_HEAD,...list.slice(at[0]+OLD_TOTALS_HEAD.length)];};
// UI-LAYOUT-COMBO-01 batch 3 (tasks/LAYOUT_COMBO_BATCH3_PLAN.md D5): the header band, the ★ capsules, the income faces and the
// double section rules are approved; tests/support/share-batch3.mjs normalizes both sides' texts (header joined, ★ and income
// pairs merged, current y minus the 34px header growth). Outside the 通算成績 table, texts keep text/x/font and y (after it,
// relative to the next section title), and each other section's rows (title to the next rule) and the footer row are
// identical pixel for pixel at the shifted rows.
const SHARE_SCALE=2,TOTALS=t=>t==='通算成績';
const normOld=list=>normalizeShareTexts(list,{current:false}),normNew=list=>normalizeShareTexts(list,{current:true});
const totalsSplit=norm=>{const i=norm.findIndex(v=>v.text==='通算成績');assert.ok(i>0,'one 通算成績 title');
  const title=norm[i],j=norm.findIndex((v,k)=>k>i&&v.font===title.font&&v.x===title.x);assert.ok(j>i,'a section title after 通算成績');
  return {head:norm.slice(0,i+1),tail:norm.slice(j).map(v=>({...v,y:v.y-norm[j].y}))};};
// Counts differing pixel bytes in the compared sections (all but 通算成績, plus the footer row).
const outsideTotalsPixels=async(oldPng,newPng,oldTexts,newTexts,label)=>{
  const a=sectionRanges(normOld(oldTexts),{scale:SHARE_SCALE,current:false,skip:TOTALS}),b=sectionRanges(normNew(newTexts),{scale:SHARE_SCALE,current:true,skip:TOTALS});
  const probe=await browser.newPage();
  try{const result=await compareRowRanges(probe,[oldPng,newPng],[a,b]);
    assert.ok(result.rows>0&&a.length>=2&&a.some(r=>r.key==='footer'),label+': compared sections '+JSON.stringify({result,a}));
    return {...result,sections:a.map(r=>r.key)};}finally{await probe.close();}};
const outsideTotalsIdentical=async(oldPng,newPng,oldTexts,newTexts,label)=>{
  const a=totalsSplit(normOld(oldTexts)),b=totalsSplit(normNew(newTexts));
  assert.deepEqual(b.head,a.head,label+': texts before the table');
  assert.deepEqual(b.tail,a.tail,label+': texts after the table, relative to the next section title');
  const result=await outsideTotalsPixels(oldPng,newPng,oldTexts,newTexts,label);
  assert.equal(result.bytes,0,label+': '+JSON.stringify(result));
  return result;};
// The table band always differs from the baseline after UI-STAT-LAYOUT-01 batch 2, so "must differ" checks only count the
// compared sections.
const outsideTotalsDifferent=async(oldPng,newPng,oldTexts,newTexts,label)=>{
  const result=await outsideTotalsPixels(oldPng,newPng,oldTexts,newTexts,label);
  assert.ok(result.bytes>0,label+' in the compared sections: '+JSON.stringify(result));
  return result;};
const draw=p=>p.evaluate(async()=>{const proto=CanvasRenderingContext2D.prototype,fill=proto.fillText,texts=[];proto.fillText=function(t,...r){if(/^\d+\.\d+\.\d+$/.test(String(t)))return;texts.push({text:String(t),x:r[0],y:r[1],font:this.font});return fill.call(this,t,...r);};try{return {png:await window.__shareColorTest.image(),texts};}finally{proto.fillText=fill;}});
try{
  for(const width of [1280,390]){
    for(const [theme,legacyCompare] of Object.entries(legacyIdentical)){
      const pngs={},raws={},copies={},texts={},legacy=legacyShareColors(legacyCss,theme);
      for(const run of ['old',...(legacyCompare?['legacy']:[]),'new']){
        const old=run==='old';
        const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500}),p=await ctx.newPage();
        p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
        p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(local))errors.push(r.status()+' '+r.url());});
        await p.addInitScript(t=>{try{localStorage.setItem('yakyujinsei.display.v1',JSON.stringify({schemaVersion:1,theme:t,fontSize:'medium',density:'standard'}));}catch{}},theme);
        await p.goto(local+(old?'/baseline/':'/')+'?seed=design-tokens-03');
        await p.waitForFunction(()=>!document.querySelector('#btn-start').disabled);
        await p.locator('#seg-pos [data-v="P"]').click();await p.locator('#in-name').fill('投山翔太');await p.locator('#btn-start').click();
        assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme);
        const plain=await p.evaluate(()=>window.__shareColorTest.rich());assert.ok(plain,'a plain trait exists');
        if(run==='legacy'){
          await p.evaluate(legacy=>{for(const [n,v] of Object.entries(legacy))document.documentElement.style.setProperty(n,v);document.documentElement.style.setProperty('--sans','sans-serif');document.documentElement.style.setProperty('--mono','monospace');document.documentElement.style.setProperty('--font-display','sans-serif');document.documentElement.style.setProperty('--font-board','monospace');},legacy);
          const read=await readShare(p,tokenNames);
          assert.deepEqual(read.colors,legacy,`${width} ${theme} legacy colors read back as written`);assert.equal(read.canvases,0,`${width} ${theme} legacy read without canvas`);
        }
        // 1.16.6 (UI-DESIGN-TOKENS-07): the share image draws with --sans/--mono; every compared run writes the pre-1.16.6
        // generic fonts, so a PNG difference from the baseline can only come from the colors. Since batch 3 the display/board
        // tokens are set to the generic families too, so no web font reaches the canvas and repeated draws stay byte-identical.
        if(run==='new')await p.evaluate(()=>{document.documentElement.style.setProperty('--sans','sans-serif');document.documentElement.style.setProperty('--mono','monospace');document.documentElement.style.setProperty('--font-display','sans-serif');document.documentElement.style.setProperty('--font-board','monospace');});
        const before=await p.evaluate(()=>window.__shareColorTest.state()),copy=await p.evaluate(()=>window.__shareColorTest.copy());
        assert.equal(copy.mrteam,old?'UKミスター':'ミスターシーホークス','validate native approved copy before any fixture control');
        assert.equal(copy.type,old?'期待の若手':'発展途上型','NAME-08 native copy is checked before applying its exact approved mapping');
        copies[run]=copy;raws[run]=await draw(p);
        assert.equal(raws[run].texts.filter(v=>v.text.includes('｜'+copy.type+'｜')).length,1,'one complete native subtitle is rendered');
        const nativeHeader=(old?normOld:normNew)(raws[run].texts)[0].text;assert.ok(nativeHeader.includes('｜'+copy.type+'｜')&&/引退時\d+歳$/.test(nativeHeader),'the whole subtitle is drawn (batch 3 draws it in parts): '+nativeHeader);
        await p.evaluate(()=>window.__shareColorTest.setApprovedCopy('ミスターシーホークス'));
        const rendered=await draw(p),png=rendered.png;pngs[run]=png;texts[run]=rendered.texts;
        assert.deepEqual(await p.evaluate(()=>window.__shareColorTest.state()),before,'copy fixture and both renders keep complete S/RNG');
        copyEvidence.push({width,theme,run,native:copy,rawSha256:pngHash(raws[run].png),controlledSha256:pngHash(png)});copyChecks++;
        if(theme==='standard'&&width===1280&&run==='legacy'){
          for(const [token,value] of [['--bg','#00ff00'],['--sans','serif']]){
            const saved=await p.evaluate(({token,value})=>{const r=document.documentElement.style,old=r.getPropertyValue(token);r.setProperty(token,value);return old;},{token,value});
            different((await draw(p)).png,png,'negative control detects '+token);
            await p.evaluate(({token,saved})=>document.documentElement.style.setProperty(token,saved),{token,saved});identical((await draw(p)).png,png,'negative control restore '+token);negativeChecks++;
          }
          await p.evaluate(()=>window.__shareColorTest.setApprovedCopy('ミスター改変'));different((await draw(p)).png,png,'negative control detects copy change');await p.evaluate(()=>window.__shareColorTest.setApprovedCopy('ミスターシーホークス'));identical((await draw(p)).png,png,'copy restore');negativeChecks++;
          assert.deepEqual(await p.evaluate(()=>window.__shareColorTest.state()),before,'negative controls do not modify career state');
        }
        if(run!=='old'){
          assert.deepEqual(normNew(rendered.texts).map(v=>v.text),approvedTotalsHead(normOld(raws.old.texts).map(v=>v.text)).map(v=>v.replace('UKミスター','ミスターシーホークス').replace('｜期待の若手｜','｜発展途上型｜')),'only the explicitly approved NAME-07/08 copy changes');
          assert.equal(copy.type,copies.old.type==='期待の若手'?'発展途上型':copies.old.type);assert.equal(copy.position,copies.old.position);
        }
        if(arg('shots')){await mkdir(arg('shots'),{recursive:true});for(const [kind,value] of [['controlled',png],['raw',raws[run].png]])await writeFile(path.join(arg('shots'),`design-tokens-03-${theme}-${width}-${run}-${kind}.png`),Buffer.from(value.split(',')[1],'base64'));}
        if(run==='new'){
          const read=await readShare(p,tokenNames);
          assert.equal(read.canvases,0,`${width} ${theme} share colors are converted without a canvas`);
          for(const name of tokenNames){const want=colors.color(theme,name);assert.equal(want.alpha,1,`${theme} ${name} is opaque`);
            near(read.colors[name],hexBytes(colors.hex(theme,name)),`${width} ${theme} ${name}`);}
          // UI-LAYOUT-COMBO-01 batch 3: the header band colours are read through the same probe and equal the theme model.
          const bandRead=await readShare(p,BAND_TOKENS);assert.equal(bandRead.canvases,0,`${width} ${theme} band colors read without canvas`);
          for(const name of BAND_TOKENS)near(bandRead.colors[name],hexBytes(colors.hex(theme,name)),`${width} ${theme} ${name}`);
          // Dark themes give every share tag (bg/edge/text) its own dark value; a PNG diff alone would not notice one light tag.
          if(theme==='night'||theme==='scoreboard')for(const name of tokenNames.filter(n=>/^--(tag|share-tag)-/.test(n)))assert.notEqual(colors.hex(theme,name),colors.hex('standard',name),`${theme} ${name} must differ from standard`);
          checks++;
          if(theme==='standard'&&width===1280){
            const mixed=await p.evaluate(async()=>{const r=document.documentElement.style,make=document.createElement;let canvases=0;
              document.createElement=function(tag,...a){if(String(tag).toLowerCase()==='canvas')canvases++;return make.call(this,tag,...a);};
              r.setProperty('--dt03-srgb','color-mix(in srgb, #a71930 20%, #ffffff)');r.setProperty('--dt03-oklab','color-mix(in oklab, #a71930 20%, #ffffff)');
              try{return {colors:(await import('./src/ui/share-image.js')).readThemeColors(['--dt03-srgb','--dt03-oklab']),canvases};}finally{document.createElement=make;r.removeProperty('--dt03-srgb');r.removeProperty('--dt03-oklab');}});
            near(mixed.colors['--dt03-srgb'],mixSrgb,'color-mix in srgb');near(mixed.colors['--dt03-oklab'],mixOklab,'color-mix in oklab');
            assert.equal(mixed.canvases,0,'color-mix srgb/oklab read without canvas');
            // A defined but invalid token must throw, not inherit the body text color through the probe.
            const invalid=await p.evaluate(async()=>{const r=document.documentElement.style;r.setProperty('--dt03-invalid','color-mix(in oklab, red, blue bad)');
              try{(await import('./src/ui/share-image.js')).readThemeColors(['--bg','--dt03-invalid']);return 'no error';}catch(e){return e.message;}finally{r.removeProperty('--dt03-invalid');}});
            assert.match(invalid,/^SHARE_COLOR_UNRESOLVED --dt03-invalid /);mixChecks++;
          }
        }
        await ctx.close();
      }
      assert.ok(Object.values(pngs).every(s=>s.startsWith('data:image/png;base64,')&&s.length>10_000),'PNG drawn');
      await outsideTotalsDifferent(pngs.old,pngs.new,texts.old,texts.new,`${width} ${theme} share PNG must follow the derived theme tokens`);checks++;
      if(legacyCompare){
        // The NAME-07/08 copy sits in the header band, which batch 3 redraws: the raw mismatch is checked on the header text.
        const rawOutside={header:[normOld(raws.old.texts)[0].text,normNew(raws.legacy.texts)[0].text]};
        assert.notEqual(rawOutside.header[1],rawOutside.header[0],'raw pre-control header reproduces native NAME-07/08 copy mismatch');
        await outsideTotalsIdentical(pngs.old,pngs.legacy,texts.old,texts.legacy,`${width} ${theme} PNG with exact approved NAME-07/08 copy and shared fonts and ${legacyTree} colors identical to ${baseline} outside the approved 通算成績 table`);checks++;
        rawEvidence.push({width,theme,before:pngHash(raws.old.png),after:pngHash(raws.legacy.png),controlled:pngHash(pngs.legacy),copyBefore:copies.old.mrteam,copyAfter:copies.legacy.mrteam,typeBefore:copies.old.type,typeAfter:copies.legacy.type});
        if(theme==='standard'&&width===1280){
          const probe=await browser.newPage();const diff=await probe.evaluate(async images=>{const imgs=await Promise.all(images.map(src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src;})));const W=Math.max(...imgs.map(i=>i.width)),H=Math.max(...imgs.map(i=>i.height)),data=imgs.map(i=>{const c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);return ctx.getImageData(0,0,W,H).data;});let count=0,x0=W,y0=H,x1=-1,y1=-1;for(let i=0;i<data[0].length;i+=4)if([0,1,2,3].some(k=>data[0][i+k]!==data[1][i+k])){const x=i/4%W,y=Math.floor(i/4/W);count++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}return {sizes:imgs.map(i=>[i.width,i.height]),pixels:count,bounds:count?{x0,y0,x1,y1}:null};},[raws.old.png,raws.legacy.png]);await probe.close();diff.header=rawOutside.header;rawEvidence.at(-1).pixelDiff=diff;
        }
      }
    }
  }
  assert.deepEqual(errors,[]);
  assert.equal(checks,2*(4*2+2));assert.equal(mixChecks,1);assert.equal(copyChecks,20);assert.equal(negativeChecks,3);
  console.log(`design-tokens-03-e2e: ${checks} checks PASS (2 viewports x 4 themes: probe colors vs theme-colors without canvas, derived PNG differs from ${baseline}; standard/classic with ${legacyTree} colors identical to ${baseline} outside the approved 通算成績 table); color-mix srgb/oklab read-back and invalid-token rejection PASS.`);
}catch(e){failure=e;}
finally{
  server.closeAllConnections();server.close();let timer;
  try{await Promise.race([browser.close(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('BROWSER_CLOSE_TIMEOUT')),15000))]);}
  catch(e){if(e.message==='BROWSER_CLOSE_TIMEOUT'&&!browser.isConnected()){cleanupWarning='Disconnected browser profile cleanup timed out';console.warn(cleanupWarning);}else failure??=e;}finally{clearTimeout(timer);}
  await writeFile(path.join(output,'summary.json'),JSON.stringify({checks,copyChecks,negativeChecks,mixChecks,PASS:failure?0:checks,FAIL:failure?1:0,baseline,legacyTree,copyEvidence,rawEvidence,errors,cleanupWarning,failure:failure?.stack},null,2));
}
if(failure){console.error(failure.stack);process.exit(1);}process.exit(0);
