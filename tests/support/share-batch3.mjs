// UI-LAYOUT-COMBO-01 batch 3 (tasks/LAYOUT_COMBO_BATCH3_PLAN.md D5): the share image's approved changes, expressed the same
// way on a pre-batch-3 side and on the current side, so the existing share compares keep proving "everything else unchanged".
// Approved: the header band (kicker, name in --font-display, subtitle drawn in parts with the year span/age in --font-board,
// trait tags; all 34px lower at the end), the ★ capsule before each 通算評価 row (drawn as '★' then the text instead of
// '★ '+text), the income amounts in --font-board (label and amount drawn separately), and the 3px double section rules.
// Everything below the header moves down by BATCH3_SHIFT; texts keep text, x, font and their y relative to that shift.
import assert from 'node:assert/strict';

export const BATCH3_SHIFT=34;

// list: recorded fillText calls in drawing order ({text,x,y,font,...}; extra fields are kept). Returns the list with
// - the header (kicker, name, subtitle before the 通算評価 title) as one entry {text: those texts joined, header:true},
//   followed by each trait tag {text,x,y,font,tag:true} (current y minus the 16px the band adds above the tags),
// - each 通算評価 row as {text, y, font, evaluation:true} (x left out: the capsule moves the text right),
// - each income row as {text: label + amount, x, y, income:true} (font left out: label and amount use two faces),
// - on the current side, every y below the header minus BATCH3_SHIFT.
export function normalizeShareTexts(list,{current}){
  const evalAt=list.findIndex(v=>v.text==='通算評価');assert.ok(evalAt>0,'share image: 通算評価 title after the header');
  const title=list[evalAt],isTitle=v=>v.font===title.font&&v.x===title.x;
  const nextTitle=list.findIndex((v,i)=>i>evalAt&&isTitle(v));assert.ok(nextTitle>evalAt,'share image: a section after 通算評価');
  const seed=list.findIndex(v=>v.text.startsWith('seed: '));assert.ok(seed>nextTitle,'share image: seed footer');
  // Income rows are the run right before the footer: bold body-face rows before batch 3, label/amount pairs since (tables
  // use the mono face; a section title, bold 13px body face, ends the run when the section above has no rows).
  const sansFamily=title.font.replace(/^bold 13px /,'');
  // On the current side an amount (board face, or whatever --font-board was set to) follows its label at the same y.
  const labelFont=f=>f.startsWith('bold ')&&f.replace(/^bold [\d.]+px /,'')===sansFamily;
  let incomeStart=seed;
  while(incomeStart>nextTitle&&!isTitle(list[incomeStart-1])){const v=list[incomeStart-1],label=list[incomeStart-2];
    if(!current&&labelFont(v.font)){incomeStart--;continue;}
    if(current&&label&&!isTitle(label)&&labelFont(label.font)&&label.text.endsWith(' ')&&label.y===v.y&&!labelFont(v.font)){incomeStart-=2;continue;}
    break;}
  assert.ok(incomeStart<seed,'share image: income rows before the footer');
  const shift=current?BATCH3_SHIFT:0,body=v=>({...v,y:v.y-shift});
  // The trait tags (after the kicker, the name and the subtitle: 1 text before batch 3, 5 parts since) keep their own entry:
  // same text, x and font, 16px lower inside the band.
  const tagsFrom=current?7:3,head=list.slice(0,evalAt),tags=head.slice(tagsFrom);
  assert.ok(head.length>=tagsFrom&&tags.every(v=>/^12px /.test(v.font)),'share image header: kicker, name, subtitle, then 12px tags '+JSON.stringify(head));
  const header={text:head.slice(0,tagsFrom).map(v=>v.text).join(''),header:true};
  const tagEntries=tags.map(v=>({...v,y:v.y-(current?16:0),tag:true}));
  const evaluation=list.slice(evalAt+1,nextTitle).filter(v=>!(current&&v.text==='★')).map(v=>{
    if(!current)assert.ok(v.text.startsWith('★ '),'pre-batch-3 evaluation row starts with ★: '+v.text);
    const {x,...rest}=body(v);return {...rest,text:current?v.text:v.text.slice(2),evaluation:true};});
  if(current)assert.equal(list.slice(evalAt+1,nextTitle).filter(v=>v.text==='★').length,evaluation.length,'one ★ capsule per evaluation row');
  const rows=list.slice(incomeStart,seed),income=[];
  if(current){
    assert.equal(rows.length%2,0,'income: label and amount pairs '+JSON.stringify(list.slice(Math.max(0,incomeStart-2),seed+1)));
    for(let i=0;i<rows.length;i+=2){const [label,amount]=[rows[i],rows[i+1]];
      assert.ok(label.y===amount.y&&label.text.endsWith(' ')&&labelFont(label.font)&&!labelFont(amount.font),'income pair '+JSON.stringify([label,amount]));
      income.push({text:label.text+amount.text,x:label.x,y:label.y-shift,income:true});}
  }else rows.forEach(v=>income.push({text:v.text,x:v.x,y:v.y,income:true}));
  return [header,...tagEntries,body(title),...evaluation,...list.slice(nextTitle,incomeStart).map(body),...income,...list.slice(seed).map(body)];
}

// Row ranges (device pixels) of the sections of a normalized list: from 8px above a section title (below both rule styles:
// the old 1px rule and the new double rule sit 12-9px above it) to 14px above the next title, the last section ending 2px
// above the income rows, plus the footer row. The header, 通算評価 and any skip(title) section are left out.
export function sectionRanges(norm,{scale,current,skip=()=>false,footer=true}){
  const evalTitle=norm.find(v=>v.text==='通算評価'),offset=current?BATCH3_SHIFT:0;
  const titles=norm.filter(v=>!v.header&&!v.tag&&!v.evaluation&&!v.income&&v.font===evalTitle.font&&v.x===evalTitle.x);
  const incomeTop=norm.find(v=>v.income).y,seed=norm.find(v=>v.text.startsWith('seed: ')),ranges=[];
  titles.forEach((t,i)=>{if(t.text==='通算評価'||skip(t.text))return;
    ranges.push({key:t.text,start:t.y-8,end:i+1<titles.length?titles[i+1].y-14:incomeTop-2});});
  if(footer)ranges.push({key:'footer',start:seed.y-2,end:seed.y+14});
  return ranges.map(r=>({...r,rows:[Math.round((r.start+offset)*scale),Math.round((r.end+offset)*scale)]}));
}

// Compares the pixel bytes of matching row ranges of two PNG data URLs (same width) in a page; returns the differing
// byte count, the compared row count and the differing bytes per range key.
export async function compareRowRanges(page,[pngA,pngB],[rangesA,rangesB]){
  assert.deepEqual(rangesB.map(r=>[r.key,r.rows[1]-r.rows[0]]),rangesA.map(r=>[r.key,r.rows[1]-r.rows[0]]),'matching sections and heights');
  return page.evaluate(async({images,ranges})=>{
    const data=await Promise.all(images.map(async src=>{const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const x=c.getContext('2d');x.drawImage(i,0,0);return {w:i.naturalWidth,h:i.naturalHeight,d:x.getImageData(0,0,i.naturalWidth,i.naturalHeight).data};}));
    if(data[0].w!==data[1].w)return {width:data.map(v=>v.w)};
    const W=data[0].w;let bytes=0,rows=0;const perKey={};
    ranges[0].forEach((a,k)=>{const b=ranges[1][k];let diff=0;
      if(a.rows[1]>data[0].h||b.rows[1]>data[1].h)throw Error('range outside image '+JSON.stringify([a,b,data[0].h,data[1].h]));
      for(let i=0;i<(a.rows[1]-a.rows[0])*W*4;i++)if(data[0].d[a.rows[0]*W*4+i]!==data[1].d[b.rows[0]*W*4+i])diff++;
      rows+=a.rows[1]-a.rows[0];bytes+=diff;perKey[a.key]=diff;});
    return {bytes,rows,perKey};},{images:[pngA,pngB],ranges:[rangesA,rangesB]});
}
