import { VERSION } from '../config.js';
import {incomeSummary} from './income-summary.js';
import { getDisplayPreferences } from './preferences.js';
import { shareTagPalette } from './share-theme.js';
import {removedTraitLabel} from '../engine/trait-policy.js';
import {firstTeamStats} from '../engine/hof-evaluation-policy.js';
import {formatAmateurResultLine} from './amateur-result-format.js';
import {totalColumns,intlColumns,yearlyColumns,formatStat} from './stat-columns.js';
import {leagueTotalRows} from './retirement-stats-view.js';
import {yearlyStats} from './career-presenter.js';

// Share image colors come from the current theme's CSS tokens (UI-DESIGN-TOKENS-03, DESIGN_SYSTEM_PLAN §10 D1).
// A hidden probe resolves var(--token). An opaque rgb() (every hex token) is parsed exactly, without a canvas,
// because anti-fingerprinting (e.g. Brave farbling) shifts canvas read-back by ±1. Other computed formats
// (color-mix keeps its space: oklab(), color(srgb …)) are painted on a 1x1 canvas and read back as sRGB bytes.
// The probe sits in a transparent host, so an invalid token value inherits transparent instead of the text color;
// missing, invalid or non-opaque tokens throw instead of drawing a wrong color. The result is #rrggbb because
// shareTagPalette parses hex.
const SHARE_COLOR_TOKENS={bg:'--bg',edge:'--share-edge',text:'--chalk',dim:'--dim',accent:'--amber',soft:'--share-soft',bad:'--bad'};
const SHARE_TAG_TOKENS=['--tag-legend','--tag-goldcloth','--tag-genius','--tag-negative','--share-tag','--share-tag-removed'];
// UI-LAYOUT-COMBO-01 batch 3: the header band uses the page's scoreboard band colours (themes.css).
const SHARE_BAND_TOKENS={bg:'--band-bg',text:'--band-text',dim:'--band-dim',accent:'--band-accent'};
// color-mix() tokens compute to oklab()/oklch()/color(srgb …) (UI-DESIGN-TOKENS-05). They are converted here with the
// CSS Color 4 formulas, so derived share colors never depend on canvas read-back; only unknown formats use the canvas.
const srgbByte=v=>Math.round(255*Math.min(1,Math.max(0,v)));
const encodeSrgb=c=>srgbByte(Math.abs(c)<=0.0031308?12.92*c:Math.sign(c)*(1.055*Math.abs(c)**(1/2.4)-0.055));
function oklabToRgb(L,a,b){
  const l=(L+0.3963377774*a+0.2158037573*b)**3,m=(L-0.1055613458*a-0.0638541728*b)**3,s=(L-0.0894841775*a-1.2914855480*b)**3;
  return [4.0767416621*l-3.3077115913*m+0.2309699292*s,-1.2684380046*l+2.6097574011*m-0.3413193965*s,-0.0041960863*l-0.7034186147*m+1.7076147010*s].map(encodeSrgb);
}
const NUM='(-?[\\d.]+(?:[eE][+-]?\\d+)?%?)';
const num=(v,scale=1)=>v.endsWith('%')?parseFloat(v)/100*scale:parseFloat(v);
export function parseComputedColor(color){
  let m=color.match(/^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+(?:[eE][+-]?\d+)?%?))?\)$/);
  if(m)return {rgb:m.slice(1,4).map(Number),alpha:m[4]===undefined?1:num(m[4])};
  const alphaOf=v=>v===undefined?1:num(v);
  m=color.match(new RegExp(`^color\\(srgb ${NUM} ${NUM} ${NUM}(?: / ${NUM})?\\)$`));
  if(m)return {rgb:m.slice(1,4).map(v=>srgbByte(num(v))),alpha:alphaOf(m[4])};
  m=color.match(new RegExp(`^oklab\\(${NUM} ${NUM} ${NUM}(?: / ${NUM})?\\)$`));
  if(m)return {rgb:oklabToRgb(num(m[1]),num(m[2],0.4),num(m[3],0.4)),alpha:alphaOf(m[4])};
  m=color.match(new RegExp(`^oklch\\(${NUM} ${NUM} ${NUM}(?: / ${NUM})?\\)$`));
  if(m){const C=num(m[2],0.4),h=parseFloat(m[3])*Math.PI/180;return {rgb:oklabToRgb(num(m[1]),C*Math.cos(h),C*Math.sin(h)),alpha:alphaOf(m[4])};}
  return null;
}
export function readThemeColors(names,{documentRef=document,styleOf=el=>getComputedStyle(el)}={}){
  const rootStyle=styleOf(documentRef.documentElement),host=documentRef.createElement('span'),probe=documentRef.createElement('span');
  let pixel;
  host.hidden=true;host.style.color='transparent';host.appendChild(probe);documentRef.body.appendChild(host);
  try{
    return Object.fromEntries(names.map(name=>{
      if(!rootStyle.getPropertyValue(name).trim())throw Error('SHARE_COLOR_TOKEN_MISSING '+name);
      probe.style.color=`var(${name})`;
      const color=styleOf(probe).color,parsed=parseComputedColor(color);
      let rgb;
      if(parsed){if(parsed.alpha!==1)throw Error('SHARE_COLOR_UNRESOLVED '+name+' '+color);rgb=parsed.rgb;}
      else{
        if(!pixel){const canvas=documentRef.createElement('canvas');canvas.width=canvas.height=1;pixel=canvas.getContext('2d',{willReadFrequently:true});}
        // An unparsable fillStyle is ignored, so clear and start transparent: a rejected color reads back alpha 0.
        pixel.clearRect(0,0,1,1);pixel.fillStyle='rgba(0, 0, 0, 0)';pixel.fillStyle=color;pixel.fillRect(0,0,1,1);
        const data=pixel.getImageData(0,0,1,1).data;
        if(data[3]!==255)throw Error('SHARE_COLOR_UNRESOLVED '+name+' '+color);
        rgb=[data[0],data[1],data[2]];
      }
      return [name,'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('')];
    }));
  }finally{host.remove();}
}

// Share image fonts come from the --sans/--mono tokens (UI-DESIGN-TOKENS-07, DESIGN_SYSTEM_PLAN §15) and, since
// UI-LAYOUT-COMBO-01 batch 3, --font-display (player name) and --font-board (year/age, income values); both end in
// var(--sans)/var(--mono), so a web font that fails to load falls back to those.
// Pixel sizes stay fixed (the image ignores --font-scale). A missing token throws, like a missing color token,
// because the canvas silently keeps its previous font when given an invalid font string.
export function readThemeFonts({documentRef=document,styleOf=el=>getComputedStyle(el)}={}){
  const computed=styleOf(documentRef.documentElement),fonts={};
  for(const [key,name] of [['sans','--sans'],['mono','--mono'],['display','--font-display'],['board','--font-board']]){
    const value=computed.getPropertyValue(name).trim();
    if(!value)throw new Error('SHARE_FONT_TOKEN_MISSING: '+name);
    fonts[key]=value;
  }
  return fonts;
}
// Web fonts are split by unicode-range, so each weight/family is loaded with the exact text the image draws.
// A failed or slow load must not block the image: it is drawn with whatever fonts are available.
// After one timeout the wait is skipped for the rest of the session, so repeated renders do not pay it again.
const SHARE_FONT_TIMEOUT_MS=3000;
let shareFontWaitTimedOut=false;
async function waitForShareFonts(textsByFont,{fontSet=document.fonts}={}){
  if(shareFontWaitTimedOut||!fontSet||typeof fontSet.load!=='function')return;
  const loads=[...textsByFont].map(([font,text])=>fontSet.load(font,text).catch(()=>[]));
  let timer;
  const timeout=new Promise(resolve=>{timer=setTimeout(()=>{shareFontWaitTimedOut=true;resolve();},SHARE_FONT_TIMEOUT_MS);});
  try{await Promise.race([Promise.all(loads),timeout]);}finally{clearTimeout(timer);}
}
const shareRenderSeq=new WeakMap();

// Retirement career image (canvas) with save/share buttons (OOP plan §2q).
// The career state and seed are read through getters, so a new career (S/SEED reassigned) is seen at once.
// renderShareImage is the former game.js shareImage body; game.js helpers and tables are injected.
export class ShareImage {
  #deps;#previews=new Map();
  constructor({getState,getSeed,LG_N,TEAM_COLOR,teamNick,roleN,playerType,primaryPos,traitNames,fmtIP,slgOf,fmtMoney}){
    this.#deps={getState,getSeed,LG_N,TEAM_COLOR,teamNick,roleN,playerType,primaryPos,traitNames,fmtIP,slgOf,fmtMoney};
    window.addEventListener('yakyujinsei:displaychange',()=>{
      const theme=getDisplayPreferences().theme;
      for(const [out,preview] of this.#previews){
        if(!out.isConnected){this.#previews.delete(out);continue;}
        if(preview.theme!==theme)this.render(preview.evals,out).catch(err=>console.error(err));
      }
    });
  }
  render(evals,out){return renderShareImage(this.#deps,this.#previews,evals,out);}
}

// COPY-029: sums only NPB1／MLB／KBO1／CPBL1 that firstTeamStats can verify; never infers from S.stats.
export function firstTeamCareerMilestone(state){
  const t={H:0,HR:0,SB:0,W:0,SV:0,HLD:0,SO:0};
  for(const bucket of ['CPBL','KBO','NPB','MLB']){ const st=firstTeamStats(state,bucket); if(!st)continue;
    for(const k of Object.keys(t))t[k]+=st[k]||0; }
  if(state.pos==='P')return t.W>0||t.SO>0?`主要4リーグ一軍通算：${t.W}勝 ${t.SO}奪三振 ${t.SV}セーブ ${t.HLD}ホールド`:null;
  return t.H>0?`主要4リーグ一軍通算：${t.HR}本塁打 ${t.H}安打 ${t.SB}盗塁`:null;
}

async function renderShareImage(deps,shareImagePreviews,evals,out){
  const seq=(shareRenderSeq.get(out)||0)+1;shareRenderSeq.set(out,seq);
  const textsByFont=new Map();
  drawShareImage(deps,shareImagePreviews,evals,out,textsByFont);
  await waitForShareFonts(textsByFont);
  if(shareRenderSeq.get(out)!==seq)return; // a newer render of this container won
  drawShareImage(deps,shareImagePreviews,evals,out,null);
}

// collect is a Map while collecting text for font loading (nothing is drawn or written to out), null when drawing.
function drawShareImage({getState,getSeed,LG_N,TEAM_COLOR,teamNick,roleN,playerType,primaryPos,traitNames,fmtIP,slgOf,fmtMoney},shareImagePreviews,evals,out,collect){
  const S=getState(),SEED=getSeed();
  const isP=S.pos==='P';
  const tiers=evals.map(t=>t.replace(/<[^>]+>/g,''));
  /* 特性(保持 + 刪除線標記)。 */
  const TN2=traitNames();
  const negK=['glass','scum','yips','distract','cancer','ambience','thief','latepractice'];
  const keepTr=Object.keys(TN2).filter(k=>S.traits[k]).map(k=>({label:TN2[k],key:k,neg:negK.includes(k)}));
  const remTr=(S.removed||[]).map(l=>({label:removedTraitLabel(l,S,teamNick),key:'',neg:false,rem:true}));
  /* キャリア成績列(每リーグ一列)。 */
  const leagues=['MLB','NPB','KBO','CPBL'].filter(b=>S.stats[b]);
  /* UI-STAT-LAYOUT-01 batch 2 (E7): one 通算成績 row per played level (league total for old saves), as on the web. */
  const totalRows=leagues.flatMap(b=>leagueTotalRows(S,b,LG_N));
  /* キャリア里程碑 + 名人堂資訊(加在栄誉最前面)。 */
  const milestones = [];
  /* 名人堂入選資訊。 */
  if(S.hofInfo&&S.hofInfo.length){ S.hofInfo.forEach(h=>{
    milestones.push(`${h.lg}殿堂入り・${h.yr}年目、得票率${h.pct}%`); }); }
  /* 主要4リーグ一軍通算(COPY-029)。 */
  { const line=firstTeamCareerMilestone(S); if(line)milestones.push(line); }
  /* 栄誉グループ化(に応じて年份)。 */
  const honors = milestones.slice();
  const aMap = {};
  S.honors.forEach(h => {
     const parts = h.split(' ');
     if(parts.length >= 2) { const yr = parts[0]; const awd = parts.slice(1).join(' ');
       if(!aMap[awd]) aMap[awd] = []; aMap[awd].push(yr);
     } else { if(!aMap[h]) aMap[h] = []; aMap[h].push(''); }
  });
  for(const awd in aMap) {
     const yrs = aMap[awd];
     if(yrs[0] !== '') {
       let nums = yrs.map(Number).sort((a,b)=>a-b);
       let res=[], st=nums[0], ed=nums[0];
       for(let i=1; i<=nums.length; i++){
         if(i<nums.length && nums[i]===ed+1){ ed=nums[i]; }
         else {
           if(ed-st>=2) res.push(`${st}~${ed}`);
           else if(ed-st===1) res.push(`${st},${ed}`);
           else res.push(`${st}`);
           if(i<nums.length){ st=nums[i]; ed=nums[i]; }
         }
       }
       if(yrs.length > 1) honors.push(`${awd} *${yrs.length} (${res.join(',')})`);
       else honors.push(`${awd} (${res[0]})`);
     } else {
       honors.push(`${awd}`);
     }
  }
  /* 年度別成績。 */
  const hist=S.log.slice();

  const W=920, PAD=34, scale=2;

  /* 改行計算のため,CanvasとContextを先に作り文字幅を測定。 */
  const cv=document.createElement('canvas');
  const c=cv.getContext('2d');
  const {sans,mono,display,board}=readThemeFonts();
  // The collecting pass shadows fillText on this throwaway context only; the prototype is untouched.
  if(collect)c.fillText=t=>{const key=c.font.replace(/[\d.]+px/,'16px');collect.set(key,(collect.get(key)||'')+t);};
  c.font='13px '+sans;

  /* 処理栄誉二欄改行。 */
  const colW=(W-PAD*2)/2, maxTextW=colW-20;
  const honorBlocks = honors.map(h => {
    let text = '· ' + h;
    let lines = []; let curr = '';
    for(let i=0; i<text.length; i++) {
      let test = curr + text[i];
      if(c.measureText(test).width > maxTextW && curr.length > 0) {
        lines.push(curr);
        curr = '  ' + text[i];
      } else { curr = test; }
    }
    if(curr) lines.push(curr);
    return lines;
  });
  const rows2=Math.ceil(honorBlocks.length/2);
  let leftH=0, rightH=0;
  honorBlocks.slice(0, rows2).forEach(b => leftH += b.length * 23);
  honorBlocks.slice(rows2).forEach(b => rightH += b.length * 23);
  const honorsTotalHeight = Math.max(leftH, rightH);
  /* 預估総高さ。 */
  const traitTags=keepTr.concat(remTr);
  c.font='12px '+sans;
  let measuredTagX=PAD,tagRows=traitTags.length?1:0;
  traitTags.forEach(o=>{const width=c.measureText(o.label).width+16;if(measuredTagX+width>W-PAD&&measuredTagX>PAD){tagRows++;measuredTagX=PAD;}measuredTagX+=width+8;});
  // UI-LAYOUT-COMBO-01 batch 3: the header band is 34px taller (name 46px, 18px band margin); every later
  // section moves down by the same amount, so the rest of the estimate is unchanged.
  const HEADER_SHIFT=16,BAND_MARGIN=18;
  let H=150+HEADER_SHIFT+BAND_MARGIN; // header
  H+=30+tiers.length*24+14; // 評価。
  if(traitTags.length)H+=tagRows*26+4;
  H+=34+(totalRows.length+1)*26+16; // 通算成績表（表頭の実描画は24px。既存の高さを保つため従来式のまま）。
  if(S.intlCount>0)H+=30+24+28+12; // 国際大会欄。
  H+=30+honorsTotalHeight+16; // 栄誉(二欄改行後的高さ)。

  const amaLogs = hist.filter(r => !r.st);
  const proLogs = hist.filter(r => r.st);
  if(amaLogs.length > 0) H += 34 + amaLogs.length * 20 + 24;
  if(proLogs.length > 0) H += 34 + proLogs.length * 20 + 24;

  H+=120; // Four income rows plus space for the seed/version footer.
  if(!collect){cv.width=W*scale; cv.height=H*scale;}
  c.scale(scale,scale);
  const theme=getDisplayPreferences().theme,color=readThemeColors([...Object.values(SHARE_COLOR_TOKENS),...SHARE_TAG_TOKENS.flatMap(n=>[n+'-bg',n+'-edge',n+'-text']),...Object.values(SHARE_BAND_TOKENS)]);
  const imageColor=Object.fromEntries(Object.entries(SHARE_COLOR_TOKENS).map(([key,name])=>[key,color[name]]));
  const band=Object.fromEntries(Object.entries(SHARE_BAND_TOKENS).map(([key,name])=>[key,color[name]]));
  const tokenTag=name=>({bg:color[name+'-bg'],bd:color[name+'-edge'],fg:color[name+'-text']});
  // The band covers the header (kicker, name, subtitle, trait tags) inside the frame; it ends 6px below the
  // header's former end, and the first section rule follows 12px later.
  const headerEnd=126+HEADER_SHIFT+(traitTags.length?(tagRows-1)*26+30:0),bandBottom=headerEnd+6;
  c.fillStyle=imageColor.bg; c.fillRect(0,0,W,H);
  c.fillStyle=band.bg; c.fillRect(10,10,W-20,bandBottom-10);
  c.strokeStyle=imageColor.edge; c.lineWidth=3; c.strokeRect(10,10,W-20,H-20);
  c.textBaseline='top';
  const posN={P:roleN(S.role)+'投手',C:'捕手',IF:'内野手',OF:'外野手'}[S.pos];

  // Header
  c.fillStyle=band.dim; c.font='13px '+sans; c.fillText('野球人生シミュレーター・引退記念',PAD,30);
  c.fillStyle=band.text; c.font='46px '+display; c.fillText(S.name,PAD,48);
  // The year span and the retirement age use the board face in the band accent; the whole line still shrinks by
  // one factor when it is wider than the image.
  const subtitleParts=[[`${primaryPos()}｜${playerType()}｜`,sans],[`${hist.length?hist[0].y:'?'}–${S.year}`,board,true],['｜引退時',sans],[String(S.age),board,true],['歳'+(S.pos==='P'&&S.tjCount?`｜TJ×${S.tjCount}`:''),sans]];
  const subtitleWidth=subtitleParts.reduce((sum,[text,face])=>{c.font='15px '+face;return sum+c.measureText(text).width;},0);
  const subtitleSize=subtitleWidth>W-PAD*2?Math.floor(15*(W-PAD*2)/subtitleWidth*10)/10:15;
  let subtitleX=PAD;
  subtitleParts.forEach(([text,face,accent])=>{c.font=subtitleSize+'px '+face;c.fillStyle=accent?band.accent:band.text;c.fillText(text,subtitleX,98+HEADER_SHIFT);subtitleX+=c.measureText(text).width;});
  // 特性列(header 右方)。
  let y=126+HEADER_SHIFT;
  function tagColor(o){
    if(o.rem)return tokenTag('--share-tag-removed');
    if(o.key==='legend'||o.key==='taiwan')return tokenTag('--tag-legend'); /* 金（歴史的選手・Team Taiwan）。 */
    if(o.key==='goldcloth')return tokenTag('--tag-goldcloth'); /* 黄。 */
    if(o.key==='mrteam'){ const tc=TEAM_COLOR[S.mrTeamName]||imageColor.accent; return {bg:'#ffffff',bd:tc,fg:tc}; }
    if(o.key==='genius')return tokenTag('--tag-genius'); /* 銀。 */
    if(o.neg)return tokenTag('--tag-negative');             /* 赤。 */
    return tokenTag('--share-tag');                         /* 赤系の標準特性。 */
  }
  function drawTags(items){ items.forEach(function(o){ const t=o.label, col=tagColor(o);
    const readable=shareTagPalette(col,theme);
    c.font='12px '+sans; const w=c.measureText(t).width+16;
    if(tagx+w>W-PAD&&tagx>PAD){tagx=PAD;y+=26;}
    c.fillStyle=col.bg; c.strokeStyle=col.bd; c.lineWidth=1;
    c.fillRect(tagx,y,w,20); c.strokeRect(tagx,y,w,20);
    c.fillStyle=readable.fg; c.fillText(t,tagx+8,y+3);
    if(o.rem){ c.strokeStyle=readable.fg; c.beginPath(); c.moveTo(tagx+4,y+10); c.lineTo(tagx+w-4,y+10); c.stroke(); }
    tagx+=w+8;
  }); }
  var tagx=PAD;
  if(traitTags.length){ drawTags(traitTags); y+=30; }
  y=bandBottom+12; // the tag rows above wrap exactly like the estimate (same widths), so y was headerEnd here
  c.font='13px '+sans;c.fillStyle=imageColor.text;

  // Section rules are a 3px double rule (two 1px lines) in the text colour; the 12px step is unchanged.
  function hr(){ c.strokeStyle=imageColor.text; c.lineWidth=1; for(const dy of [0.5,2.5]){ c.beginPath(); c.moveTo(PAD,y+dy); c.lineTo(W-PAD,y+dy); c.stroke(); } y+=12; }
  function sectionTitle(t){ c.fillStyle=imageColor.dim; c.font='bold 13px '+sans; c.fillText(t,PAD,y); y+=22; }
  // UI-STAT-LAYOUT-01 batch 2 (E7): column widths follow the measured text and the font steps down until the table fits
  // the image; spare width goes to the flexible column (team, truncated) or is spread over the columns. Numbers are
  // right-aligned; a vertical rule separates the counts from the rates. A span row draws its line over the stat columns.
  // textBaseline is 'top': the rule runs from the header's top to the bottom of the last row's glyphs (PR #165 review).
  function drawStatTable(head,rows,{size,numericFrom,rateFrom=-1,flex=-1,headStep,rowStep,colorOf=()=>imageColor.text,spanOf=()=>null}){
    const room=W-PAD*2;let px=size,gap,widths;
    for(;;px--){gap=Math.round(px*0.7);c.font='bold '+px+'px '+mono;widths=head.map(h=>c.measureText(h).width);c.font=px+'px '+mono;
      rows.forEach((r,ri)=>r.forEach((v,i)=>{if(i!==flex&&!(spanOf(ri)!==null&&i>=numericFrom))widths[i]=Math.max(widths[i],c.measureText(v).width);}));
      const used=widths.reduce((a,w)=>a+w,0)+gap*(widths.length-1)+(rateFrom>0?gap:0);
      if(used<=room||px<=9){if(flex>=0)widths[flex]+=Math.max(0,room-used);else{const extra=Math.min(px*2,Math.max(0,room-used)/widths.length);widths=widths.map(w=>w+extra);}break;}}
    const xs=[];let x=PAD;widths.forEach((w,i)=>{if(i===rateFrom)x+=gap;xs.push(x);x+=w+gap;});
    const fit=(t,max)=>{let s=String(t);while(c.measureText(s).width>max&&s.length>1)s=s.slice(0,-1);return s;};
    const cell=(t,i)=>{const s=i===flex?fit(t,widths[i]):String(t);c.fillText(s,i>=numericFrom?xs[i]+widths[i]-c.measureText(s).width:xs[i],y);};
    const top=y;c.font='bold '+px+'px '+mono;c.fillStyle=imageColor.dim;head.forEach(cell);y+=headStep;
    rows.forEach((r,ri)=>{const span=spanOf(ri);c.font=px+'px '+mono;c.fillStyle=colorOf(ri);
      r.forEach((v,i)=>{if(!(span!==null&&i>=numericFrom))cell(v,i);});
      if(span!==null)c.fillText(fit(span,W-PAD-xs[numericFrom]),xs[numericFrom],y);
      y+=rowStep;});
    if(rateFrom>0){const rx=Math.round(xs[rateFrom]-gap)+0.5;c.strokeStyle=imageColor.edge;c.lineWidth=1;c.beginPath();c.moveTo(rx,top);c.lineTo(rx,y-rowStep+px);c.stroke();}
  }

  // 評価。
  hr(); sectionTitle('通算評価');
  // The ★ is a capsule (accent fill, background-coloured star) like the page's 重要イベント tag; the text follows it.
  function starPill(x,top){ c.font='12px '+sans; const w=c.measureText('★').width+12,h=18,r=h/2;
    c.fillStyle=imageColor.accent; c.beginPath(); c.arc(x+r,top+r,r,Math.PI/2,Math.PI*1.5); c.arc(x+w-r,top+r,r,Math.PI*1.5,Math.PI/2); c.closePath(); c.fill();
    c.fillStyle=imageColor.bg; c.fillText('★',x+6,top+3); return w; }
  tiers.forEach(function(t){ const w=starPill(PAD,y+1); c.font='bold 16px '+sans; c.fillStyle=imageColor.accent; c.fillText(t,PAD+w+6,y); y+=24; }); y+=6;

  // 通算成績表。
  hr(); sectionTitle('通算成績');
  const totalCols=totalColumns(isP);
  drawStatTable(['',...totalCols.map(col=>col.label)],totalRows.map(r=>[r.label,...totalCols.map(col=>formatStat(col.key,r.st))]),
    {size:13,numericFrom:1,rateFrom:1+totalCols.findIndex(col=>col.rate),headStep:24,rowStep:26});
  y+=6;

  // 国際大会通算成績。
  if(S.intlCount>0){ const IS=S.intlStat;
    hr(); sectionTitle('国際大会通算（日本代表・'+S.intlCount+'大会）');
    /* UI-STAT-LAYOUT-01 batch 2 (E6/E7): the web's column names and values, rates last, drawn like the other tables
       (measured widths, 1px steps down to 9px, rule before the rates). The former 24/28px steps keep the height. */
    const icols=intlColumns(isP);
    drawStatTable(['',...icols.map(col=>col.label)],[['',...icols.map(col=>formatStat(col.key,IS))]],
      {size:13,numericFrom:1,rateFrom:1+icols.findIndex(col=>col.rate),headStep:24,rowStep:28});
    y+=6;
  }

  // 栄誉(横2列,長文は自動改行)。
  hr(); sectionTitle('通算タイトル（'+honors.length+' 件）');
  c.font='13px '+sans; c.fillStyle=imageColor.soft;
  let startY = y;
  let currY = startY;
  honorBlocks.forEach(function(b, i){
    const isRightCol = i >= rows2;
    if(i === rows2) currY = startY;
    const hx = PAD + (isRightCol ? colW : 0);
    b.forEach(line => { c.fillText(line, hx, currY); currY += 23; });
  });
  y += honorsTotalHeight + 8;

  // 年表(アマチュアとプロに分ける表格)。
  if(amaLogs.length > 0){
    hr(); sectionTitle('キャリア年表（アマチュア成績）');
    const hc=[['年',48],['年齢',40],['チーム',150],['成績',W-PAD*2-238]];
    let x=PAD; c.font='bold 12px '+mono; c.fillStyle=imageColor.dim;
    hc.forEach(function(h){ c.fillText(h[0],x,y); x+=h[1]; }); y+=20;
    c.font='11px '+mono;
    amaLogs.forEach(function(r){ x=PAD; c.fillStyle=r.inj?imageColor.bad:imageColor.text;
      const cells=[String(r.y),String(r.age),r.tm,formatAmateurResultLine(r.line)];
      cells.forEach(function(cell,i){
        let t=String(cell); const maxw=hc[i][1]-8;
        while(c.measureText(t).width>maxw&&t.length>1)t=t.slice(0,-1);
        c.fillText(t,x,y); x+=hc[i][1]; }); y+=20; });
    y+=4;
  }
  if(proLogs.length > 0){
    hr(); sectionTitle('キャリア年表（プロ成績）');
    /* UI-STAT-LAYOUT-01 batch 2 (E7/E8): the yearly columns and season values (stored rates) of the web; a full-rest
       season shows its line, as on the web; the team column takes the spare width. */
    const yc=yearlyColumns(isP);
    const pro=proLogs.map(r=>{const stats=yearlyStats(r,isP);return {cells:[String(r.y),String(r.age),r.tm+(!isP&&r.p?'·'+r.p:''),...(stats?stats.cells.map(cell=>cell.value):yc.map(()=>''))],line:stats?null:(r.line||''),inj:r.inj};});
    drawStatTable(['年','年齢','チーム',...yc.map(col=>col.label)],pro.map(r=>r.cells),{size:12,numericFrom:3,rateFrom:3+yc.findIndex(col=>col.rate),flex:2,headStep:20,rowStep:20,
      colorOf:i=>pro[i].inj?imageColor.bad:imageColor.text,spanOf:i=>pro[i].line});
    y+=4;
  }

  c.fillStyle=imageColor.accent; c.font='bold 16px '+sans;
  const income=incomeSummary(S),incomeGap=24,incomeWidth=(W-PAD*2-incomeGap)/2;
  // The amount uses the board face; label and amount shrink together until the pair fits.
  function incomeCell(entry,x,width){
    const label=entry.label+' ',amount=fmtMoney(entry.amount);
    let size=16,labelWidth,total;
    const measure=()=>{c.font='bold '+size+'px '+sans;labelWidth=c.measureText(label).width;c.font=size+'px '+board;total=labelWidth+c.measureText(amount).width;};
    measure();
    while(total>width&&size>6){size-=0.25;measure();}
    c.font='bold '+size+'px '+sans;c.fillText(label,x,y);
    c.font=size+'px '+board;c.fillText(amount,x+labelWidth,y);
  }
  incomeCell(income[0],PAD,incomeWidth);incomeCell(income[1],PAD+incomeWidth+incomeGap,incomeWidth);y+=26;
  incomeCell(income[2],PAD,incomeWidth);incomeCell(income[3],PAD+incomeWidth+incomeGap,incomeWidth);y+=26;
  incomeCell(income[4],PAD,W-PAD*2);y+=26;
  incomeCell(income[5],PAD,W-PAD*2);y+=26;



  c.fillStyle=imageColor.dim; c.font='11px '+mono; c.fillText('seed: '+SEED,PAD,H-40);
  c.textAlign='right'; c.fillText(VERSION,W-PAD,H-40); c.textAlign='left';

  if(collect)return;
  const url=cv.toDataURL('image/png');
  for(const previous of shareImagePreviews.keys())if(!previous.isConnected)shareImagePreviews.delete(previous);
  shareImagePreviews.set(out,{evals,theme});
  const fileName='野球人生リザルト_'+S.name+'.png';
  out.innerHTML=`<img src="${url}" class="share-image-preview" alt="引退リザルト画像">
    <div class="share-image-actions">
      <button class="btn main" id="sh-save">💾 保存／画像を共有</button>
      <button class="btn" id="sh-dl">端末へダウンロード</button>
    </div>
    <div class="statline share-image-hint">ボタンが使えない場合は、画像を長押しして保存してください。</div>`;
  /* ダウンロードリンク（PC・予備）。 */
  out.querySelector('#sh-dl').onclick=()=>{ const a=document.createElement('a'); a.href=url; a.download=fileName;
    document.body.appendChild(a); a.click(); a.remove(); };
  /* 共有：Web Shareを優先(写真へ保存可能),非対応時はダウンロードへ切り替える。 */
  out.querySelector('#sh-save').onclick=async ()=>{
    try{
      const blob=await (await fetch(url)).blob();
      const file=new File([blob],fileName,{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title:'野球人生リザルト',text:getState().name+' 野球人生'});
        return;
      }
    }catch(e){ if(e&&e.name==='AbortError')return; /* ユーザーによるキャンセル時はフォールバックしない。 */ }
    /* Web Share非対応時はダウンロードへ切り替える。 */
    const a=document.createElement('a'); a.href=url; a.download=fileName;
    document.body.appendChild(a); a.click(); a.remove();
  };
}
