// COPY-02 batch 3 #18 (code owner, PR #166, 2026-12-05): in 年俸の内訳 the posting fee row reads
// 「ポスティング譲渡金」 / 「{金額}（球団への支払い・生涯収入には含まれません）」 and its value spans the whole row
// (dd.salary-detail-full-row). With the note in the auto-sized value column, every label of the contract list was squeezed
// to one character per line at 320/390px. At 320/390/1280px x medium/large font, with an ordinary and an 11-digit fee:
// the label and the value text are exact, the label is one line, the value sits below it across the list's width, every
// label of the contract list is one line without overflow, the value is not clipped and ends above the next label, label
// and value stay inside the dialog's content box (.salary-detail-dialog, the scroll container; #salary-detail-panel is the
// full-screen backdrop), and neither the dialog nor the page scrolls horizontally. A contract without a posting fee shows no row. No console or page errors.
import assert from 'node:assert/strict';
import {expandBoard} from './support/board-collapse.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url)),arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const {chromium}=createRequire(import.meta.url)(arg('playwright')||'playwright');
const LABEL='ポスティング譲渡金',NOTE='（球団への支払い・生涯収入には含まれません）';
const FEES=[[2_500_000_000,'25億円'],[99_999_990_000,'999億9,999万円']];

const hook=`\nwindow.__postingFeeTest={set:async fee=>{const {createContract}=await import('./contract-policy.js');S.stage='PRO';S.currentSalary=120_000_000;S.ct=createContract({contractId:'PF',org:'MLB',teamId:'MLB_SEA',signedYear:2027,startYear:2027,years:4,annualSalary:1_200_000_000,signingBonus:300_000_000,postingFee:fee,postingFeeRecipient:fee>0?'NPB_PL_FUK':null});}};`;
const server=createServer(async(req,res)=>{try{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html';
  if(rel.includes('..'))throw Error('path');
  if(rel==='favicon.ico'){res.writeHead(204);return res.end();}
  let body=await readFile(path.join(root,'docs',rel));if(rel==='src/engine/game.js')body=body.toString()+hook;
  const type={js:'text/javascript',css:'text/css',html:'text/html',webp:'image/webp',png:'image/png',svg:'image/svg+xml',json:'application/json'}[rel.split('.').pop()]||'application/octet-stream';
  res.writeHead(200,{'content-type':type+'; charset=utf-8'});res.end(body);
}catch{res.writeHead(404);res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const local=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch({headless:true}),errors=[];
let checks=0;
async function open(width,fontSize,fee){
  const context=await browser.newContext({viewport:{width,height:800},isMobile:width<500,hasTouch:width<500}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(size=>localStorage.setItem('yakyujinsei.display.v1',JSON.stringify({schemaVersion:1,theme:'standard',fontSize:size,density:'standard'})),fontSize);
  await page.goto(local+'/?seed=posting-fee-e2e');await page.waitForFunction(()=>!document.querySelector('#btn-start').disabled);
  await page.locator('#seg-pos [data-v="P"]').click();await page.locator('#in-name').fill('投山翔太');await page.locator('#btn-start').click();
  await page.evaluate(value=>window.__postingFeeTest.set(value),fee);
  await expandBoard(page);await page.locator('#salary-detail-trigger').click();await page.locator('#salary-detail-panel').waitFor({state:'visible'});
  await page.evaluate(()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
  return {page,context};
}
try{
  for(const width of [320,390,1280])for(const fontSize of ['medium','large'])for(const [fee,money] of FEES){
    const {page,context}=await open(width,fontSize,fee),where=`${width}px ${fontSize} ${money}`;
    const m=await page.evaluate(label=>{
      const box=e=>{const b=e.getBoundingClientRect();return {l:b.left,r:b.right,t:b.top,b:b.bottom};};
      const lines=e=>{const range=document.createRange();range.selectNodeContents(e);return new Set([...range.getClientRects()].filter(x=>x.width>0).map(x=>Math.round(x.top))).size;};
      const dt=[...document.querySelectorAll('#salary-detail-body dt')].find(d=>d.textContent.startsWith(label)),dd=dt.nextElementSibling,dl=dt.parentElement,next=dd.nextElementSibling;
      const dialog=document.querySelector('.salary-detail-dialog'),cs=getComputedStyle(dialog),db=dialog.getBoundingClientRect();
      return {dtText:dt.textContent,ddText:dd.textContent,ddTag:dd.tagName,ddClass:dd.className,dt:box(dt),dd:box(dd),dl:box(dl),dtLines:lines(dt),
        content:{l:db.left+parseFloat(cs.borderLeftWidth)+parseFloat(cs.paddingLeft),r:db.right-parseFloat(cs.borderRightWidth)-parseFloat(cs.paddingRight)},
        nextTag:next?.tagName||null,next:next?box(next):null,ddOverflow:dd.scrollWidth>dd.clientWidth,
        labels:[...dl.querySelectorAll(':scope>dt')].map(d=>({text:d.textContent,lines:lines(d),overflow:d.scrollWidth>d.clientWidth})),
        dialogOverflowX:dialog.scrollWidth>dialog.clientWidth,docOverflowX:document.documentElement.scrollWidth>innerWidth,vw:innerWidth};
    },LABEL);
    assert.equal(m.dtText,LABEL,where+': label');
    assert.equal(m.ddTag,'DD',where+': value element');assert.equal(m.ddText,money+NOTE,where+': value and note');assert.equal(m.ddClass,'salary-detail-full-row',where+': full-row value');
    assert.equal(m.dtLines,1,where+': label on one line');
    assert.ok(m.dd.t>=m.dt.b-0.5,where+': value below the label');
    assert.ok(Math.abs(m.dd.l-m.dl.l)<=0.5&&Math.abs(m.dd.r-m.dl.r)<=0.5,where+': value spans the list width '+JSON.stringify([m.dd,m.dl]));
    for(const label of m.labels)assert.ok(label.lines===1&&!label.overflow,where+': contract label one line without overflow '+JSON.stringify(label));
    assert.equal(m.ddOverflow,false,where+': value not clipped');
    assert.equal(m.nextTag,'DT',where+': a label follows the value');assert.ok(m.dd.b<=m.next.t+0.5,where+': value ends above the next label '+JSON.stringify([m.dd,m.next]));
    for(const b of [m.dt,m.dd])assert.ok(b.l>=m.content.l-0.5&&b.r<=m.content.r+0.5&&b.l>=0&&b.r<=m.vw+0.5,where+': inside the dialog content box '+JSON.stringify([b,m.content]));
    assert.equal(m.dialogOverflowX,false,where+': dialog horizontal overflow');assert.equal(m.docOverflowX,false,where+': page horizontal overflow');
    checks++;await context.close();
  }
  const {page,context}=await open(390,'medium',0);
  assert.equal(await page.locator('#salary-detail-body dt',{hasText:LABEL}).count(),0,'no posting fee row without a fee');
  assert.ok(await page.locator('#salary-detail-body dt',{hasText:'契約金'}).count()>0,'contract list rendered without a fee');
  checks++;await context.close();
  assert.deepEqual(errors,[],'console/page errors');
  assert.equal(checks,13);
  console.log(`Salary detail posting fee row: ${checks} cases PASS (label, value+note, full row, one-line labels, no overlap/overflow).`);
}finally{await browser.close();server.close();}
