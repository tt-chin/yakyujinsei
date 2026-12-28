// UI-STAT-LAYOUT-01 batch 1 (tasks/STAT_LAYOUT_BATCH1_PLAN.md §6): the 成績 summary (desktop sidebar and the top of
// 選手 → 能力・コンディション) and キャリア → 年度別 (table at ≥1100px, season cards below) in a real browser.
// Natural P/IF careers on fixed seeds are played into PRO; their shown values must equal the shared formatter applied to
// the saved S.log[].st / statsByLevel. Fixture states (set through the injected hook on a separate page) cover full-rest,
// traded, amateur, no current-level total (—), AB 0 and an all-amateur career. Widths 1280/390/320, standard and large
// font, all themes; width crossing 1100px redraws one layout; keyboard expand; S and RNG draws unchanged by viewing.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {yearlyColumns,summaryColumns,keyColumns,formatStat,ESTIMATE_NOTE} from '../docs/src/ui/stat-columns.js';
import {levelLabel} from '../docs/src/ui/career-record.js';
import {THEME_IDS} from '../docs/src/ui/theme-catalog.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=').slice(1).join('=');
const {chromium}=createRequire(import.meta.url)(arg('playwright')||'playwright');
const THEMES=THEME_IDS;
const hook=`\nwindow.__slDraws=0;careerRng.onDraw=()=>window.__slDraws++;window.__statLayout={draws:()=>window.__slDraws,state:()=>JSON.stringify(S),
  get:()=>JSON.parse(JSON.stringify({done:!!S.done,stage:S.stage,lv:S.lv,pos:S.pos,year:S.year,log:S.log||[],statsByLevel:S.statsByLevel||{}})),
  set:o=>{Object.assign(S,o);board(1);}};`;
const server=createServer(async(req,res)=>{
  try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';if(rel.includes('..'))throw Error('path');
    let content=await readFile(path.join(root,'docs',rel));if(rel==='src/engine/game.js')content=content.toString()+hook;
    res.setHeader('Content-Type',rel.endsWith('.js')?'text/javascript; charset=utf-8':rel.endsWith('.css')?'text/css; charset=utf-8':rel.endsWith('.html')?'text/html; charset=utf-8':'image/png');res.end(content);
  }catch(e){res.statusCode=404;res.end(String(e));}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const local=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({channel:arg('browser')||'chrome',headless:true});
const errors=[],artifacts=path.join(os.tmpdir(),'yakyujinsei-stat-layout-e2e');await mkdir(artifacts,{recursive:true});
const wire=async(ctx,p)=>{await ctx.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});p.on('response',r=>{if(r.status()>=400&&/\.(js|css)(\?|$)/.test(r.url()))errors.push(r.status()+' '+r.url());});};
const frames=p=>p.evaluate(()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
const start=async(p,seed,pos)=>{await p.goto(local+'/?seed='+seed);await p.waitForFunction(()=>document.querySelector('#btn-start')?.disabled===false);
  await p.locator('#seg-pos [data-v="'+pos+'"]').click();await p.locator('#in-name').fill('成績検証');await p.locator('#btn-start').click();await p.waitForFunction(()=>window.__statLayout&&document.querySelector('#act button'));};
// Balanced first-row driver (jersey-e2e / contract-salary-e2e strategy), stopped before the end screen.
const playUntilPro=p=>p.evaluate(async()=>{
  const action=()=>{const rows=[...document.querySelectorAll('#act .abrow')].filter(e=>e.getAttribute('aria-disabled')!=='true'&&!e.classList.contains('capped')),buttons=[...document.querySelectorAll('#act button:not([data-fa-sort])')].filter(e=>!e.disabled&&!/元に戻す|すべてリセット/.test(e.innerText));
    rows.sort((a,b)=>{const k=x=>['vel','ctl','brk','con','pow','eye','spd'].includes(x.dataset.abilityKey)?0:1;return k(a)-k(b)||parseInt(a.querySelector('.val').textContent)-parseInt(b.querySelector('.val').textContent);});
    return buttons.find(e=>/^背番号 \S+ (で入団する|にする)$/.test(e.innerText.trim()))||buttons.find(e=>e.innerText.trim().startsWith('通常投球'))||rows[0]||buttons.find(e=>/配分を確定|配分完了|次へ|完了/.test(e.innerText))||buttons.find(e=>/NPBドラフト|プロ志望|オファーを受ける|契約を結|指名を受け|入団/.test(e.innerText))||buttons[0];};
  for(let i=0;i<6000;i++){const s=window.__statLayout.get();if(s.done)throw Error('career ended before PRO');
    if(s.stage==='PRO'&&s.log.filter(r=>r.st&&r.st.G>0).length>=2&&document.querySelector('#act button'))return s;
    const b=action();if(!b)throw Error('NO_ACTION '+s.year);b.click();await new Promise(r=>setTimeout(r,0));}
  throw Error('PLAY_LIMIT');});
const openPlayer=async p=>{await p.locator('[data-main-view="player"]').click();await p.locator('[data-player-tab="ability"]').click();};
const openYearly=async p=>{await p.locator('[data-main-view="career"]').click();await p.locator('[data-career-tab="yearly"]').click();await p.locator('#career-content [data-yearly-layout]').waitFor();};
// Summary panel as rows of text, read from the DOM.
const readSummary=(p,scope)=>p.evaluate(scope=>{const panel=document.querySelector(scope+' > .ui-stat-summary');if(!panel)return null;
  const t=panel.querySelector('table'),group=c=>{const b=t.querySelector('tbody.'+c);return b&&{label:b.rows[0].textContent,rest:b.querySelector('.ui-stat-summary-rest')?.textContent??null,values:[...b.rows[1].querySelectorAll('td[data-stat]')].map(td=>[td.dataset.stat,td.textContent])};};
  return {first:panel===panel.parentElement.firstElementChild,heading:panel.querySelector('h2').textContent,head:[...t.tHead.rows[0].cells].map(th=>[th.dataset.stat,th.textContent]),latest:group('ui-stat-summary-latest'),total:group('ui-stat-summary-total')};},scope);
// Expected summary from saved state (plan D1/D8, proposal §8-4), with the shared formatter.
const expectSummary=s=>{if(s.stage!=='PRO'||!levelLabel(s.lv))return null;const cols=summaryColumns(s.pos==='P'),row=[...s.log].reverse().find(r=>r?.st&&typeof r.st==='object'),total=s.statsByLevel?.[s.lv];
  return {first:true,heading:'成績',head:cols.map(c=>[c.key,c.label]),
    latest:row?{label:`${row.y}年 ${row.tm}`,rest:row.st.G>0?null:(row.line||''),values:row.st.G>0?cols.map(c=>[c.key,formatStat(c.key,row.st)]):[]}:null,
    total:{label:levelLabel(s.lv)+'通算',rest:null,values:cols.map(c=>[c.key,total&&typeof total==='object'?formatStat(c.key,total):'—'])}};};
// 年度別 in either layout, read as one entry per S.log row.
const readYearly=p=>p.evaluate(()=>{const host=document.querySelector('#career-content [data-yearly-layout]'),layout=host.dataset.yearlyLayout,whoText=n=>({year:n.querySelector('.ui-yearly-year').textContent,team:n.querySelector('.ui-yearly-team').textContent});
  const lines=document.querySelector('#career-content').innerText.split('\n');
  if(layout==='table'){const t=host.querySelector('table.ui-yearly-stats');
    return {layout,both:!!host.querySelector('.ui-yearly-cards'),lines,note:host.querySelector(':scope > .ui-stat-note')?.textContent??null,head:[...t.tHead.rows[0].cells].map(th=>th.textContent),
      rows:[...t.tBodies[0].rows].filter(r=>!r.classList.contains('ui-yearly-events')).map(r=>({...whoText(r.cells[0]),line:r.querySelector('.ui-yearly-line')?.textContent??null,span:r.querySelector('.ui-yearly-line')?.colSpan??null,cells:[...r.querySelectorAll('td[data-stat]')].map(td=>[td.dataset.stat,td.textContent])}))};}
  return {layout,both:!!host.querySelector('table'),lines,rows:[...host.querySelectorAll('.ui-yearly-cards > li:not(.ui-yearly-card-current)')].map(li=>({...whoText(li),expandable:!!li.querySelector(':scope > details'),line:li.querySelector('.ui-yearly-card-head .ui-yearly-line')?.textContent??null,
    keys:[...li.querySelectorAll('.ui-yearly-key')].map(k=>[k.dataset.stat,k.querySelector('.ui-yearly-key-label')?.textContent??null,k.querySelector('.ui-yearly-key-value').textContent]),
    cells:[...li.querySelectorAll('.ui-yearly-card-stats dd')].map(dd=>[dd.dataset.stat,dd.textContent]),note:li.querySelector('.ui-yearly-card-body > .ui-stat-note')?.textContent??null}))};});
const SIDEBAR_SLOT='#desktop-player > :nth-child(2)';
const statsRow=r=>!!(r.st&&typeof r.st==='object'&&r.st.G>0);
const checkYearly=(got,s,tag)=>{const isP=s.pos==='P',anyStats=s.log.some(statsRow),cols=anyStats?yearlyColumns(isP):[];
  assert.equal(got.both,false,tag+' one layout in the DOM');assert.equal(got.rows.length,s.log.length,tag+' one entry per season');
  got.rows.forEach((g,i)=>{const r=s.log[i],t=tag+' '+r.y;
    assert.equal(g.year,r.y+'年',t);assert.ok(g.team.startsWith(r.tm),t+' team '+g.team);
    // Year and team (with its #number) share one rendered line (jersey-e2e reads 年度別 by innerText lines).
    assert.ok(got.lines.some(l=>l.includes(g.year)&&l.includes(g.team)),t+' year and team on one line');
    assert.ok(g.team.endsWith(got.layout==='table'?`（${r.age}歳）`:`・${r.age}歳`),t+' age');
    if(statsRow(r)){
      assert.equal(g.line,null,t);assert.deepEqual(g.cells,yearlyColumns(isP).map(c=>[c.key,formatStat(c.key,r.st)]),t+' every column');
      if(got.layout==='cards'){assert.equal(g.expandable,true,t);assert.deepEqual(g.keys,keyColumns(isP).map(c=>[c.key,c.key==='WL'?null:c.label,formatStat(c.key,r.st)]),t+' key values (D6)');assert.equal(g.note,isP?null:ESTIMATE_NOTE,t+' note (D7)');}
    }else{
      assert.deepEqual(g.cells,[],t);assert.ok(typeof g.line==='string'&&g.line.length>0,t+' keeps its line (D8)');
      if(got.layout==='table')assert.equal(g.span,Math.max(1,cols.length),t+' line spans the stat columns');
    }
  });
  if(got.layout==='table'){assert.deepEqual(got.head,['年度・球団（年齢）',...(cols.length?cols.map(c=>c.label):['成績'])],tag+' header');assert.equal(got.note,cols.length&&!isP?ESTIMATE_NOTE:null,tag+' note (D7)');}
};
// Layout checks for the current view: no page overflow, no clipped or wrapped number. With bounded, every number (and a
// card's label before it) must also stay inside its panel's content box: the ≥1100px shell clips its columns, so a
// sidebar overflow never reaches the page width.
const layoutCheck=(p,scope,bounded=false)=>p.evaluate(({scope,bounded})=>{const textRects=n=>{const r=document.createRange();r.selectNodeContents(n);return [...r.getClientRects()];},lines=n=>new Set(textRects(n).map(x=>Math.round(x.top))).size;
  const nums=[...document.querySelectorAll(scope)].filter(n=>n.offsetParent!==null);
  const outside=n=>{const panel=n.closest('.ui-panel'),s=getComputedStyle(panel),box=panel.getBoundingClientRect(),left=box.left+parseFloat(s.paddingLeft)+parseFloat(s.borderLeftWidth),right=box.right-parseFloat(s.paddingRight)-parseFloat(s.borderRightWidth);
    return textRects(n).concat([n.getBoundingClientRect()]).some(x=>x.left<left-1||x.right>right+1);};
  const overlap=n=>{const dt=n.tagName==='DD'?n.previousElementSibling:null;if(!dt)return false;const end=Math.max(...textRects(dt).map(x=>x.right)),start=Math.min(...textRects(n).map(x=>x.left));return end>start+1;};
  return {count:nums.length,overflow:document.documentElement.scrollWidth>innerWidth,clipped:nums.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent),wrapped:nums.filter(n=>{if(!n.textContent)return false;const count=lines(n);if(count<2)return false;
      // The summary 勝敗 may break once, at its <wbr> after 勝: two lines, each part whole.
      if(n.dataset.stat==='WL'&&n.querySelector('wbr')&&count===2)return [...n.childNodes].filter(x=>x.nodeType===3).some(x=>{const r=document.createRange();r.selectNodeContents(x);return new Set([...r.getClientRects()].map(y=>Math.round(y.top))).size>1;});
      return true;}).map(n=>n.textContent),
    outside:bounded?nums.filter(outside).map(n=>n.textContent):[],overlap:nums.filter(overlap).map(n=>n.previousElementSibling.textContent+'/'+n.textContent)};},{scope,bounded});
const assertLayout=(m,tag)=>{assert.ok(m.count>0,tag+' numbers present');assert.equal(m.overflow,false,tag+' page overflow');assert.deepEqual(m.clipped,[],tag+' clipped');assert.deepEqual(m.wrapped,[],tag+' wrapped');
  assert.deepEqual(m.outside,[],tag+' outside its panel');assert.deepEqual(m.overlap,[],tag+' label overlaps its value');};
// The trailing （NN歳） of the table's first column is never split (soft wraps are not in innerText: count rendered lines).
const ageSplit=p=>p.evaluate(()=>[...document.querySelectorAll('#career-content tbody th.ui-yearly-who .ui-yearly-team')].filter(span=>{const node=span.firstChild,r=document.createRange();r.setStart(node,node.data.lastIndexOf('（'));r.setEnd(node,node.data.length);return new Set([...r.getClientRects()].map(x=>Math.round(x.top))).size>1;}).map(span=>span.textContent));
const setLook=async(p,theme,font)=>{await p.evaluate(v=>{document.documentElement.dataset.theme=v.theme;document.documentElement.dataset.fontSize=v.font;},{theme,font});await frames(p);};
let failure,combos=0,stickyChecked=0;
try{
  // 1) Natural careers.
  for(const [seed,pos] of [['probe33-1','P'],['probe33-3','IF']]){
    const ctx=await browser.newContext({viewport:{width:1280,height:800}}),p=await ctx.newPage();await wire(ctx,p);await start(p,seed,pos);
    const s=await playUntilPro(p),before=await p.evaluate(()=>window.__statLayout.state()),draws=await p.evaluate(()=>window.__statLayout.draws());
    const tag=`${seed} ${pos}`;console.log(`${tag}: ${s.lv} ${s.year}, ${s.log.filter(statsRow).length} played PRO seasons of ${s.log.length}`);
    const want=expectSummary(s);assert.ok(want&&want.latest,tag+' PRO summary expected');
    // Sidebar: identity, then the summary slot (D3: between identity and ability), then ability.
    await frames(p);assert.deepEqual(await readSummary(p,SIDEBAR_SLOT),want,tag+' sidebar summary');
    await openPlayer(p);assert.deepEqual(await readSummary(p,'#player-content'),want,tag+' player tab summary is first (D3)');
    for(const [width,height] of [[1280,800],[390,844],[320,700]]){
      await p.setViewportSize({width,height});await frames(p);
      for(const theme of THEMES)for(const font of ['medium','large']){await setLook(p,theme,font);
        assertLayout(await layoutCheck(p,'#player-content .ui-stat-summary td[data-stat]',true),`${tag} ${width} ${theme} ${font} player summary`);
        if(width>=1100)assertLayout(await layoutCheck(p,SIDEBAR_SLOT+' .ui-stat-summary td[data-stat]',true),`${tag} ${width} ${theme} ${font} sidebar summary`);combos++;}
      await setLook(p,'standard','medium');
    }
    // 年度別: cards at 320, then crossing to 1280 redraws the table in place.
    await openYearly(p);let got=await readYearly(p);assert.equal(got.layout,'cards');checkYearly(got,s,tag+' 320 cards');
    const card=await p.locator('#career-content .ui-yearly-card:has(.ui-yearly-card-stats) > details').first().elementHandle(),summary=await card.$('summary');
    await summary.focus();await p.keyboard.press('Enter');assert.equal(await card.evaluate(d=>d.open),true,tag+' Enter expands');
    for(const theme of THEMES)for(const font of ['medium','large']){await setLook(p,theme,font);assertLayout(await layoutCheck(p,'#career-content details[open] .ui-yearly-card-stats dd, #career-content .ui-yearly-key-value',true),`${tag} 320 ${theme} ${font} cards`);combos++;}
    await setLook(p,'standard','medium');await p.screenshot({path:path.join(artifacts,`${pos}-320-cards.png`),fullPage:true});
    await p.keyboard.press('Space');assert.equal(await card.evaluate(d=>d.isConnected&&!d.open),true,tag+' Space collapses the same card');
    await p.setViewportSize({width:390,height:844});await frames(p);checkYearly(await readYearly(p),s,tag+' 390 cards');
    await p.setViewportSize({width:1280,height:800});await p.waitForFunction(()=>document.querySelector('#career-content [data-yearly-layout]')?.dataset.yearlyLayout==='table');
    got=await readYearly(p);checkYearly(got,s,tag+' 1280 table after crossing');
    // First column: it stays put while the stats scroll (age wrapping is checked in the theme/font loop below).
    await p.setViewportSize({width:1100,height:800});await frames(p);assert.equal((await readYearly(p)).layout,'table',tag+' 1100 is the table');
    // The table fits at 1100–1280px; a test-only 400px box (larger fonts, zoom) forces the horizontal scroll to check the sticky column.
    const sticky=await p.evaluate(()=>{const sc=document.querySelector('#career-content .ui-yearly-scroll');sc.style.width='400px';sc.scrollLeft=sc.scrollWidth;const box=sc.getBoundingClientRect(),who=sc.querySelector('tbody th.ui-yearly-who').getBoundingClientRect(),out={scroll:sc.scrollLeft,overflow:sc.scrollWidth>sc.clientWidth,left:Math.round(who.left-box.left)};sc.scrollLeft=0;sc.style.width='';return out;});
    assert.ok(sticky.overflow&&sticky.scroll>0&&Math.abs(sticky.left)<=1,tag+' first column stays while scrolling: '+JSON.stringify(sticky));stickyChecked++;
    await p.setViewportSize({width:1280,height:800});await frames(p);
    for(const theme of THEMES)for(const font of ['medium','large']){await setLook(p,theme,font);assertLayout(await layoutCheck(p,'#career-content td[data-stat]'),`${tag} 1280 ${theme} ${font} table`);assert.deepEqual(await ageSplit(p),[],`${tag} 1280 ${theme} ${font} age never split`);combos++;}
    await setLook(p,'standard','medium');await p.screenshot({path:path.join(artifacts,`${pos}-1280-table.png`),fullPage:true});
    // Another tab, then a crossing: the detached 年度別 is not redrawn into the page.
    await p.evaluate(()=>{window.__oldYearly=document.querySelector('#career-content [data-yearly-layout]');});
    await p.locator('[data-career-tab="stats"]').click();await p.setViewportSize({width:390,height:844});await frames(p);
    assert.equal(await p.locator('#career-content [data-yearly-layout]').count(),0,tag+' hidden 年度別 is not in the page');
    assert.deepEqual(await p.evaluate(()=>[window.__oldYearly.isConnected,window.__oldYearly.dataset.yearlyLayout]),[false,'table'],tag+' the detached 年度別 is not redrawn');
    await p.locator('[data-career-tab="yearly"]').click();assert.equal((await readYearly(p)).layout,'cards',tag+' reopened at 390');
    assert.equal(await p.evaluate(()=>window.__statLayout.state()),before,tag+' viewing leaves S unchanged');
    assert.equal(await p.evaluate(()=>window.__statLayout.draws()),draws,tag+' no RNG draws');
    await ctx.close();
  }
  assert.ok(stickyChecked>0,'at least one natural career scrolls the table at 1100px');
  // 2) Fixture states through the real views (separate page; S is replaced on purpose).
  const pSt=o=>({G:30,PA:0,AB:0,H:150,HR:0,RBI:0,SB:0,BB:45,W:11,L:7,SV:0,HLD:0,IP:160.7,SO:140,ER:60,avg:0,era:3.41,WHIP:1.25,DEF:0,...o});
  const iSt=o=>({G:120,PA:500,AB:450,H:135,HR:20,RBI:80,SB:10,BB:50,W:0,L:0,SV:0,HLD:0,IP:0,SO:0,ER:0,avg:.3,era:0,WHIP:0,DEF:-2,...o});
  const fixtures=pos=>{const st=pos==='P'?pSt:iSt,zero=st({G:0,PA:0,AB:0,H:0,HR:0,RBI:0,SB:0,BB:0,W:0,L:0,IP:0,SO:0,ER:0,avg:0,era:0,WHIP:0});
    const log=[{y:2026,age:16,tm:'高校',line:'夏の地方大会：ベスト8'},{y:2029,age:19,tm:'東京グランズ',p:'',line:'x',st:st({})},
      {y:2030,age:20,tm:'東京グランズ→大阪ブルズ',p:'',line:'y',st:st({G:25})},{y:2031,age:21,tm:'大阪ブルズ',p:'',line:'怪我でシーズン全休',st:zero},
      {y:2032,age:22,tm:'大阪ブルズ',p:'',line:'z',st:st({G:3,PA:4,AB:0,H:0,HR:0,RBI:0,BB:4,IP:0.3,SO:1,ER:0,avg:0,era:0,WHIP:0})},{y:2033,age:23,tm:'社会人',line:'リハビリ年・シーズン全休',st:null}];
    return [['traded/full-rest/AB0/no total',{stage:'PRO',lv:'MLB',log:log.slice(0,5),statsByLevel:{NPB1:{yr:1,...st({})},MLB:null},jerseyHistory:[]}],
      ['full-rest latest',{stage:'PRO',lv:'NPB1',log:log.slice(0,4),statsByLevel:{NPB1:{yr:2,...st({})}},jerseyHistory:[]}],
      ['released to CORP',{stage:'CORP',lv:'CORP',log,statsByLevel:{NPB1:{yr:2,...st({})}},jerseyHistory:[]}],
      ['veteran totals',{stage:'PRO',lv:'NPB1',log:log.slice(0,3),statsByLevel:{NPB1:pos==='P'?{yr:19,G:640,PA:0,AB:0,H:2880,HR:0,RBI:0,SB:0,BB:812,W:186,L:153,SV:118,HLD:96,IP:2911.2,SO:2534,ER:1104,AS:0,DEF:0}:{yr:19,G:2230,PA:9310,AB:8105,H:2471,HR:468,RBI:1490,SB:312,BB:964,W:0,L:0,SV:0,HLD:0,IP:0,SO:0,ER:0,AS:0,DEF:-37}},jerseyHistory:[]}],
      ['all amateur',{stage:'HS',lv:'HS',log:[log[0],{y:2027,age:17,tm:'高校',line:'秋季大会：優勝'}],statsByLevel:{},jerseyHistory:[]}]];};
  for(const pos of ['P','IF']){
    const ctx=await browser.newContext({viewport:{width:1280,height:800}}),p=await ctx.newPage();await wire(ctx,p);await start(p,'stat-layout-fixture',pos);
    for(const [name,patch] of fixtures(pos)){
      await p.evaluate(o=>window.__statLayout.set(o),patch);const s=await p.evaluate(()=>window.__statLayout.get()),tag=`fixture ${pos} ${name}`,want=expectSummary(s);
      for(const [width,height] of [[1280,800],[320,700]]){
        await p.setViewportSize({width,height});await openPlayer(p);await frames(p);
        assert.deepEqual(await readSummary(p,'#player-content'),want,tag+' '+width+' player summary');
        if(width>=1100)assert.deepEqual(await readSummary(p,SIDEBAR_SLOT),want,tag+' sidebar summary');
        if(want)for(const font of ['medium','large']){await setLook(p,'standard',font);assertLayout(await layoutCheck(p,'#player-content .ui-stat-summary td[data-stat]',true),`${tag} ${width} ${font} summary`);
          if(width>=1100)assertLayout(await layoutCheck(p,SIDEBAR_SLOT+' .ui-stat-summary td[data-stat]',true),`${tag} ${width} ${font} sidebar summary`);}
        await setLook(p,'standard','medium');
        await openYearly(p);checkYearly(await readYearly(p),s,tag+' '+width);
        await p.screenshot({path:path.join(artifacts,`fixture-${pos}-${name.replace(/\W+/g,'-')}-${width}.png`),fullPage:true});
      }
      if(name.startsWith('traded'))assert.deepEqual(want.total.values.map(v=>v[1]),Array(6).fill('—'),tag+' no current-level total (§8-4)');
    }
    await ctx.close();
  }
  // 3) Batch 2 (plan E1②): one media listener per document, one latest section per slot. The retirement chronology
  // ('retirement') and キャリア→年度別 ('career') both follow the width; a re-rendered career section replaces the old one.
  {const ctx=await browser.newContext({viewport:{width:1280,height:800}}),p=await ctx.newPage();await wire(ctx,p);await start(p,'stat-layout-slots','P');
    const layouts=()=>p.evaluate(()=>[...document.querySelectorAll('[data-slot-probe]')].map(s=>s.dataset.slotProbe+':'+s.dataset.yearlyLayout));
    await p.evaluate(async()=>{const {renderYearlyStats}=await import('./src/ui/yearly-stats-view.js');
      const model={yearly:[{year:2030,age:20,team:'東京',summary:'x',stats:null}],yearlyColumns:[]};
      const make=id=>{const s=document.createElement('section');s.dataset.slotProbe=id;document.body.appendChild(s);return s;};
      renderYearlyStats(make('career-old'),model);renderYearlyStats(make('retirement'),model,'retirement');renderYearlyStats(make('career-new'),model);});
    assert.deepEqual(await layouts(),['career-old:table','retirement:table','career-new:table']);
    await p.setViewportSize({width:390,height:844});await frames(p);
    assert.deepEqual(await layouts(),['career-old:table','retirement:cards','career-new:cards'],'both slots follow the width; the replaced career section is no longer tracked');
    await p.setViewportSize({width:1280,height:800});await frames(p);
    assert.deepEqual(await layouts(),['career-old:table','retirement:table','career-new:table']);
    await ctx.close();}
  assert.deepEqual(errors,[]);console.log(`Stat layout E2E passed: ${combos} theme/font/width layout checks; console / JS-CSS 404: 0. Screenshots: ${artifacts}`);
}catch(e){failure=e;console.error(e);}finally{server.closeAllConnections();server.close();server.unref();await Promise.race([browser.close(),new Promise(r=>setTimeout(r,5000))]);process.exit(failure?1:0);}
