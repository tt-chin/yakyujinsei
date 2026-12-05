// UI-STAT-LAYOUT-01: キャリア → 年度別. At ≥1100px a table (B) with one column per stat; below it one
// expandable card per season (C2, plan D4/D5). Renders CareerPresenter.career() read-only; only one layout is in the DOM.
// Rows without per-season stats (amateur seasons, full-rest seasons) keep their current result line (D8).
// Injured seasons (row.injured, S.log[].inj) keep the retirement chronology's red bold row (batch 2, user decision (b)).
import { appendYearEvents, eventsList } from './career-event-history.js';
import { ESTIMATE_NOTE } from './stat-columns.js';

export const WIDE_QUERY='(min-width: 1100px)';
// One media listener per document. Each slot (キャリア→年度別 'career', the retirement chronology 'retirement') keeps
// only its latest section, so re-opening a tab retargets instead of accumulating; a slot redraws only while shown.
const watchers=new WeakMap();

const el=(doc,tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const yearText=row=>`${row.year}年`;
// Year and team stay in one inline run (one innerText line, wrapping only for width; proposal §8-5).
const whoParts=(doc,row,team)=>[el(doc,'span','ui-yearly-year',yearText(row)),doc.createTextNode(' '),el(doc,'span','ui-yearly-team',team)];
const hasEstimate=columns=>columns.some(({key})=>key==='slg'||key==='ops');

function tableView(doc,model,columns){
  const span=Math.max(1,columns.length);
  const scroll=el(doc,'div','ui-yearly-scroll'),table=el(doc,'table','ui-yearly-table ui-yearly-stats');
  const thead=el(doc,'thead'),headRow=el(doc,'tr');
  const first=el(doc,'th','ui-yearly-who','年度・球団（年齢）');first.scope='col';headRow.appendChild(first);
  for(const {key,label,rate} of columns.length?columns:[{key:'line',label:'成績',rate:false}]){
    const th=el(doc,'th',rate?'ui-stat-rate':'',label);th.scope='col';th.dataset.stat=key;headRow.appendChild(th);
  }
  thead.appendChild(headRow);table.appendChild(thead);
  const tbody=el(doc,'tbody');
  model.yearly.forEach((row,i)=>{
    const tr=el(doc,'tr',row.injured?'ui-yearly-injured':''),who=el(doc,'th','ui-yearly-who');who.scope='row';
    who.append(...whoParts(doc,row,`${row.team}（${row.age}歳）`));
    tr.appendChild(who);
    if(row.stats)for(const {key,value} of row.stats.cells){const td=el(doc,'td','',value);td.dataset.stat=key;tr.appendChild(td);}
    else{const td=el(doc,'td','ui-yearly-line',String(row.summary??''));td.colSpan=span;tr.appendChild(td);}
    tbody.appendChild(tr);appendYearEvents(tbody,model.events,i,1+span);
  });
  appendYearEvents(tbody,model.events,'current',1+span);
  table.appendChild(tbody);scroll.appendChild(table);
  return hasEstimate(columns)?[scroll,el(doc,'p','ui-stat-note',ESTIMATE_NOTE)]:[scroll];
}

function cardHead(doc,tag,row){
  const head=el(doc,tag,'ui-yearly-card-head');
  const who=el(doc,'span','ui-yearly-who');who.append(...whoParts(doc,row,`${row.team}・${row.age}歳`));head.appendChild(who);
  if(row.stats){
    const keys=el(doc,'span','ui-yearly-keys');
    for(const {key,label,value} of row.stats.keyCells){
      const item=el(doc,'span','ui-yearly-key');item.dataset.stat=key;
      // 勝敗 values already read "8勝5敗"; the other key values carry their column name.
      if(key!=='WL')item.appendChild(el(doc,'span','ui-yearly-key-label',label));
      item.appendChild(el(doc,'span','ui-yearly-key-value',value));keys.appendChild(item);
    }
    head.appendChild(keys);
  }else head.appendChild(el(doc,'span','ui-yearly-line',String(row.summary??'')));
  return head;
}

function eventsBlock(doc,items){
  const block=el(doc,'div','ui-yearly-card-events');
  block.append(el(doc,'h3','',`イベント（${items.length}件）`),eventsList(items,doc));
  return block;
}

function cardsView(doc,model,columns){
  const nodes=[];
  if(model.events?.status==='missing')nodes.push(el(doc,'p','ui-yearly-events-missing','イベント詳細記録なし'));
  const list=el(doc,'ol','ui-yearly-cards'),note=hasEstimate(columns);
  model.yearly.forEach((row,i)=>{
    const li=el(doc,'li',row.injured?'ui-yearly-card ui-yearly-injured':'ui-yearly-card'),items=model.events?.afterRow?.[i]||[];
    // Nothing to expand (no stats, no events): a plain row instead of an empty disclosure.
    if(!row.stats&&!items.length){li.appendChild(cardHead(doc,'div',row));list.appendChild(li);return;}
    const details=el(doc,'details');details.appendChild(cardHead(doc,'summary',row));
    const body=el(doc,'div','ui-yearly-card-body');
    if(row.stats){
      const dl=el(doc,'dl','ui-yearly-card-stats');
      for(const {key,label,value} of row.stats.cells){const dt=el(doc,'dt','',label),dd=el(doc,'dd','',value);dt.dataset.stat=key;dd.dataset.stat=key;dl.append(dt,dd);}
      body.appendChild(dl);
    }
    if(items.length)body.appendChild(eventsBlock(doc,items));
    if(row.stats&&note)body.appendChild(el(doc,'p','ui-stat-note',ESTIMATE_NOTE));
    details.appendChild(body);li.appendChild(details);list.appendChild(li);
  });
  const current=model.events?.status==='ok'?model.events.current:[];
  if(current.length){
    const li=el(doc,'li','ui-yearly-card ui-yearly-card-current'),details=el(doc,'details');
    details.append(el(doc,'summary','ui-yearly-card-head',`今季（進行中） イベント（${current.length}件）`),eventsList(current,doc));
    li.appendChild(details);list.appendChild(li);
  }
  nodes.push(list);return nodes;
}

function draw(section,model,wide){
  const doc=section.ownerDocument,heading=section.querySelector(':scope > h2');
  // Stat columns only when some season has stats: an all-amateur career keeps the single 成績 column.
  const columns=model.yearly.some(row=>row.stats)?model.yearlyColumns:[];
  section.replaceChildren(...(heading?[heading]:[]),...(wide?tableView(doc,model,columns):cardsView(doc,model,columns)));
  section.dataset.yearlyLayout=wide?'table':'cards';
}

// Fills `section` (after its h2) and redraws it when the width crosses 1100px.
export function renderYearlyStats(section,model,slot='career'){
  const doc=section.ownerDocument,view=doc.defaultView;
  // Without matchMedia there is no width to follow: draw the table (closest to the earlier layout) and do not listen.
  if(!view?.matchMedia){draw(section,model,true);return;}
  let watcher=watchers.get(doc);
  if(!watcher){
    const query=view.matchMedia(WIDE_QUERY);
    watcher={query,slots:new Map()};watchers.set(doc,watcher);
    query.addEventListener('change',()=>{for(const shown of watcher.slots.values())if(shown.section.isConnected)draw(shown.section,shown.model,watcher.query.matches);});
  }
  watcher.slots.set(slot,{section,model});
  draw(section,model,watcher.query.matches);
}
