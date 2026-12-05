// UI-STAT-LAYOUT-01 C1: 成績 summary panel for the desktop sidebar and the top of 選手 → 能力・コンディション.
// Renders CareerPresenter.statSummary() read-only. Each row group puts its label (year and team, or the level total)
// on its own full-width row so the six value columns keep their width at 320–390px.
const PANEL_CLASS='ui-stat-summary';

function rowGroup(doc,className,label,columnCount,cells,fullRest){
  const body=doc.createElement('tbody');body.className=className;
  const labelRow=doc.createElement('tr'),labelCell=doc.createElement('th');
  labelCell.scope='rowgroup';labelCell.colSpan=columnCount;labelCell.textContent=label;labelRow.appendChild(labelCell);
  const valueRow=doc.createElement('tr');
  if(fullRest){const cell=doc.createElement('td');cell.colSpan=columnCount;cell.className='ui-stat-summary-rest';cell.textContent=fullRest;valueRow.appendChild(cell);}
  else for(const {key,value} of cells){const cell=doc.createElement('td');cell.dataset.stat=key;
    // A long 勝敗 (e.g. 186勝153敗) may break only after 勝 when the panel is narrow (320px, large font, veteran totals).
    const win=key==='WL'?value.indexOf('勝')+1:0;
    if(win>0&&win<value.length)cell.append(value.slice(0,win),doc.createElement('wbr'),value.slice(win));else cell.textContent=value;
    valueRow.appendChild(cell);}
  body.append(labelRow,valueRow);return body;
}

// Replaces this container's own summary panel (and only that) and puts the new one first; null model removes it.
export function renderStatSummary(container,model){
  const doc=container.ownerDocument;
  for(const old of container.querySelectorAll(`:scope > .${PANEL_CLASS}`))old.remove();
  if(!model)return;
  const section=doc.createElement('section');section.className=`ui-panel ${PANEL_CLASS}`;
  const heading=doc.createElement('h2');heading.textContent='成績';
  const table=doc.createElement('table');table.className='ui-stat-summary-table';
  const head=doc.createElement('thead'),headRow=doc.createElement('tr'),columns=model.total.cells;
  for(const {key,label} of columns){const th=doc.createElement('th');th.scope='col';th.dataset.stat=key;th.textContent=label;headRow.appendChild(th);}
  head.appendChild(headRow);table.appendChild(head);
  if(model.latest)table.appendChild(rowGroup(doc,'ui-stat-summary-latest',model.latest.label,columns.length,model.latest.cells,model.latest.fullRest));
  table.appendChild(rowGroup(doc,'ui-stat-summary-total',model.total.label,columns.length,model.total.cells,null));
  section.append(heading,table);container.prepend(section);
}
