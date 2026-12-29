// POC only. Display-layer decoration: no RNG, no state, and stripped from the saved year history.
const root=document.documentElement,theme=()=>root.dataset.theme,log=document.querySelector('#log'),act=document.querySelector('#act');
const RULES=[ // [title pattern, required class or null, sfx (batter / pitcher), coach line, manager line]
 [/^選手誕生/,null,['ザッ…'],'ここからがスタートだ。まずは基礎を固めていくぞ！','よく来たね。あせらず、ゆっくり育っていこう。'],
 [/指名漏れ/,null,['ガーン…'],'悔しさを忘れるな。次は必ずつかみ取れ！','今日はゆっくり休もう。道はひとつじゃないよ。'],
 [/^NPBドラフト/,'gold',['ドォォン!!'],'ついに名前が呼ばれたな。胸を張って行ってこい！','おめでとう。ここまで、よくがんばったね。'],
 [/^重傷/,null,['ズキッ…'],'焦るな。治すことも練習のうちだ。','まずは体を大事に。グラウンドは待っていてくれるよ。'],
 [/^軽傷/,null,['ピキッ']],
 [/優勝.*達成|達成$/,'gold',['ワァァァッ!!'],'この景色を、しっかり目に焼きつけておけ！','みんなで勝ち取った優勝だね。おめでとう。'],
 [/^キャリアハイ/,null,['カキィィン!!','ズバァァン!!'],'ようやく本物になってきたな！','いい顔をしているね。野球が楽しそうだ。'],
 [/^引退の日/,null,['ジーン…'],'……最高の選手だったぞ。','長いあいだ、おつかれさま。'],
 [/^隠し特性解放/,'gold',['カッ!!']],[/^(トレーニング)/,'good',['グッ!']],[/^(トレーニング)/,'bad',['ガクッ']],[/./,'gold',['ドンッ!!']]];
const FACE={manga:['コーチ','<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="25" r="14" fill="#fff" stroke="#111" stroke-width="2.5"/><path d="M7 20C8 8 36 8 37 20L43 22 7 22Z" fill="#111"/><path d="M13 26l6 2M31 26l-6 2" stroke="#111" stroke-width="2.5"/><path d="M17 34q5-3 10 0" stroke="#111" stroke-width="2" fill="none"/></svg>'],
 slowlife:['監督','<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="25" r="14" fill="#ffe3c2" stroke="#4a3b2a" stroke-width="2.5"/><path d="M8 20C9 8 35 8 36 20L42 23 8 22Z" fill="#2f7a3a" stroke="#4a3b2a" stroke-width="2"/><path d="M14 28q2.5-3 5 0M25 28q2.5-3 5 0M17 33q5 4 10 0" stroke="#4a3b2a" stroke-width="2" fill="none" stroke-linecap="round"/></svg>']};
const make=(tag,cls)=>{const n=document.createElement(tag);n.className=cls;n.dataset.genreDecor='';return n;};
const titleOf=card=>{const h=card.querySelector(':scope>h4')?.cloneNode(true);h?.querySelectorAll('.event-important').forEach(x=>x.remove());return h?.textContent.trim()||'';};
function decorate(card){
 card.querySelectorAll(':scope>[data-genre-decor]').forEach(n=>n.remove());
 if(!FACE[theme()])return;const title=titleOf(card);if(!title)return;
 const rule=RULES.find(([re,cls])=>re.test(title)&&(!cls||card.classList.contains(cls)));if(!rule)return;
 const pitcher=document.querySelector('#bd-grid').dataset.pitcher==='true';
 if(theme()==='manga'){const s=make('span','genre-sfx');s.setAttribute('aria-hidden','true');s.textContent=rule[2][pitcher?1:0]||rule[2][0];card.append(s);}
 const text=rule[theme()==='manga'?3:4];if(!text)return;
 const [who,svg]=FACE[theme()],line=make('div','genre-line');line.innerHTML=svg+'<p><b></b><span></span></p>';line.querySelector('b').textContent=who;line.querySelector('span').textContent=text;card.append(line);
}
/* RPG message window: one card at a time, text revealed with the CSS Custom Highlight API so the DOM text stays whole. */
const pager=document.createElement('div');pager.className='genre-pager';pager.innerHTML='<button type="button" class="genre-next">つぎへ <span aria-hidden="true">▼</span></button><button type="button" class="genre-all">すべて表示</button>';
document.querySelector('#view-home').append(pager);
const still=matchMedia('(prefers-reduced-motion: reduce)'),highlight=globalThis.Highlight&&CSS.highlights?new Highlight():null;if(highlight)CSS.highlights.set('genre-unread',highlight);
let queue=[],typing=null;const enabled=()=>theme()==='rpg'&&!still.matches&&localStorage.getItem('poc.pager')!=='off';
const stopTyping=()=>{if(typing)clearInterval(typing);typing=null;highlight?.clear();};
function type(card){stopTyping();if(!highlight)return;const nodes=[],w=document.createTreeWalker(card.querySelector('[data-reader-body]')||card,4);while(w.nextNode())if(w.currentNode.data.trim())nodes.push(w.currentNode);
 const total=nodes.reduce((n,t)=>n+t.length,0);let shown=0;const paint=()=>{highlight.clear();let left=shown;for(const n of nodes){if(left>=n.length){left-=n.length;continue;}const r=new Range();r.setStart(n,left);r.setEnd(n,n.length);highlight.add(r);left=0;}};
 paint();typing=setInterval(()=>{shown+=2;if(shown>=total)stopTyping();else paint();},33);}
function finish(){stopTyping();for(const c of queue)delete c.dataset.genreWait;queue=[];delete root.dataset.genrePaging;requestAnimationFrame(()=>{if(act.getClientRects().length)act.scrollIntoView({block:'end'});});}
function next(){if(typing){stopTyping();return;}const card=queue.shift();if(!card){finish();return;}delete card.dataset.genreWait;type(card);card.scrollIntoView({block:'center'});}
pager.querySelector('.genre-next').onclick=next;pager.querySelector('.genre-all').onclick=finish;
function page(cards){if(!enabled()||document.querySelector('[data-career-review="retirement"]')){finish();return;}
 for(const c of cards){c.dataset.genreWait='';queue.push(c);}if(!('genrePaging' in root.dataset)){root.dataset.genrePaging='';next();pager.querySelector('.genre-next').focus({preventScroll:true});}}
let ready=false;setTimeout(()=>{ready=true;},0);
new MutationObserver(list=>{const added=new Set();for(const m of list)for(const n of m.addedNodes)if(n.nodeType===1&&!n.closest('[data-genre-decor]')){if(n.matches('.card'))added.add(n);n.querySelectorAll('.card').forEach(c=>added.add(c));}
 const cards=[...added].filter(c=>c.isConnected);if(!cards.length)return;cards.forEach(decorate);
 const body=[...log.querySelectorAll('.yr-body')].at(-1);const fresh=cards.filter(c=>!c.hidden&&!c.dataset.genreSeen&&(!body||body.contains(c)));fresh.forEach(c=>{c.dataset.genreSeen='';});if(ready&&fresh.length&&theme()==='rpg')page(fresh);
}).observe(log,{childList:true,subtree:true});
const buttons=()=>act.querySelectorAll(':scope>.btn').forEach(b=>b.toggleAttribute('data-genre-arrow',/^[▸▶]/.test(b.textContent.trim())));
new MutationObserver(buttons).observe(act,{childList:true});
const risk=document.querySelector('#bd-risk');new MutationObserver(()=>risk.style.setProperty('--g-risk',risk.textContent)).observe(risk,{childList:true,characterData:true,subtree:true});
addEventListener('yakyujinsei:displaychange',()=>{finish();log.querySelectorAll('.card').forEach(decorate);});
/* Setting for the message window. */
const dialog=document.querySelector('#display-preferences');
if(dialog){const f=document.createElement('fieldset');f.className='genre-setting';f.innerHTML='<legend>メッセージ送り（レトロRPG）</legend><div class="preference-options"><label><input type="radio" name="pocPager" value="on"><span>1件ずつ</span></label><label><input type="radio" name="pocPager" value="off"><span>まとめて表示</span></label></div>';
 dialog.querySelectorAll('fieldset')[0].after(f);const sync=()=>f.querySelectorAll('input').forEach(i=>{i.checked=(localStorage.getItem('poc.pager')==='off'?'off':'on')===i.value;});sync();f.addEventListener('change',e=>{localStorage.setItem('poc.pager',e.target.value);finish();});}
