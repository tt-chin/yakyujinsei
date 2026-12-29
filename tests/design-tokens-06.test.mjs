// UI-DESIGN-TOKENS-06 (tasks/DESIGN_SYSTEM_PLAN.md §14 T3): font-size, radius and shadow tokens keep the pre-change
// values, no stylesheet multiplies a px font size by --font-scale outside the tokens, and the fixed inline layout values
// of index.html / career-retirement.js / share-image.js live in base.css rules. Computed-style equality is proven by
// design-tokens-06-e2e at the time; this test pins the source shape. UI-DESIGN-TOKENS-08 (§16.6 T1) replaced the 19
// --fs-<px> tokens with 13 scale steps and merged the 7/9/12px component radii into --radius-md/-lg/-xl; the font-size and
// radius cases below pin that shape. UI-DESIGN-TOKENS-09 (§17.8 T1) added the 12 --space-* steps for px margin/padding/gap;
// the spacing cases pin that every such literal goes through them except the 7 whole declarations W12 = A leaves untouched
// (computed style: design-tokens-09-e2e).
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const read=rel=>readFileSync(new URL('../'+rel,import.meta.url),'utf8').replace(/\r\n/g,'\n');
let pass=0;const test=(name,fn)=>{fn();pass++;console.log('PASS '+name);};
const styles=Object.fromEntries(readdirSync(new URL('../docs/styles/',import.meta.url)).filter(f=>f.endsWith('.css')).sort().map(f=>[f,read('docs/styles/'+f)]));
const base=styles['base.css'],rootBlock=base.match(/^:root\{([^}]*)\}/)?.[1];
assert.ok(rootBlock,'base.css starts with its :root block');
const rootTokens=Object.fromEntries([...rootBlock.matchAll(/(--[\w-]+):([^;]*);/g)].map(m=>[m[1],m[2]]));
const allCss=Object.values(styles).join('\n'),outsideRoot=allCss.replace(rootBlock,'');

const FS={'--fs-3xs':8,'--fs-2xs':10,'--fs-xs':11,'--fs-sm':12,'--fs-md':13,'--fs-lg':14,'--fs-xl':15,'--fs-2xl':16,'--fs-3xl':18,'--fs-4xl':20,'--fs-5xl':24,'--fs-6xl':28,'--fs-7xl':34};
// UX-MOBILE-01 I-1 batch 2: every token is floored by --font-min (0px by default, 12px in the mobile layout).
test('base.css defines the 13 --fs-* scale tokens as max(var(--font-min),calc(<px>px * var(--font-scale,1)))',()=>{
  assert.deepEqual(Object.keys(rootTokens).filter(n=>n.startsWith('--fs-')),Object.keys(FS));
  for(const [name,px] of Object.entries(FS))assert.equal(rootTokens[name],`max(var(--font-min),calc(${px}px * var(--font-scale,1)))`,name);
  assert.equal(rootTokens['--font-min'],'0px','desktop floor leaves every token at its scaled size');
  assert.equal(base.split('@media(max-width:1099px),(max-height:699px){:root{--font-min:12px}').length,2,'one mobile 12px floor, same split as the mobile layout');
  assert.doesNotMatch(allCss,/--fs-\d+(?:-5)?(?![a-z\d])/,'old --fs-<px> name left');
});
// 59 former calc() sites plus 5 moved inline 11/12px sizes (scaled before by the preferences.css [style*=] rules),
// PLY-01 adds four base.css rules, excluded by name: the board name row (1 spacing site), #bd-number (1 font, 2 spacing),
// the 背番号 heading (1 spacing) and the number dialog row (1 spacing).
const ply01Rules=['.bd-name-row','#bd-number','.card h4.jersey-heading','.jersey-field-row'].map(sel=>{const found=[...base.matchAll(new RegExp('(?:^|\\n)'+sel.replace(/[.#]/g,'\\$&')+'\\{[^}]+\\}','g'))];assert.equal(found.length,1,sel);return found[0][0];});
const withoutPly01=css=>ply01Rules.reduce((t,r)=>t.replace(r,''),css);
// plus 1 for the EVT-01 .event-badge (1.16.11).
test('81 phase-4 font sites plus two phase-5 review headings; name button uses --fs-5xl',()=>{
  const rule=base.match(/(?:^|\n)\.random-name-button\{([^}]+)\}/);assert.ok(rule,'approved name button rule');
  assert.equal((rule[1].match(/font-size:var\(--fs-5xl\)/g)||[]).length,1,'one explicit existing font token');
  const review=styles['career-review.css'];assert.deepEqual([...review.matchAll(/font-size:var\((--fs-[\w-]+)\)/g)].map(m=>m[1]),['--fs-xl','--fs-md','--fs-md'],'two review headings and the collapsed financial detail text use shared font tokens');
  assert.equal((ply01Rules.join('\n').match(/var\(--fs-[\w-]+\)/g)||[]).length,1,'PLY-01 #bd-number font site');
  assert.deepEqual([...styles['fa-market.css'].matchAll(/font-size:var\((--fs-[\w-]+)\)/g)].map(m=>m[1]),['--fs-sm','--fs-md','--fs-md'],'FA comparison reuses three font sites after removing the sort select');
  assert.match(styles['fa-market.css'],/\.fa-sort-button\{[^}]*font:inherit;/,'header buttons inherit the shared table font');
  const report=styles['bug-report.css'];
  const attachmentNote=report.match(/(?:^|\n)\.bug-report-attachment-note\{([^}]+)\}/);
  assert.ok(attachmentNote,'bug report attachment note rule');
  assert.match(attachmentNote[1],/(?:^|;)font-size:var\(--fs-sm\)(?:;|$)/,'automatic attachment note uses the shared small font');
  assert.deepEqual([...report.matchAll(/var\((--fs-[\w-]+)\)/g)].map(m=>m[1]),['--fs-sm','--fs-sm','--fs-sm','--fs-sm'],'bug report: attachment note plus the QA-REPLAY 2c choice record note, summary and preview share one small font token');
  const guide=styles['guide.css'];
  assert.deepEqual([...guide.matchAll(/var\((--fs-[\w-]+)\)/g)].map(m=>m[1]),['--fs-2xl'],'guide uses one shared body font token');
  assert.deepEqual([...styles['stat-layout.css'].matchAll(/var\((--fs-[\w-]+)\)/g)].map(m=>m[1]),['--fs-sm','--fs-xs','--fs-xs','--fs-xs','--fs-xs','--fs-sm'],'2.6.0 stat layout: summary table, its header and row labels, estimate note, C2 key label, C2 event heading');
  assert.deepEqual([...styles['board-layout.css'].matchAll(/var\((--fs-[\w-]+)\)/g)].map(m=>m[1]),['--fs-4xl','--fs-2xl','--fs-2xl','--fs-2xl'],'UI-LAYOUT-COMBO-01 batch 1: player name, period numbers, collapse toggle 総合, collapsed name');
  assert.deepEqual([...styles['note-layout.css'].matchAll(/var\((--fs-[\w-]+)\)/g)].map(m=>m[1]),['--fs-5xl','--fs-2xl'],'UI-LAYOUT-COMBO-01 batch 2 retirement title + 2.15.1 name input 16px floor');
  assert.deepEqual([...styles['theme-slowlife.css'].matchAll(/var\((--fs-[\w-]+)\)/g)].map(m=>m[1]),['--fs-5xl','--fs-lg'],'UI-THEME-STYLE-01 slowlife: overall badge and year heading');
  assert.deepEqual([...styles['theme-manga.css'].matchAll(/var\((--fs-[\w-]+)\)/g)].map(m=>m[1]),['--fs-4xl','--fs-4xl'],'UI-THEME-STYLE-01 manga: year and card headings');
  assert.deepEqual([...styles['theme-rpg.css'].matchAll(/var\((--fs-[\w-]+)\)/g)].map(m=>m[1]),['--fs-lg'],'UI-THEME-STYLE-01 rpg: year heading');
  // UX-MOBILE-01 I-1 batch 2: the save message's fixed 11px moved to the shared token; pinned here, outside the 81.
  const saveLive='#save-live{display:flex;align-items:center;gap:var(--space-xs);font-size:var(--fs-xs);';
  assert.equal(styles['browser-save.css'].split(saveLive).length,2,'save message uses the shared extra-small token');
  const original=withoutPly01(outsideRoot).replace(guide,'').replace(review,'').replace(styles['fa-market.css'],'').replace(report,'').replace(styles['stat-layout.css'],'').replace(styles['board-layout.css'],'').replace(styles['note-layout.css'],'').replace(styles['theme-slowlife.css'],'').replace(styles['theme-manga.css'],'').replace(styles['theme-rpg.css'],'').replace(rule[0],rule[0].replace('font-size:var(--fs-5xl)','')).replace(saveLive,'');
  const header='#bd-grid[data-pitcher="true"] :is(#bd-sal,#bd-tj-gauge){font-size:clamp(10px,2.8vw,var(--fs-lg))}';
  assert.equal(styles['game-shell.css'].split(header).length,2,'one approved responsive four-column font rule');
  const used=[...original.replace(header,header.replace('var(--fs-lg)','')).matchAll(/var\((--fs-[\w-]+)\)/g)].map(m=>m[1]);
  assert.equal(used.length,81,'phase-4 allocation adds five shared font sites');
  assert.deepEqual(used.filter(n=>!(n in rootTokens)),[],'undefined --fs token');
  // The responsive home title now uses clamp(26px,4vw,40px); the shared scale is retained.
  assert.deepEqual(Object.keys(FS).filter(n=>!used.includes(n)),[],'floating return arrow uses the former home-title size token');
});
test('--font-scale is multiplied only by the tokens and the two .abrow widths',()=>{
  const sites=Object.entries(styles).flatMap(([f,css])=>[...css.replace(f==='base.css'?rootBlock:'\0','').matchAll(/[^;{}]*var\(--font-scale[^;}]*/g)].map(m=>f+' '+m[0].trim()));
  assert.deepEqual(sites,['preferences.css width:calc(74px * var(--font-scale))','preferences.css width:calc(58px * var(--font-scale))']);
});
const SHADOW={'--shadow-glow':'0 0 8px var(--amber)','--shadow-team-badge':'0 2px 4px var(--team-label-shadow)','--shadow-team-dot':'0 0 2px var(--team-dot-shadow)','--shadow-die':'inset 0 -3px 0 var(--dice-shadow)','--shadow-current':'inset 0 -2px 0 var(--amber)'};
test('shadow tokens keep the pre-change values and replace every literal; component radii merged (-08)',()=>{
  for(const [name,value] of Object.entries(SHADOW)){
    assert.equal(rootTokens[name],value,name);
    assert.ok(outsideRoot.includes(`var(${name})`),name+' used');
  }
  for(const value of Object.values(SHADOW))assert.ok(!outsideRoot.includes(value),'literal shadow left: '+value);
  assert.deepEqual([...outsideRoot.matchAll(/border-radius:(7|9|12)px/g)].map(m=>m[0]),[],'literal 7/9/12px radius left');
  assert.doesNotMatch(allCss,/--radius-(?:link|die|menu)\b/,'component radius token left');
  for(const [sel,token] of [['.salary-detail-link','--radius-md'],['.die','--radius-lg'],['#board-menu-panel','--radius-xl']])
    assert.match(allCss,new RegExp('(?:^|\\n)'+sel.replace(/[.#]/g,'\\$&')+'\\{[^}]*border-radius:var\\('+token+'\\)'),sel);
});
const SPACE={'--space-4xs':2,'--space-3xs':4,'--space-2xs':6,'--space-xs':8,'--space-sm':10,'--space-md':12,'--space-lg':16,'--space-xl':20,'--space-2xl':24,'--space-3xl':32,'--space-4xl':40,'--space-5xl':60};
const isSpace=n=>n.startsWith('--space-')&&n!=='--space-scale';
test('base.css defines the 12 --space-* steps as plain px (-09)',()=>{
  assert.deepEqual(Object.keys(rootTokens).filter(isSpace),Object.keys(SPACE));
  for(const [name,px] of Object.entries(SPACE))assert.equal(rootTokens[name],px+'px',name);
});
// §17.3 W12 = A: a declaration containing calc()/var()/env(), auto or a negative value is left whole; these 7 keep a
// top-level px literal. Every other margin/padding/gap px value is a var(--space-*) (W11: 0 stays a literal).
// Home redesign replaces the old 16px auto wrap margin with 0 auto.
const KEEP_PX=['base.css|#board|padding','base.css|#log|padding','base.css|.salary-detail-dialog|padding',
  'ui-navigation.css|#main-nav|padding','ui-navigation.css|#view-player,#view-career|padding','ui-navigation.css|.ui-ability-guide|margin'];
test('px spacing uses tokens outside the 6 remaining untouched declarations',()=>{
  const SP=/^(?:margin|padding|gap|row-gap|column-gap)(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?$/,kept=[];
  for(const [f,raw] of Object.entries(styles)){
    const css=raw.replace(/\/\*[\s\S]*?\*\//g,'');
    for(const m of css.matchAll(/([{;]\s*)([a-z-]+)\s*:\s*([^;{}]+)/g)){
      if(!SP.test(m[2]))continue;
      const open=css.lastIndexOf('{',m.index+m[1].length-1),start=Math.max(css.lastIndexOf('}',open-1),css.lastIndexOf('{',open-1));
      const sel=css.slice(start+1,open).trim().replace(/\s+/g,' '),val=m[3].replace(/var\(--space-[\w-]+\)/g,'');
      let depth=0,tok='';const top=[];for(const ch of val+' '){if(ch==='(')depth++;if(ch===')')depth--;if(!depth&&/\s/.test(ch)){if(tok)top.push(tok);tok='';}else tok+=ch;}
      if(top.some(t=>/^\d*\.?\d+px$/.test(t)))kept.push(f+'|'+sel+'|'+m[2]);
    }
  }
  assert.deepEqual(kept.sort(),[...KEEP_PX].sort());
});
// EVT-01 (1.16.11) added 2: .event-badge padding and margin-right. EVT-01 E3 (1.16.12) added 5: sticky event details left and width, .ui-yearly-events-body margin, its li margin, badge margin-right.
test('UI 2.0 spacing sites and the name row use shared tokens',()=>{
  const rule=base.match(/(?:^|\n)\.player-name-row\{([^}]+)\}/);assert.ok(rule,'approved name row rule');
  assert.equal((rule[1].match(/gap:var\(--space-xs\)/g)||[]).length,1,'one explicit existing spacing token');
  const review=styles['career-review.css'];const added=[...review.matchAll(/var\((--space-[\w-]+)\)/g)].map(m=>m[1]).filter(isSpace);assert.equal(added.length,16,'season disclosures and salary-detail control add five approved spacing-token sites');assert.deepEqual(added.filter(n=>!(n in rootTokens)),[],'undefined phase-5 spacing token');
  assert.equal([...ply01Rules.join('\n').matchAll(/var\((--space-[\w-]+)\)/g)].map(x=>x[1]).filter(isSpace).length,5,'PLY-01 spacing sites');
  const report=styles['bug-report.css'];
  const reportSpacing=[...report.matchAll(/var\((--space-[\w-]+)\)/g)].map(m=>m[1]).filter(isSpace);
  assert.deepEqual(reportSpacing,['--space-sm','--space-md','--space-xs','--space-md','--space-sm','--space-md','--space-sm','--space-sm'],'bug report uses eight shared spacing sites (three from the QA-REPLAY 2c choice record)');
  assert.deepEqual(reportSpacing.filter(n=>!(n in rootTokens)),[],'undefined bug report spacing token');
  const guide=styles['guide.css'];
  const guideSpacing=[...guide.matchAll(/var\((--space-[\w-]+)\)/g)].map(m=>m[1]);
  assert.deepEqual(guideSpacing,['--space-lg','--space-xs','--space-xl','--space-3xl','--space-sm','--space-md','--space-sm','--space-sm','--space-sm','--space-sm','--space-lg','--space-lg','--space-xs','--space-lg'],'guide spacing uses the shared tokens');
  assert.deepEqual([...styles['stat-layout.css'].matchAll(/var\((--space-[\w-]+)\)/g)].map(m=>m[1]).filter(isSpace).sort(),['--space-3xs','--space-3xs','--space-3xs','--space-4xs','--space-4xs','--space-4xs','--space-4xs','--space-4xs','--space-4xs','--space-xs','--space-xs','--space-xs','--space-xs','--space-xs','--space-xs'],'2.6.0 stat layout uses fourteen shared spacing-token sites; UX-MOBILE-01 I-1 batch 2 adds the yearly row column gap (15)');
  assert.deepEqual([...styles['board-layout.css'].matchAll(/var\((--space-[\w-]+)\)/g)].map(m=>m[1]).filter(isSpace).sort(),['--space-2xl','--space-2xl','--space-2xs','--space-2xs','--space-2xs','--space-2xs','--space-3xs','--space-3xs','--space-3xs','--space-4xs','--space-4xs','--space-md','--space-sm','--space-xl','--space-xs','--space-xs','--space-xs','--space-xs'],'UI-LAYOUT-COMBO-01 batch 1 uses eighteen shared spacing-token sites');
  assert.deepEqual([...styles['note-layout.css'].matchAll(/var\((--space-[\w-]+)\)/g)].map(m=>m[1]).filter(isSpace).sort(),['--space-3xs','--space-lg','--space-lg','--space-sm'],'UI-LAYOUT-COMBO-01 batch 2 + 2.15.1: card spacing in a year, year heading, panel heading rule');
  assert.deepEqual([...styles['theme-slowlife.css'].matchAll(/var\((--space-[\w-]+)\)/g)].map(m=>m[1]).filter(isSpace).sort(),['--space-2xs','--space-3xs','--space-3xs','--space-3xs','--space-lg','--space-sm','--space-sm'],'UI-THEME-STYLE-01 slowlife: board grid, pills and tab tracks');
  assert.deepEqual([...styles['theme-manga.css'].matchAll(/var\((--space-[\w-]+)\)/g)].map(m=>m[1]).filter(isSpace).sort(),['--space-2xs','--space-2xs','--space-3xs','--space-4xs','--space-xs','--space-xs'],'UI-THEME-STYLE-01 manga: title, role label, comic panels');
  assert.deepEqual([...styles['theme-rpg.css'].matchAll(/var\((--space-[\w-]+)\)/g)].map(m=>m[1]).filter(isSpace).sort(),['--space-2xs','--space-3xl','--space-3xs','--space-3xs','--space-4xs','--space-xs'],'UI-THEME-STYLE-01 rpg: tab windows, cursor, cards, command window');
  // UX-MOBILE-01 I-1 batch 2: the event card summary grows to a 44px hit area, a negative margin keeps its position and
  // position:relative keeps the overlapped bottom edge tappable;
  // pinned here and counted as its former single padding site.
  const summaryHit='[data-reader-details]>summary,[data-event-calculation]>summary{cursor:pointer;color:var(--dim);font-size:var(--fs-sm);position:relative;min-height:44px;padding-block:var(--space-md);margin-block:calc(var(--space-3xs) - var(--space-md))}';
  assert.equal(styles['decision-presentation.css'].split(summaryHit).length,2,'summary hit area is 44px with an offsetting negative margin');
  const original=withoutPly01(outsideRoot).replace(guide,'').replace(review,'').replace(styles['fa-market.css'],'').replace(report,'').replace(styles['stat-layout.css'],'').replace(styles['board-layout.css'],'').replace(styles['note-layout.css'],'').replace(styles['theme-slowlife.css'],'').replace(styles['theme-manga.css'],'').replace(styles['theme-rpg.css'],'').replace(rule[0],rule[0].replace('gap:var(--space-xs)','')).replace(summaryHit,summaryHit.replace('padding-block:var(--space-md);margin-block:calc(var(--space-3xs) - var(--space-md))','padding-block:var(--space-3xs)'));
  const used=[...original.matchAll(/var\((--space-[\w-]+)\)/g)].map(m=>m[1]).filter(isSpace);
  assert.doesNotMatch(styles['decision-presentation.css'],/#decision-summary|#decision-question/,'approved removal of summary placeholder styles');
  assert.match(styles['decision-presentation.css'],/#decision-jump\{[^}]*font-size:calc\(var\(--fs-6xl\) \* \.8\)/,'80% arrow uses the shared size token');
  assert.equal(used.length,236-7+2,'removed summary padding (2), reserved jump width (2), old jump position (2), desktop summary padding (1); dice marker gap and offset (2); other spacing sites unchanged');
  assert.equal([...styles['fa-market.css'].matchAll(/var\((--space-[\w-]+)\)/g)].length,9,'FA comparison uses nine shared spacing sites after replacing label/select with header buttons');
  assert.match(styles['allocation-presentation.css'],/padding:0 var\(--space-2xs\);line-height:1\.6;white-space:nowrap/,'approved compact label retains tokenized inline padding');
  assert.deepEqual(used.filter(n=>!(n in rootTokens)),[],'undefined --space token');
  assert.deepEqual(Object.keys(SPACE).filter(n=>!used.includes(n)),[],'unused --space token');
});
// §14.3 D3: the rules that took over the inline values (also the hit list of design-tokens-06-e2e).
const RULES=['#app-version','#btn-start','#seed-show','#seed-re','.home-credit','.home-credit a','#bd-tj','.card p.retire-league','table.fin .cell-nowrap','table.fin .cell-left','table.fin .ama-line','.card h4.intl-heading','.share-actions','#sh-img,#sh-url,#sh-save,#sh-dl','#sh-out','#sh-url-status .replay-url-input','.share-image-preview','.share-image-actions','.statline.share-image-hint'];
test('base.css carries one rule per moved inline value',()=>{for(const r of RULES)assert.equal(base.split('\n'+r+'{').length-1,1,r);});
test('index.html keeps only display:none toggles inline',()=>{
  const html=read('docs/index.html');
  assert.deepEqual([...html.matchAll(/\sstyle="([^"]*)"/g)].map(m=>m[1]),Array(4).fill('display:none'));
  assert.match(html,/<footer class="home-credit">/);
});
test('career-retirement.js keeps only runtime inline styles',()=>{
  const src=read('docs/src/engine/career-retirement.js');
  // UI-STAT-LAYOUT-01 batch 2 (E1/F2): the two ${cS} injured-row styles left with the old career table; the shared yearly view marks
  // injured seasons with the ui-yearly-injured class instead.
  assert.deepEqual([...src.matchAll(/style="([^"]*)"/g)].map(m=>m[1]),['color:var(--bad);font-weight:700;',"--team-color:'+(TEAM_COLOR[S.mrTeamName]||'#a71930')+'"]);
  assert.doesNotMatch(src,/\.style\.|cssText|style=\\/);
  assert.match(src,/input\.className='replay-url-input'/);
});
test('share-image.js keeps only the theme-color probe styles',()=>{
  const src=read('docs/src/ui/share-image.js');
  assert.doesNotMatch(src,/style=|cssText/);
  assert.deepEqual([...src.matchAll(/(\w+)\.style\.(\w+)=/g)].map(m=>m[1]+'.'+m[2]),['host.color','probe.color']);
});
console.log(`design-tokens-06: ${pass} cases PASS.`);
