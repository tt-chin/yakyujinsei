// Local browser + real SQLite + simulated Email. This is NOT real Safari/cloud acceptance.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import worker from '../docs/_worker.js';
import {reportEnv} from './support/bug-report-env.mjs';
import {instrumentRng} from './support/rng-instrument.mjs';
import {VERSION} from '../docs/src/config.js';
import {THEME_IDS} from '../docs/src/ui/theme-catalog.js';
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const {chromium}=createRequire(import.meta.url)(arg('playwright')||'playwright');
const root=path.resolve(fileURLToPath(new URL('../docs/',import.meta.url))),output=path.resolve('test-results/bug-report');
const env=reportEnv(),mails=[],errors=[];let posts=0,mailFailure=false,noSeed=false,lastBody='',choicesOverride=null;
const nativeFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
  if(!String(url).startsWith('https://api.cloudflare.com/'))return nativeFetch(url,options);
  if(mailFailure)return Response.json({success:false},{status:403});
  const data=JSON.parse(options.body);mails.push(data);return Response.json({success:true,result:{message_id:'mock-'+mails.length,queued:[data.to]}});
};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,base);
    if(url.pathname.startsWith('/api/bug-reports')){
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const headers=new Headers(req.headers);headers.set('CF-Connecting-IP','192.0.2.1');
      if(req.method==='POST'&&url.pathname==='/api/bug-reports'){posts++;lastBody=Buffer.concat(chunks).toString();}
      const response=await worker.fetch(new Request(url,{method:req.method,headers,body:req.method==='POST'?Buffer.concat(chunks):undefined}),env);
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
    }
    const file=path.resolve(root,'.'+url.pathname+(url.pathname==='/'?'index.html':''));if(!file.startsWith(root+path.sep))throw Error('path');
    let body=await readFile(file);
    if(url.pathname==='/src/engine/game.js')body=instrumentRng(body.toString())+'\nwindow.__bugState=()=>JSON.stringify({state:S,calls:window.__rngCalls||0});';
    if(choicesOverride&&url.pathname==='/src/main.js')body=body.toString().replace('getContext:game.bugReportContext','getContext:()=>({...game.bugReportContext(),choices:'+JSON.stringify(choicesOverride)+'})');
    if(noSeed&&url.pathname==='/src/main.js')body=body.toString().replace('getContext:game.bugReportContext','getContext:()=>({version:game.bugReportContext().version,seed:null})');
    res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.webp')?'image/webp':'text/html');res.end(body);
  }catch(error){res.statusCode=500;res.end('Local test server failure');errors.push(String(error));}
});
let base,browser,cases=0;
const check=(ok,message)=>{assert.ok(ok,message);cases++;};
const waitStatus=(p,text)=>p.waitForFunction(text=>document.querySelector('#bug-report-status').textContent.includes(text),text);
const open=async p=>{await p.locator('#board-menu-toggle').click();await p.locator('#board-bug-report').click();await p.locator('#bug-report[open]').waitFor();};
const storage=p=>p.evaluate(async()=>{
  const values=[];for(const {name}of await indexedDB.databases()){
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(name);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    for(const store of db.objectStoreNames){const rows=await new Promise((resolve,reject)=>{const r=db.transaction(store).objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});values.push([name,store,rows]);}db.close();
  }return JSON.stringify([values,{...localStorage},{...sessionStorage}]);
});
try{
  await mkdir(output,{recursive:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port;env.BUG_REPORT_ORIGINS=JSON.stringify([base]);
  browser=await chromium.launch({channel:arg('browser')||'chrome',headless:true});
  for(const [width,height]of [[1280,900],[390,844],[844,390]]){
    console.log('Checking report viewport '+width+'x'+height);
    const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<900});const p=await context.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
    await p.goto(base+'/?seed=bug-report-fixed');await p.locator('#btn-start').waitFor({state:'visible'});await p.waitForFunction(()=>!document.querySelector('#btn-start').disabled);if(width===844)await p.locator('#seg-pos [data-v="IF"]').click();await p.locator('#btn-start').click();
    await p.waitForFunction(()=>window.__bugState&&document.querySelector('#board-menu-toggle')?.getClientRects().length);
    // Wait for the game's existing annual save before observing report actions.
    await p.waitForTimeout(300);const before=await p.evaluate(()=>window.__bugState()),saved=await storage(p);
    await p.evaluate(()=>history.replaceState(null,'','/?seed=WRONG-URL-SEED'));await open(p);
    const report=p.locator('#bug-report');
    check(await report.locator('#bug-report-choices').isHidden(),'no step yet: no choice record is offered');
    check(await report.locator('output, #bug-report-version, #bug-report-seed').count()===0,'no version or seed output rows');
    check(await report.locator('input[name="website"]').getAttribute('type')==='hidden','honeypot is not an editable autofill target');
    check(!(await report.innerText()).includes(VERSION)&&!(await report.innerText()).includes('bug-report-fixed'),'metadata values are absent from visible text');
    check(await report.locator('.information-footer .bug-report-attachment-note').innerText()==='ゲームのバージョンとシードは、報告に自動で添付されます。','attachment note next to submission');
    check(await p.evaluate(()=>document.activeElement.id)==='bug-report-title','initial heading focus');
    check(await p.locator('#bug-report-description').getAttribute('placeholder')==='どの画面で何が起きましたか？','Japanese prompt');
    check(await p.locator('#bug-report-privacy').count()===0&&await p.locator('#bug-report-email').getAttribute('aria-describedby')===null,'Email explanation removed without dangling aria reference');
    await p.locator('#bug-report-send').click();check(await p.evaluate(()=>document.activeElement.id)==='bug-report-description','required field focuses');
    await p.locator('#bug-report-description').fill('画面の表示がおかしい '+width);await p.locator('#bug-report-reproduction').fill('1. メニュー\n2. 報告');
    await p.locator('#bug-report-email').fill('invalid');const postBefore=posts;await p.locator('#bug-report-send').click();check(posts===postBefore,'invalid Email never posts');
    await p.locator('#bug-report-email').fill(width===1280?'player@example.invalid':'');
    check(await report.getByRole('link',{name:/Xで報告する/}).count()===0,'reports use the in-game form only');
    check(await p.locator('#bug-report input[type=file], #bug-report .bug-report-attachment').count()===0,'no attachment controls');
    for(const theme of THEME_IDS){
      await p.evaluate(theme=>{document.documentElement.dataset.theme=theme;document.documentElement.style.setProperty('--font-scale','1.2');},theme);
      const box=await p.locator('#bug-report').boundingBox();check(box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,'dialog fits '+theme);
      check(await p.locator('#bug-report').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'no horizontal overflow '+theme);
    }
    await p.setViewportSize({width,height:Math.min(height,360)});await p.waitForFunction(()=>document.querySelector('#bug-report').style.getPropertyValue('--information-viewport-height')===visualViewport.height+'px');await p.locator('#bug-report-email').focus();await p.locator('#bug-report .information-content').evaluate(n=>n.scrollTop=n.scrollHeight);
    check(await p.locator('#bug-report .information-content').evaluate(n=>n.scrollHeight>n.clientHeight&&n.scrollTop>0),'short keyboard-like viewport scrolls');
    const sendBox=await p.locator('#bug-report-send').boundingBox();check(sendBox.height>=44&&sendBox.y+sendBox.height<=Math.min(height,360)+1,'send reachable in short viewport');
    await p.setViewportSize({width,height});await p.locator('#bug-report-close').focus();await p.keyboard.press('Tab');check(await p.evaluate(()=>document.activeElement.id)==='bug-report-send','footer keyboard tab');await p.keyboard.press('Tab');check(await p.evaluate(()=>document.activeElement.id)==='bug-report-description','focus wraps inside dialog');
    await p.screenshot({path:path.join(output,`form-${width}.png`)});
    if(width===390){
      env.BUG_REPORT_DB.fail=(sql,phase)=>{if(sql==='batch'&&phase==='before')throw Error('D1_UNAVAILABLE');};await p.locator('#bug-report-send').click();await waitStatus(p,'送信結果を確認できません');env.BUG_REPORT_DB.fail=null;
    }
    const readyBefore=env.BUG_REPORT_DB.rows("SELECT id FROM bug_reports WHERE status='ready'").length,mailBefore=mails.length;
    if(width===1280){
      let lost=true;await p.route('**/api/bug-reports',async route=>{if(lost){lost=false;await route.fetch();await route.abort('failed');}else await route.continue();});
      await p.locator('#bug-report-send').click();await waitStatus(p,'送信結果を確認できません');check(await p.locator('#bug-report-description').isDisabled(),'uncertain response freezes same payload');
    }
    if(width===844)mailFailure=true;
    await p.locator('#bug-report-send').evaluate(n=>{n.click();n.click();});await waitStatus(p,'受け付けました');mailFailure=false;
    check(env.BUG_REPORT_DB.rows("SELECT id FROM bug_reports WHERE status='ready'").length===readyBefore+1,'one accepted report despite double click/retry');
    check(mails.length===mailBefore+(width===844?0:1),'one mail or stored failure');
    const row=env.BUG_REPORT_DB.rows("SELECT * FROM bug_reports WHERE status='ready' ORDER BY id DESC")[0];check(row.seed==='bug-report-fixed'&&row.game_version===VERSION,'snapshot stored');
    if(width!==844)check(mails.at(-1).text.includes('ゲームバージョン：'+VERSION)&&mails.at(-1).text.includes('シード：bug-report-fixed'),'notification includes the stored version and actual seed');
    check(!('screen_name'in row)&&!('url'in row)&&!('save'in row),'no screen/URL/save collected');
    if(width===1280)check(mails.at(-1).reply_to==='player@example.invalid','valid optional Reply-To');else if(width===390)check(!('reply_to'in mails.at(-1)),'no Email no Reply-To');
    if(width===844)check(row.notification_state==='failed','mail failure still accepted');
    await p.locator('#bug-report-close').click();await p.waitForFunction(()=>document.activeElement.id==='board-menu-toggle');
    check(await p.evaluate(()=>window.__bugState())===before,'complete S and RNG draw count unchanged');check(await storage(p)===saved,'IndexedDB and browser storage unchanged');
    await open(p);check((await p.locator('#bug-report-status').innerText()).includes('受付番号'),'receipt survives close/reopen');await p.locator('#bug-report-new').click();check(await p.locator('#bug-report-description').inputValue()==='','explicit new draft');await p.keyboard.press('Escape');await p.waitForFunction(()=>document.activeElement.id==='board-menu-toggle');
    await context.close();
  }
  // QA-REPLAY-01 2b: the error prompt opens this dialog through open({description}); one prompt per page load, so one page per case.
  // Its two sends would otherwise use up the per-IP short-window limit the no-seed case below still needs.
  env.BUG_REPORT_DB.sqlite.exec('DELETE FROM bug_report_limits');
  const errorPage=async()=>{
    const p=await browser.newPage();p.on('pageerror',e=>{if(!e.message.includes('E2E_PREFILL'))errors.push(e.message);});
    await p.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
    await p.goto(base+'/?seed=bug-report-fixed');await p.waitForFunction(()=>!document.querySelector('#btn-start').disabled);await p.locator('#btn-start').click();
    await p.waitForFunction(()=>window.__bugState&&document.querySelector('#board-menu-toggle')?.getClientRects().length);return p;
  };
  const acceptErrorPrompt=async p=>{
    await p.evaluate(()=>setTimeout(()=>{throw new Error('E2E_PREFILL at http://127.0.0.1/src/ui/x.js?v=1:12:3');},0));
    await p.locator('#confirmation-dialog[open]').waitFor();await p.locator('#confirmation-ok').click();await p.locator('#bug-report[open]').waitFor();
  };
  {
    const p=await errorPage();await acceptErrorPrompt(p);const prefill='エラー：Error: E2E_PREFILL at x.js:12:3\n\n';
    check(await p.locator('#bug-report-description').inputValue()===prefill,'error prompt prefills the empty body');
    check(await p.evaluate(()=>document.activeElement.id)==='bug-report-title','prefilled dialog opens like the menu item');
    await p.locator('#bug-report-description').press('End');await p.keyboard.type('追記');await p.locator('#bug-report-send').click();await waitStatus(p,'受け付けました');
    check(env.BUG_REPORT_DB.rows("SELECT description FROM bug_reports WHERE status='ready' ORDER BY id DESC")[0].description===prefill+'追記','prefilled body is sent as edited');
    await p.keyboard.press('Escape');await p.waitForFunction(()=>document.activeElement.id==='board-menu-toggle');check(!(await p.locator('dialog[open]').count()),'closing returns focus to the menu button as from the menu');
    await p.close();
  }
  {
    const p=await errorPage();await p.locator('#act button:not([disabled])').first().click();await open(p);await p.locator('#bug-report-attach').check();await p.locator('#bug-report-description').fill('自分で書いた内容');await p.keyboard.press('Escape');
    await p.waitForFunction(()=>!document.querySelector('dialog[open]'));await acceptErrorPrompt(p);
    check(await p.locator('#bug-report-description').inputValue()==='自分で書いた内容','prefill never overwrites a written body');check(await p.locator('#bug-report-attach').isVisible()&&!(await p.locator('#bug-report-attach').isChecked()),'an editable draft opened from an error requires fresh consent');await p.close();
  }
  // Same guard as the case above (a sent body is never empty): the receipt and the sent body stay.
  {
    const p=await errorPage();await open(p);await p.locator('#bug-report-description').fill('送信済みの内容');await p.locator('#bug-report-send').click();await waitStatus(p,'受け付けました');
    await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('dialog[open]'));await acceptErrorPrompt(p);
    check(await p.locator('#bug-report-description').inputValue()==='送信済みの内容'&&(await p.locator('#bug-report-status').innerText()).includes('受付番号'),'a sent report keeps its receipt and body');await p.close();
  }
  // QA-REPLAY-01 phase 2c (tasks/QA_REPLAY_PLAN.md §12): the choice record is off by default, the preview is what is sent, and
  // the player name never leaves the page.
  for(const [width,height,scale]of [[1280,900,'1'],[390,844,'1'],[320,700,'1.3']]){
    env.BUG_REPORT_DB.sqlite.exec('DELETE FROM bug_report_limits');console.log('Checking choice record at '+width+'px');
    const p=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500});p.on('pageerror',e=>errors.push(e.message));
    await p.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
    await p.goto(base+'/?seed=bug-report-fixed');await p.waitForFunction(()=>!document.querySelector('#btn-start').disabled);await p.locator('#in-name').fill('秘密太郎');await p.locator('#btn-start').click();
    await p.locator('#act button:not([disabled])').first().click();await p.locator('#act .abrow').first().click();
    await p.waitForTimeout(300);await p.evaluate(scale=>document.documentElement.style.setProperty('--font-scale',scale),scale);
    const before=await p.evaluate(()=>window.__bugState()),saved=await storage(p);
    const last=()=>env.BUG_REPORT_DB.rows("SELECT * FROM bug_reports WHERE status='ready' ORDER BY id DESC")[0];
    await open(p);const attach=p.locator('#bug-report-attach');check(await attach.isVisible()&&!(await attach.isChecked()),'offered but off by default');
    check(!(await p.locator('#bug-report').innerText()).includes('bug-report-fixed'),'the record stays folded');
    await p.locator('#bug-report-description').fill('添付なし');await p.locator('#bug-report-send').click();await waitStatus(p,'受け付けました');
    check(last().choice_sequence===null&&!lastBody.includes('name="choices"')&&mails.at(-1).text.includes('操作記録：なし'),'unticked: nothing is sent');
    check(await attach.isDisabled(),'locked after sending');await p.locator('#bug-report-new').click();
    await p.locator('.bug-report-attach').click();check(await attach.isChecked(),'the whole label toggles');check((await p.locator('.bug-report-attach').boundingBox()).height>=44,'44px target');
    const summary=p.locator('#bug-report-choices summary');check(/^送信する記録を確認（2手）$/.test(await summary.innerText()),'step count');await summary.click();
    const focused=()=>p.evaluate(()=>document.activeElement.id||document.activeElement.localName);
    await p.locator('#bug-report-choices-text').focus();await p.keyboard.press('Shift+Tab');check(await focused()==='summary','Shift+Tab goes from the preview to its summary');
    await p.keyboard.press('Shift+Tab');check(await focused()==='bug-report-attach','and from the summary back to the checkbox, not to the send button');
    const shown=await p.locator('#bug-report-choices-text').innerText();check(shown.includes('"seed":"bug-report-fixed"')&&/"steps":"c0 r:[a-z]+"/.test(shown)&&!shown.includes('秘密太郎'),'readable preview without the name');
    check(await p.locator('#bug-report').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'no horizontal overflow with the preview open');
    await p.locator('#bug-report-choices').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(output,`choices-${width}.png`)});
    await p.locator('#bug-report-description').fill('添付あり');
    // A refused report stays editable; changing only the record makes it another report (another idempotency key).
    const keys=[];await p.route('**/api/bug-reports',async route=>{keys.push(route.request().headers()['x-report-key']);await route.fulfill({status:429,contentType:'application/json',body:JSON.stringify({error:'混雑',code:'RATE_LIMIT',editable:true})});});
    for(const action of ['same','untick','tick']){if(action!=='same')await p.locator('.bug-report-attach').click();await p.locator('#bug-report-send').click();await p.waitForFunction(()=>document.querySelector('#bug-report-status').textContent==='混雑'&&!document.querySelector('#bug-report-send').disabled);if(action==='same'){await p.locator('#bug-report-send').click();await p.waitForTimeout(200);}}
    check(keys.length===4&&keys[0]===keys[1]&&keys[2]!==keys[1]&&keys[3]!==keys[2],'the record is part of the retry identity');await p.unroute('**/api/bug-reports');
    let lost=true;await p.route('**/api/bug-reports',async route=>{if(lost){lost=false;await route.fetch();await route.abort('failed');}else await route.continue();});
    const rows=env.BUG_REPORT_DB.rows('SELECT id FROM bug_reports').length;await p.locator('#bug-report-send').click();await waitStatus(p,'送信結果を確認できません');
    check(await attach.isDisabled()&&await attach.isChecked(),'an uncertain result freezes the choice too');await p.locator('#bug-report-send').click();await waitStatus(p,'受け付けました');
    check(env.BUG_REPORT_DB.rows('SELECT id FROM bug_reports').length===rows+1,'the retry is the same report');
    check(last().choice_sequence===shown&&lastBody.includes(shown),'sent and stored exactly as shown');check(!lastBody.includes('秘密太郎')&&!mails.at(-1).text.includes('秘密太郎')&&!mails.at(-1).text.includes('r:'),'no player name, no steps in the mail');
    check(mails.at(-1).text.includes('操作記録：あり（2手・記録開始時 '+VERSION+'）'),'mail notes the record');
    await p.locator('#bug-report-new').click();check(!(await attach.isChecked()),'a new report starts unticked');await p.locator('#bug-report-attach').check();await p.keyboard.press('Escape');
    await p.waitForFunction(()=>document.activeElement.id==='board-menu-toggle');check(await p.evaluate(()=>window.__bugState())===before&&await storage(p)===saved,'S, RNG and storage unchanged');
    await open(p);check(await attach.isChecked(),'unchanged record retains consent in the same editable draft');await summary.click();await p.keyboard.press('Escape');await p.waitForFunction(()=>document.activeElement.id==='board-menu-toggle');
    await p.locator('#act .abrow').first().click();await open(p);
    check(/（3手）/.test(await summary.innerText())&&!(await attach.isChecked()),'changed record requires fresh consent');
    check(!(await summary.locator('..').evaluate(n=>n.open)),'changed record collapses the preview');
    await p.locator('#bug-report-description').fill('更新後・再同意なし');await p.locator('#bug-report-send').click();await waitStatus(p,'受け付けました');
    check(last().choice_sequence===null&&!lastBody.includes('name="choices"'),'changed record is not sent without renewed consent');await p.close();
  }
  for(const [reason,message]of Object.entries({SAVE:'途中からの記録しかないため、操作記録は添付できません。',INVALID:'操作記録に不備があるため、添付できません。',SIZE:'操作記録が長すぎるため、添付できません。'})){
    choicesOverride={reason};const p=await errorPage();await open(p);
    check(await p.locator('#bug-report-choices-reason').innerText()===message&&await p.locator('#bug-report-attach').isHidden(),'unavailable: '+reason);await p.close();
  }
  choicesOverride=null;
  env.BUG_REPORT_DB.sqlite.exec('DELETE FROM bug_report_limits');
  // Explicit no-active-seed fixture: same UI, injected null context, no S mutation.
  noSeed=true;const p=await browser.newPage();await p.goto(base+'/?seed=seed-not-attached');await p.waitForFunction(()=>!document.querySelector('#btn-start').disabled);await p.locator('#btn-start').click();await open(p);await p.locator('#bug-report-description').fill('シードなし');await p.locator('#bug-report-send').click();await waitStatus(p,'受け付けました');check(env.BUG_REPORT_DB.rows("SELECT seed FROM bug_reports WHERE status='ready' ORDER BY id DESC")[0].seed===null,'null seed stored');check(mails.at(-1).text.includes('シード：なし'),'missing seed keeps the original notification wording');await p.close();
  assert.deepEqual(errors,[]);console.log(`PASS ${cases} focused browser assertions; real SQLite, mock Email; real iPhone Safari/cloud NOT_RUN`);
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));env.BUG_REPORT_DB.close();globalThis.fetch=nativeFetch;}
