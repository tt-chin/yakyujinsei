import {TEAM_NICKNAMES} from '../docs/src/data/team-nicknames.js';
import {projectDisplayNameCopy} from './support/display-name-comparison.mjs';
import {baselineNeedsCopy01Batch2,projectCopy01Batch2} from './support/copy-01-comparison.mjs';
import {baselineNeedsCopy02Batch1,baselineNeedsCopy02Batch2,baselineNeedsCopy02Batch4,baselineNeedsCopy02Batch4E1,baselineNeedsCopy02Batch4E2,baselineNeedsCopy02Batch4E3,copy02ProjectionSource} from './support/copy-02-comparison.mjs';
import {projectVerifiedNpbRegistrationSelfContained} from './support/npb-registration-comparison.mjs';
import {sourceText} from './support/source-text.mjs';
// No project dependency: pass --playwright=<installed package directory> when needed.
// GameView refactor guard (tasks/GAME_JS_OOP_REFACTOR_PLAN.md §2d.4): same seed/choices must give the same
// #log/#act/#board DOM, S and RNG count at every step as the fixed baseline. Only the explicit approved display/provenance projections below are allowed; all other DOM/S/RNG stays exact.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {findFirstDifference} from './support/first-difference.mjs';
import {instrumentRng} from './support/rng-instrument.mjs';
import {GAME_VIEW_HOOK,captureGameView,projectHofLog,projectMenu1163,projectEventBadges,projectJerseyBoard,projectBoardCollapse,projectLegacyYearHistory} from './support/dom-snapshot.mjs';
import {projectShell2000,observeShellBoard,SHELL_BOARD_2000,SHELL_BOARD_11615} from './support/ui-shell-comparison.mjs';
import {projectDecisionPresentation} from './support/decision-dom-comparison.mjs';
import {verifyFranchiseGrant,projectFranchiseField} from '../tools/development-b/historical-comparison.mjs';
import {JP_DATA} from '../docs/src/data/jp-data.js';
import {baselineNeedsChampionmakerProjection,projectChampionmakerState} from '../tools/development-b/championmaker-state-oracle.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
const {chromium}=createRequire(import.meta.url)(arg('playwright')||'playwright');
const baselineRef=arg('baseline')||'4f39a73e23758b891bc24951225231792ab022b4';
const baselineYearHistory=Boolean(execFileSync('git',['ls-tree','--name-only',baselineRef,'docs/src/ui/year-history.js'],{cwd:root,encoding:'utf8'}).trim());
const championmaker=baselineNeedsChampionmakerProjection(baselineRef,root);
const projectNames=!execFileSync('git',['show',`${baselineRef}:docs/src/engine/ability-evaluation-policy.js`],{cwd:root}).toString().includes('発展途上型');
// COPY-01 batch 2 (2.2.1): baselines without the new wording get the approved copy projection on the candidate side only.
const copy01=baselineNeedsCopy01Batch2(baselineRef,root);
// COPY-02 batch 1 (2.3.2): same rule for the approved narrative wording.
const copy02=copy02ProjectionSource(baselineNeedsCopy02Batch1(baselineRef,root),baselineNeedsCopy02Batch2(baselineRef,root),baselineNeedsCopy02Batch4(baselineRef,root),baselineNeedsCopy02Batch4E1(baselineRef,root),baselineNeedsCopy02Batch4E2(baselineRef,root),baselineNeedsCopy02Batch4E3(baselineRef,root));// batch 1 (2.3.2), batch 2 (2.4.1), batch 4 (2.7.2), batch 4 E1 (2.17.1), E2 (2.18.1) and E3 (2.18.2)
// 1.14.1 added the credits menu button; older baselines lack it (see dom-snapshot.mjs).
const credits1141=!execFileSync('git',['show',`${baselineRef}:docs/index.html`],{cwd:root,maxBuffer:20*1024*1024}).toString().includes('id="board-credits"');
const menu1163=!execFileSync('git',['show',`${baselineRef}:docs/index.html`],{cwd:root,maxBuffer:20*1024*1024}).toString().includes('id="board-bug-report"');
// EVT-01 (1.16.11): baselines without the badge module get the approved badge projection on the candidate side only.
const eventBadge=!execFileSync('git',['ls-tree','--name-only',baselineRef,'docs/src/ui/event-category-badge.js'],{cwd:root,encoding:'utf8'}).trim();
// PLY-01 (jersey numbers): baselines without #bd-number get the approved number projection on the candidate side only.
const jersey=!execFileSync('git',['show',`${baselineRef}:docs/index.html`],{cwd:root,maxBuffer:20*1024*1024}).toString().includes('id="bd-number"');
// UI-DESIGN-TOKENS-02 (1.16.1) moved the team badge and retirement trait tag colors to classes; older baselines use inline styles.
const designTokens02=!execFileSync('git',['show',`${baselineRef}:docs/styles/base.css`],{cwd:root,maxBuffer:20*1024*1024}).toString().includes('.team-badge{');
// UI-DESIGN-TOKENS-06 moved fixed inline layout values (#bd-tj, retirement card) to CSS rules; older baselines use inline styles.
const designTokens06=!execFileSync('git',['show',`${baselineRef}:docs/styles/base.css`],{cwd:root,maxBuffer:20*1024*1024}).toString().includes('#bd-tj{');
// 2.3.4: S.npbRegistration (candidate side, only when derivable from the legacy counters) and the
// #bd-name header rule that omits '·発展途上型'. Older baselines get both approved projections.
const npbRegistration234=!execFileSync('git',['ls-tree','--name-only',baselineRef,'docs/src/engine/npb-fa-policy.js'],{cwd:root,encoding:'utf8'}).trim();
// 2.3.5: review-only removal of amateur ability-point notes (career yearly summary, retirement ama-line cells).
const amateur235=!execFileSync('git',['ls-tree','--name-only',baselineRef,'docs/src/ui/amateur-result-format.js'],{cwd:root,encoding:'utf8'}).trim();
const headerType234=!execFileSync('git',['show',`${baselineRef}:docs/src/ui/career-presenter.js`],{cwd:root}).toString().includes("type==='発展途上型'?''");
// Harness self-check only: a DOM-only change on the candidate side (year header text) must FAIL.
const negativeControl=process.argv.includes('--negative-control');
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost'),baseline=url.pathname.startsWith('/baseline/');
    const relative=decodeURIComponent(url.pathname).replace(/^\/(?:baseline\/)?/,'')||'index.html';
    if(relative.includes('..'))throw new Error('Unsafe path');
    let content=relative==='hof-oracle/hall-of-fame-policy.js'?'':baseline?execFileSync('git',['show',`${baselineRef}:docs/${relative}`],{cwd:root,maxBuffer:20*1024*1024}):await readFile(path.join(root,'docs',relative));
    // Frozen old formula, sharing the byte-identical trusted award module
    // instance with the candidate. A second module instance loses WeakMap trust.
    if(relative==='hof-oracle/hall-of-fame-policy.js'){
      const original=execFileSync('git',['show',`${baselineRef}:docs/src/engine/hall-of-fame-policy.js`],{cwd:root,maxBuffer:20*1024*1024}).toString();
      const dependency="'./award-consumer-policy.js'";assert(original.split(dependency).length<=2);
      if(original.includes(dependency))for(const file of ['award-consumer-policy.js','award-identity-policy.js'])assert.equal(sourceText(execFileSync('git',['show',`${baselineRef}:docs/src/engine/${file}`],{cwd:root,maxBuffer:20*1024*1024}).toString()),sourceText(await readFile(path.join(root,'docs/src/engine',file),'utf8')),'historical oracle requires unchanged trusted award dependency '+file);
      content=original.replace(dependency,"'/src/engine/award-consumer-policy.js'");
    }
    if(relative==='src/engine/game.js'){
      content=instrumentRng(content.toString(),'__rngCalls')+GAME_VIEW_HOOK;
      if(!baseline&&!baselineYearHistory)content+=`
window.__projectYearHistoryLog=()=> (${projectLegacyYearHistory.toString()})(gameView.yearHistory,document.getElementById('log')).outerHTML;`;
      if(!baseline)content+='\nwindow.__projectDecisionPresentation='+projectDecisionPresentation.toString()+';window.__phase3Events=EVENTS;window.__phase3Labels=ABL;window.__phase3Money=value=>fmtMoney(value);window.__phase3Pending=()=>choiceViews.get(S);';
      if(!baseline)content+='\n('+observeShellBoard.toString()+')(gameView,window);window.__projectShell2000='+projectShell2000.toString()+';window.__shellBoard2000='+JSON.stringify(SHELL_BOARD_2000)+';window.__shellBoard11615='+JSON.stringify(SHELL_BOARD_11615)+';';
      if(!baseline)content+=`\nimport {honorScoreFor as __oldHonor} from '/hof-oracle/hall-of-fame-policy.js';\nwindow.__verifyFranchise=${verifyFranchiseGrant.toString()};window.__projectFranchise=${projectFranchiseField.toString()};\nwindow.__projectHofLog=${projectHofLog.toString()};window.__hofDisplay=()=>Object.fromEntries(['MLB','NPB','KBO','CPBL'].filter(b=>S.stats[b]).map(b=>[b,{current:tierOf(b),old:hallOfFameTier({baseScore:careerScoreFor(S.stats[b],S.pos),honor:__oldHonor({bucket:b,honors:S.honors,position:S.pos,intlCount:S.intlCount||0,franchise:S.traits.franchise,awardState:S}),thresholds:TIER_TH[b],leagueName:LG_N[b]}),label:LG_N[b]}]));`;
      if(!baseline)content+='\nwindow.__projectDisplayNameCopy='+(projectNames?projectDisplayNameCopy.toString():'null')+';window.__approvedMrTeamNames='+JSON.stringify(TEAM_NICKNAMES)+';window.__mrDisplayPair=()=>{if(!S.traits.mrteam)return null;const expected=\'ミスター\'+(typeof S.mrTeamName===\'string\'&&Object.hasOwn(window.__approvedMrTeamNames,S.mrTeamName)?window.__approvedMrTeamNames[S.mrTeamName]:\'\');if(displayTrait(\'mrteam\')!==expected)throw Error(\'MR_COPY_CONTRACT\');return[expected,teamNick(S.mrTeamName||\'\')+\'ミスター\'];};\nwindow.__projectMenu1163='+projectMenu1163.toString()+';window.__projectEventBadges='+projectEventBadges.toString()+';window.__expectEventBadge='+eventBadge+';window.__expectJersey='+jersey+';window.__projectJerseyBoard='+projectJerseyBoard.toString()+';window.__projectBoardCollapse='+projectBoardCollapse.toString()+';window.__expectMenu1163='+menu1163+';window.__expectBrowserSave=true;window.__expectIncomeDisplay=true;window.__expectIntlHistory=true;window.__expectStatLayout=true;window.__expectInjuryRisk=true;window.__expect1140='+championmaker+';window.__expect1141='+credits1141+';window.__expectDesignTokens02='+designTokens02+';window.__expectDesignTokens06='+designTokens06+';window.__projectChampionmaker='+projectChampionmakerState.toString()+';window.__champTeams='+JSON.stringify(JP_DATA.teams.map(({teamId,org})=>({teamId,org})))+';';
      if(!baseline)content+='\nwindow.__projectCopy01='+(copy01?projectCopy01Batch2.toString():'null')+';';
      if(!baseline)content+='\nwindow.__projectCopy02='+(copy02??'null')+';';
      if(npbRegistration234)content+=baseline?'\nwindow.__recordNpbLegacy=true;':'\nwindow.__projectNpbRegistration='+projectVerifiedNpbRegistrationSelfContained.toString()+';';
      if(!baseline&&headerType234)content+="\nwindow.__headerTypeOmitted=()=>playerType()==='発展途上型';";
      if(!baseline&&amateur235)content+="\nimport {formatAmateurResultLine as __formatAmateur235} from '/src/ui/amateur-result-format.js';\nwindow.__amateurFormat235=__formatAmateur235;";
      if(negativeControl&&!baseline)content+='\nconst __negativeDivider=divider;divider=function(t){__negativeDivider(t+\' \');};';
    }
    res.setHeader('Content-Type',relative.endsWith('.js')?'text/javascript; charset=utf-8':relative.endsWith('.css')?'text/css; charset=utf-8':relative.endsWith('.html')?'text/html; charset=utf-8':'image/png');res.end(content);
  }catch(error){res.statusCode=404;res.end(String(error));}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const local=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({channel:arg('browser')||'chrome',headless:true});
const errors=[];
function careerAction(balanced){const rows=[...document.querySelectorAll('#act .abrow')].filter(e=>e.getAttribute('aria-disabled')!=='true'&&!e.classList.contains('capped')),buttons=[...document.querySelectorAll('#act button:not([data-fa-sort])')].filter(e=>!e.disabled&&!/元に戻す|すべてリセット/.test(e.innerText));if(balanced)rows.sort((a,b)=>{const priority=x=>['vel','ctl','brk','con','pow','eye','spd'].includes(x.dataset.abilityKey)?0:1;return priority(a)-priority(b)||parseInt(a.querySelector('.val').textContent)-parseInt(b.querySelector('.val').textContent);});return buttons.find(e=>e.innerText.trim().startsWith('通常投球'))||rows[0]||buttons.find(e=>/配分を確定|配分完了|次へ|完了/.test(e.innerText))||buttons.find(e=>/NPBドラフト|プロ志望|オファーを受ける|契約を結|指名を受け|入団/.test(e.innerText))||buttons[0];}
// Plays one career; returns per-step digests, or the full snapshot at step stopAt.
// oldNpb: the baseline's per-step legacy NPB fields (pre-2.3.4 baselines only) for the candidate's verified projection.
async function career(variant,{seed,pos,balanced},viewport,stopAt=-1,oldNpb=null){
  const context=await browser.newContext({viewport}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(`${variant} ${seed}: ${error.message}`));
  page.on('console',message=>{if(message.type()==='error')errors.push(`${variant} ${seed}: ${message.text()}`);});
  try{
    await page.goto(`${local}/${variant==='baseline'?'baseline/':''}?seed=${seed}`);await page.waitForFunction(()=>!document.querySelector('#btn-start').disabled);
    await page.locator(`#seg-pos [data-v="${pos}"]`).click();await page.locator('#in-name').fill('画面回帰');await page.locator('#btn-start').click();
    return await page.evaluate(async({capture,action,balanced,stopAt,oldNpb})=>{
      const snap=new Function('return '+capture)(),choose=new Function('return '+action)(),steps=[];let jerseySkips=0;
      for(let step=0;step<2500;step++){
        // PLY-01: the year-start number prompt is the only approved new step; confirm it with its main button, unrecorded, before the snapshot.
        const jb=[...document.querySelectorAll('#act button:not([data-fa-sort])')].find(e=>!e.disabled&&/^背番号 \S+ (で入団する|にする)$/.test(e.innerText.trim()));if(jb){jb.click();jerseySkips++;}
        window.__oldNpbStep=oldNpb?oldNpb[step]:undefined;
        const s=await snap(step===stopAt);
        if(step===stopAt)return {full:s};
        steps.push(window.__recordNpbLegacy?{...s,npbLegacy:window.__npbLegacyLast}:s);if(s.done)return {steps,tokens06:{board:window.__designTokens06Board||0,log:window.__designTokens06Log||0},v234:{registration:window.__npbRegistrationCount||0,header:window.__headerTypeCount||0,amateur:window.__amateur235Count||0},jersey:{skips:jerseySkips,...window.__jerseyCounts}};
        const b=choose(balanced);if(!b)throw Error('No actionable choice at step '+step);b.click();
      }
      throw Error('CAREER_LIMIT');
    },{capture:captureGameView.toString().replace('  const snapshot={dom,state,calls,views};',`  if(window.__recordNpbLegacy)window.__npbLegacyLast=JSON.parse(JSON.stringify({org:state.org,faUsed:state.faUsed,faElig:state.faElig,serviceTime:state.serviceTime,npbFaSeasons:state.npbFaSeasons,npbRosterDays:state.npbRosterDays,serviceTimeAccruedYear:state.serviceTimeAccruedYear}));
  if(window.__projectNpbRegistration&&window.__oldNpbStep!==undefined){
    // A rejected projection stays visible as a state difference at this step instead of aborting the career.
    try{const had=Object.hasOwn(state,'npbRegistration'),projected=window.__projectNpbRegistration(state,window.__oldNpbStep);for(const key of Object.keys(state))delete state[key];Object.assign(state,projected);if(had)window.__npbRegistrationCount=(window.__npbRegistrationCount||0)+1;}
    catch(error){state.npbRegistration={projectionRejected:String(error.message),actual:state.npbRegistration??null,faElig:state.faElig??null};}
  }
  if(window.__headerTypeOmitted&&dom.board!==null&&window.__headerTypeOmitted()){
    const m=/(<div id="bd-name">[^<]*<small>)([^<]*?)( ★)?(<\\/small>)/.exec(dom.board);
    if(!m||m[2].includes('発展途上型'))throw Error('HEADER_TYPE_PROJECTION');
    dom.board=dom.board.replace(m[0],m[1]+m[2]+'·発展途上型'+(m[3]||'')+m[4]);window.__headerTypeCount=(window.__headerTypeCount||0)+1;
  }
  if(window.__amateurFormat235){
    // Each candidate text must be exactly the approved format of the saved line; restore the saved line.
    const fmt=window.__amateurFormat235,rows=state.log||[],yearly=views.career&&views.career.yearly;
    if(!Array.isArray(yearly)||yearly.length!==rows.length)throw Error('AMATEUR_235_YEARLY_ROWS');
    yearly.forEach((row,i)=>{const r=rows[i];if(r.st)return;if(row.summary!==fmt(r.line))throw Error('AMATEUR_235_YEARLY');if(row.summary!==(r.line||'')){row.summary=r.line||'';window.__amateur235Count=(window.__amateur235Count||0)+1;}});
    // The retirement amateur cell: class="ama-line", or the inline style the UI-DESIGN-TOKENS-06 projection restored (only this cell uses it).
    const amaCell=/(<td (?:class="ama-line"[^>]*|style="text-align:left;font-size:11px;[^"]*")>)([^<]*)(<\\/td>)/g;
    if(dom.log!==null&&amaCell.test(dom.log)){
      const ama=rows.filter(r=>!r.st);let i=0;
      dom.log=dom.log.replace(amaCell,(all,open,text,close)=>{const r=ama[i++];if(!r||text!==fmt(r.line))throw Error('AMATEUR_235_RETIREMENT');if(text!==r.line)window.__amateur235Count=(window.__amateur235Count||0)+1;return open+r.line+close;});
      if(i!==ama.length)throw Error('AMATEUR_235_RETIREMENT_ROWS');
    }
  }
  if(window.__projectCopy02){
    for(const key of Object.keys(dom))if(dom[key]!==null)dom[key]=window.__projectCopy02(dom[key]);
    const visitCopy02=v=>typeof v==='string'?window.__projectCopy02(v):Array.isArray(v)?v.map(visitCopy02):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,visitCopy02(x)])):v;
    Object.assign(views,visitCopy02(views));
  }
  if(window.__projectCopy01){
    for(const key of Object.keys(dom))if(dom[key]!==null)dom[key]=window.__projectCopy01(dom[key]);
    const visitCopy=v=>typeof v==='string'?window.__projectCopy01(v):Array.isArray(v)?v.map(visitCopy):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,visitCopy(x)])):v;
    Object.assign(views,visitCopy(views));
  }
  if(window.__projectDisplayNameCopy){
    const pair=window.__mrDisplayPair();
    for(const key of Object.keys(dom))if(dom[key]!==null)dom[key]=window.__projectDisplayNameCopy(dom[key],pair);
    const visit=v=>typeof v==='string'?window.__projectDisplayNameCopy(v,pair):Array.isArray(v)?v.map(visit):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,visit(x)])):v;
    Object.assign(views,visit(views));
  }
  const snapshot={dom,state,calls,views};`),action:careerAction.toString(),balanced,stopAt,oldNpb});
  }finally{await context.close();}
}
const cases=[
  {seed:'yakyo-test-001',pos:'P',balanced:false},{seed:'jp3-pitcher-02',pos:'P',balanced:true},
  {seed:'jp3-infielder-01',pos:'IF',balanced:false},{seed:'jp3-outfielder-01',pos:'OF',balanced:true},
];
const viewports=[{width:1280,height:800},{width:390,height:844}];
let failure=null;
try{
  const contractPage=await browser.newPage();
  await contractPage.evaluate(fn=>{
    const project=new Function('return '+fn)();
    const model={NPB:{current:{i:1,name:'NPBスター選手',sc:420,base:0,reason:'MVP受賞による評価',details:{personal:[{text:'2035 NPB年間MVP',sc:420}],team:[],other:[],international:[]}},old:{i:1,name:'NPBスター選手',sc:500},label:'NPB'}};
    const markup='<div class="card info"><h4>NPB 評価の内訳</h4>一軍成績：0点<br>個人賞：420点<br>球団優勝：0点<br>特性の功績：0点<br>国際大会・代表の栄誉：殿堂評価への加点なし<br>2035 NPB年間MVP：420点</div><div class="card gold"><h4>通算評価</h4><span class="tag">NPBスター選手（MVP受賞による評価）</span>（評価点420）</div><p>unchanged</p>';
    const log=document.createElement('div');log.innerHTML=markup;project(log,model);
    if(log.innerHTML!=='<div class="card gold"><h4>通算評価</h4><span class="tag">NPBスター選手</span>（評価点500）</div><p>unchanged</p>')throw Error('HOF_DISPLAY_POSITIVE');
    const mutations=[s=>s.replace('一軍成績：0点','一軍成績：1点'),s=>s.replace('評価点420','評価点421'),s=>s.replace('2035 NPB年間MVP','2036 NPB年間MVP'),s=>s.replace('card info','card gold'),s=>s.replace('<div class="card info">','<div class="card info" data-unknown="x">'),s=>s.replace(/<div class="card info">.*?<\/div>/,''),s=>s+s.match(/<div class="card info">.*?<\/div>/)[0]];
    for(const mutate of mutations){log.innerHTML=mutate(markup);let refused=false;try{project(log,model);}catch{refused=true;}if(!refused)throw Error('HOF_DISPLAY_CORRUPTION_ACCEPTED');}
    log.innerHTML=markup;const bad=structuredClone(model);bad.NPB.current.i=0;let refused=false;try{project(log,bad);}catch{refused=true;}if(!refused)throw Error('HOF_GRADE_CHANGE_NOT_STRICT');
  },projectHofLog.toString());
  await contractPage.close();console.log('PASS HOF display contract and 8 negative controls');
  for(const viewport of viewports)for(const c of cases){
    const label=`${c.seed}/${c.pos}/${c.balanced?'balanced':'first-row'}/${viewport.width}`;
    const base=await career('baseline',c,viewport),oldNpb=npbRegistration234?base.steps.map(s=>s.npbLegacy):null,head=await career('candidate',c,viewport,-1,oldNpb);
    const step=base.steps.findIndex((s,i)=>s.digest!==head.steps[i]?.digest);let seasonEndStep=null;
    if(step>=0||base.steps.length!==head.steps.length){
      const at=step>=0?step:Math.min(base.steps.length,head.steps.length);
      const [b,h]=[await career('baseline',c,viewport,at),await career('candidate',c,viewport,at,oldNpb)];
      // NPB-OFFER-WINDOW-01 / MLB-POSTING-DESIGN-01 (approved A1/A3): a natural career may reach a new NPB1 season-end
      // choice whose team draw shifts every later RNG value. Everything before that step stays strict; the first
      // differing step must show an approved season-end option the baseline step does not show.
      const approvedOptions=['ポスティングを申請','韓国プロ野球への海外移籍：','台湾プロ野球への海外移籍：'],newOptions=approvedOptions.filter(t=>String(h.full.dom.act).includes(t)&&!String(b.full.dom.act).includes(t));
      if(step>0&&newOptions.length&&h.full.state.lv==='NPB1'&&h.full.state.year===base.steps[at-1].year){seasonEndStep=at;}
      else{
      const d=findFirstDifference(h.full,b.full);
      // outerHTML strings are long; show the region around the first differing character.
      const near=(x,y)=>{if(typeof x!=='string'||typeof y!=='string')return [x,y].map(v=>JSON.stringify(v)?.slice(0,300));let i=0;while(x[i]===y[i])i++;return [x,y].map(v=>JSON.stringify(v.slice(Math.max(0,i-80),i+160)));};
      assert.fail(`${label} differs from ${baselineRef} at step ${at} (year ${base.steps[at]?.year}) ${d?d.path+': '+near(d.before,d.after).join(' -> '):'(length only)'}`);
      }
    }
    const last=base.steps.at(-1);assert.ok(last.calls>0,'Actual game RNG must be instrumented');
    // PLY-01: only pre-jersey baselines lack the prompt; modern baselines retain both sides and the existing projection checks.
    if(jersey)assert.equal(base.jersey.skips,0,'pre-jersey baseline has no number step');else if(seasonEndStep===null)assert.equal(base.jersey.skips,head.jersey.skips,'modern baseline retains the same number steps');
    if(jersey){assert.equal(head.jersey.board,head.steps.length,'JERSEY_BOARD_PROJECTION_COUNT');assert.equal(head.jersey.skips>0,head.jersey.pro>0,'number step appears exactly when the career reaches a professional team');if(head.jersey.pro>0){assert.ok(head.jersey.season>0,'JERSEY_SEASON_PROJECTION_COUNT');assert.ok(head.jersey.yearly>0,'JERSEY_YEARLY_PROJECTION_COUNT');assert.ok(head.jersey.table>0,'JERSEY_TABLE_PROJECTION_COUNT');}}
    // UI-DESIGN-TOKENS-06 projection must actually run: #bd-tj on every step, retirement-card elements at least once.
    if(designTokens06){assert.equal(head.tokens06.board,head.steps.length,'DESIGN_TOKENS_06_BOARD_PROJECTION_COUNT');assert.ok(head.tokens06.log>0,'DESIGN_TOKENS_06_LOG_PROJECTION_COUNT');}
    console.log(`PASS ${label}: ${base.steps.length} steps, RNG ${last.calls}, retirement ${last.year}, verified approved HOF/provenance display${npbRegistration234||headerType234?`, 2.3.4 projection registration ${head.v234.registration}/header ${head.v234.header}`:''}${amateur235?`, 2.3.5 amateur projection ${head.v234.amateur}`:''}${designTokens06?`, tokens-06 projection board ${head.tokens06.board}/log ${head.tokens06.log}`:''}; ${seasonEndStep===null?'remaining DOM/S/RNG strict':'DOM/S/RNG strict until the approved season-end choice at step '+seasonEndStep}`);
  }
  assert.deepEqual(errors,[],'Console or page errors');
  console.log(`GameView DOM E2E passed: ${cases.length*viewports.length} careers vs ${baselineRef}`);
}catch(error){failure=error;console.error(error);}
finally{
  server.closeAllConnections();server.close();server.unref();
  await Promise.race([browser.close(),new Promise(resolve=>setTimeout(resolve,5000))]);
  process.exit(failure?1:0);
}
