// Read-only presentation of the existing allocation closure and its rendered resources.
// Never calls growth rules, changes S, creates a second draft or confirms a choice.
// Dice pips, per-ability markers and the hover preview are drawn from the rendered dice and the
// read-only data-allocated-dice list; they never decide which die is spent.
const pips=(doc,value,hidden)=>{const node=doc.createElement('span');node.dataset.allocationPips=String(value);if(hidden)node.setAttribute('aria-hidden','true');return node;};
export class AllocationPresentation {
  constructor({documentRef,getDecision}){
    this.doc=documentRef;this.getDecision=getDecision;this.act=documentRef.getElementById('act');
    this.home=documentRef.getElementById('view-home');this.sessions=new WeakMap();
    this.act.addEventListener('focusin',event=>{const target=event.target.closest('.abrow,#al-btm button');if(target)this.focusTarget=target;});
    // Keep the just-used row's preview hidden until the pointer or focus leaves that row. The rule lives in
    // <head>, not on the row, so the original allocation nodes and markup stay unchanged while it toggles.
    // A pointer allocation is released when the pointer or focus leaves the row; a keyboard allocation only when
    // focus leaves it, so moving the mouse does not bring back the preview on the still-focused row.
    for(const type of ['pointerdown','keydown'])documentRef.addEventListener(type,event=>{
      if(type==='pointerdown')this.lastInput='pointer';else if((event.key==='Enter'||event.key===' ')&&event.target.closest?.('#act .abrow[aria-disabled="false"]'))this.lastInput='keyboard';
    },true);
    const active=()=>{const session=this.currentView&&this.sessions.get(this.currentView);return session?.suppressed?session:null;};
    const inSuppressedRow=(node,session)=>{const row=node?.closest?.('.abrow');return !!row&&this.act.contains(row)&&row.dataset.abilityKey===session.suppressed;};
    const unsuppress=session=>{session.suppressed=null;session.suppressedBy=null;this.suppress(null);};
    const release=(event,byPointer)=>{
      const session=active();if(!session||(byPointer&&session.suppressedBy==='keyboard'))return;
      if(!inSuppressedRow(event.target,session))unsuppress(session);
    };
    // Re-rendered rows under a resting pointer receive boundary events; only a real pointer move releases it.
    let pointer=null;documentRef.addEventListener('pointermove',event=>{const moved=!pointer||pointer[0]!==event.clientX||pointer[1]!==event.clientY;pointer=[event.clientX,event.clientY];if(moved)release(event,true);});
    documentRef.addEventListener('focusin',event=>release(event,false));
    // A blur to the document fires no focusin. Check a frame later, after a re-render has restored focus to the row.
    documentRef.addEventListener('focusout',()=>documentRef.defaultView.requestAnimationFrame(()=>{
      const session=active();if(session?.suppressedBy==='keyboard'&&!inSuppressedRow(documentRef.activeElement,session))unsuppress(session);
    }));
  }
  stopReveal(resetOffset=true){this.cancelReveal?.();this.cancelReveal=null;if(resetOffset)this.doc.documentElement.style.removeProperty('--allocation-viewport-gap');}
  visibleBounds(){
    const win=this.doc.defaultView,visual=win.visualViewport;
    return {top:Math.max(visual?.offsetTop||0,this.doc.getElementById('main-nav').getBoundingClientRect().bottom),bottom:Math.min(win.innerHeight,(visual?.offsetTop||0)+(visual?.height??win.innerHeight))};
  }
  revealConfirmation(view,footer,confirm){
    this.stopReveal();
    const win=this.doc.defaultView,visual=win.visualViewport,listeners=[];let frame=0;
    const valid=()=>this.getDecision()===view&&!this.home.hidden&&confirm.isConnected&&footer.contains(confirm)&&!this.doc.querySelector('dialog[open]');
    const reveal=()=>{
      frame=0;if(!valid()){this.stopReveal();return;}
      const bounds=this.visibleBounds(),outside=box=>box.bottom>bounds.bottom+1||box.top<bounds.top-1;
      if(outside(confirm.getBoundingClientRect()))footer.scrollIntoView({block:'end',behavior:'instant'});
      // Only compensate an observed sticky-footer overlap, after normal scrolling.
      // Browsers that already position it inside visualViewport need no offset.
      const previous=parseFloat(this.doc.documentElement.style.getPropertyValue('--allocation-viewport-gap'))||0;
      const gap=win.getComputedStyle(footer).position==='sticky'?Math.min(Math.max(0,win.innerHeight-bounds.bottom),Math.max(0,footer.getBoundingClientRect().bottom+previous-bounds.bottom)):0;
      if(gap>0)this.doc.documentElement.style.setProperty('--allocation-viewport-gap',gap+'px');
      else this.doc.documentElement.style.removeProperty('--allocation-viewport-gap');
      if(outside(confirm.getBoundingClientRect()))footer.scrollIntoView({block:'end',behavior:'instant'});
    };
    const schedule=()=>{if(!frame)frame=win.requestAnimationFrame(reveal);};
    const listen=(target,type,handler)=>{target?.addEventListener(type,handler,{passive:true});if(target)listeners.push([target,type,handler]);};
    // Follow toolbar/viewport changes only until the next intentional user action.
    // Never fight manual reading, reopen an old decision, or move keyboard focus.
    for(const type of ['pointerdown','touchstart','wheel','keydown'])listen(this.doc,type,event=>{
      // Do not move a footer button between pointer-down and click. Its native
      // action will clear/re-render the footer; scrolling elsewhere releases it.
      const activating=event.target.closest?.('#al-btm button')&&(type==='pointerdown'||type==='touchstart'||(type==='keydown'&&['Enter',' '].includes(event.key)));
      this.stopReveal(!activating);
    });
    listen(this.doc,'yakyujinsei:mainview',()=>this.stopReveal());
    listen(win,'resize',schedule);listen(visual,'resize',schedule);listen(visual,'scroll',schedule);
    this.cancelReveal=()=>{if(frame)win.cancelAnimationFrame(frame);for(const [target,type,handler] of listeners)target.removeEventListener(type,handler);};
    schedule();
  }
  suppress(key){
    if(!this.suppressStyle){if(!key)return;this.suppressStyle=this.doc.createElement('style');this.suppressStyle.dataset.allocationNextSuppressed='';this.doc.head.append(this.suppressStyle);}
    this.suppressStyle.textContent=key?`#act .abrow[data-ability-key="${this.doc.defaultView.CSS.escape(key)}"]>[data-allocation-next-die]{display:none}`:'';
  }
  fly(row,value){
    const win=this.doc.defaultView,from=[...this.act.querySelectorAll('#dice .die.used')].pop(),target=row.querySelector('[data-allocation-dice-markers] > :last-child');
    if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!from||!target||typeof target.animate!=='function')return;
    const a=from.getBoundingClientRect(),b=target.getBoundingClientRect();if(!a.width||!b.width)return;
    const flyer=pips(this.doc,value,true);flyer.dataset.allocationFlyer='';Object.assign(flyer.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'});
    this.doc.body.append(flyer);
    const dx=a.left+a.width/2-b.left-b.width/2,dy=a.top+a.height/2-b.top-b.height/2,scale=a.width/b.width;
    const motion=flyer.animate([{transform:`translate(${dx}px,${dy}px) scale(${scale})`},{transform:`translate(${dx/2}px,${dy/2-24}px) scale(${(scale+1)/2})`,offset:.5},{transform:'none'}],{duration:300,easing:'ease-out'});
    const fade=target.animate([{opacity:0},{opacity:0,offset:.9},{opacity:1}],{duration:300});
    // A scroll moves the marker away from the fixed landing point: stop and show the marker instead.
    // Animation cancel events arrive a frame later, so the flyer is removed synchronously here.
    const end=()=>{flyer.remove();win.removeEventListener('scroll',stop,true);if(this.flight?.stop===stop)this.flight=null;},stop=()=>{motion.cancel();fade.cancel();end();};
    win.addEventListener('scroll',stop,{capture:true,passive:true});motion.onfinish=end;
    this.flight={stop,target};
  }
  clear(){this.stopReveal();this.suppress(null);this.flight?.stop();this.home?.removeAttribute('data-allocation-open');this.act.removeAttribute('data-allocation-session');this.observer?.disconnect();this.observedFooter=null;for(const name of ['--allocation-footer-height','--allocation-viewport-gap'])this.doc.documentElement.style.removeProperty(name);}
  sync(){
    const view=this.getDecision();
    if(view?.kind!=='ALLOCATION'||!this.act.querySelector('#al-rows')){this.clear();return;}
    if(this.currentView!==view){this.focusTarget=null;this.currentView=view;}
    let session=this.sessions.get(view);
    if(!session){session={abilities:{...view.state.ab},carry:{...view.state.carry}};this.sessions.set(view,session);}
    this.home.dataset.allocationOpen='';this.act.dataset.allocationSession=this.act.dataset.decisionId;
    const dice=this.act.querySelector('#dice'),pool=this.act.querySelector('#al-top .pool');
    // Consume the original renderer's resource count; do not duplicate any growth/cost rule.
    const remaining=dice?dice.querySelectorAll('.die:not(.used)').length:Number(pool?.textContent.match(/：\s*(\d+)/)?.[1]);
    if(!Number.isFinite(remaining))return;
    const unit=dice?'サイコロ':'ポイント',resource=`残り${unit}：${remaining}${dice?'個':'点'}`;
    let period=this.act.querySelector('[data-allocation-period]');
    if(!period){period=this.doc.createElement('p');period.dataset.allocationPeriod='';this.act.prepend(period);}
    period.textContent=`${view.year}年`;
    let guide=this.act.querySelector('[data-allocation-guide]');
    if(!guide){
      guide=this.doc.createElement('details');guide.dataset.allocationGuide='';
      const summary=this.doc.createElement('summary');summary.textContent='配分方法';guide.append(summary);
      const title=this.act.querySelector(':scope > .title'),original=this.doc.createElement('div');original.dataset.allocationOriginal='';
      original.append(...title.childNodes);guide.append(original);title.textContent=dice?'トレーニング':original.textContent;
      for(const text of ['サイコロは表示順に1個ずつ、ポイントは1点ずつ能力へ投入します。','現在値・潜在能力と育成点の進捗を確認してください。潜在能力を超えると必要な育成点が増えます。','「元に戻す」「すべてリセット」で今回の配分を戻せます。資料を見て戻っても同じ訓練を続けられます。']){
        const p=this.doc.createElement('p');p.textContent=text;guide.append(p);
      }
      this.act.querySelector('#al-top').after(guide);
    }
    // A re-render replaced the marker a flight is heading for: end it rather than show the marker twice.
    if(this.flight&&!this.flight.target.isConnected)this.flight.stop();
    let current=0;const allocated={};
    if(dice){
      for(const die of dice.querySelectorAll('.die'))if(!die.querySelector(':scope > [data-allocation-pips]'))die.append(pips(this.doc,Number(die.textContent),true));
      current=Number(dice.querySelector('.die.active:not(.used)')?.textContent)||0;
    }
    for(const row of this.act.querySelectorAll('#al-rows .abrow')){
      const key=row.dataset.abilityKey,now=view.state.ab[key],before=session.abilities[key];
      const preview=this.doc.createElement('span');preview.dataset.allocationPreview='';preview.id='allocation-preview-'+key;
      const gain=now-before,carry=view.state.carry?.[key]||0;
      preview.textContent=`今回 ${before} → ${now}（${gain>=0?'+':''}${gain}）｜育成点 ${row.querySelector('.progress').textContent}｜繰越 ${session.carry[key]||0} → ${carry}`;
      row.querySelector('[data-allocation-preview]')?.remove();row.querySelector('[data-allocation-action]')?.remove();
      row.setAttribute('aria-describedby',preview.id);row.append(preview);
      const action=this.doc.createElement('span');action.dataset.allocationAction='';action.setAttribute('aria-hidden','true');
      action.textContent=now>=80?'上限':remaining===0?'配分済み':dice?'サイコロを投入':'+1ポイント';row.append(action);
      if(!dice)continue;
      const name=row.querySelector('.nm'),values=(row.dataset.allocatedDice||'').split(',').filter(Boolean);allocated[key]=values.length;
      const existing=name.querySelector(':scope > [data-allocation-dice-markers]');row.querySelector(':scope > [data-allocation-next-die]')?.remove();
      // Keep the same marker nodes when nothing changed (a sync without a re-render); rebuild otherwise.
      if(existing&&[...existing.children].map(n=>n.dataset.allocationPips).join(',')!==values.join(','))existing.remove();
      if(values.length&&!existing?.isConnected){const markers=this.doc.createElement('span');markers.dataset.allocationDiceMarkers='';markers.setAttribute('aria-hidden','true');markers.append(...values.map(value=>pips(this.doc,value)));name.append(markers);}
      row.setAttribute('aria-label',now>=80?`${name.textContent}：上限に達しました`:remaining===0?name.textContent:`${name.textContent}に${current}のサイコロを割り当てる`);
      if(row.getAttribute('aria-disabled')==='false'&&current){const next=pips(this.doc,current,true);next.dataset.allocationNextDie='';row.append(next);}
    }
    if(dice){
      // A grown marker list is the allocation that just happened; Undo/Reset only shrink it.
      const previous=session.allocated,added=previous&&Object.keys(allocated).find(key=>allocated[key]>(previous[key]||0));session.allocated=allocated;
      if(added){session.suppressed=added;session.suppressedBy=this.lastInput==='keyboard'?'keyboard':'pointer';this.lastInput=null;}
      this.suppress(session.suppressed);
      if(added){const row=this.act.querySelector(`#al-rows .abrow[data-ability-key="${added}"]`),last=row?.querySelector('[data-allocation-dice-markers] > :last-child');if(last)this.fly(row,Number(last.dataset.allocationPips));}
    }
    const footer=this.act.querySelector('#al-btm');
    footer.querySelector('[data-allocation-status]')?.remove();footer.querySelector('[data-allocation-confirm-placeholder]')?.remove();
    const status=this.doc.createElement('p');status.dataset.allocationStatus='';status.id='allocation-status';
    const confirm=footer.querySelector('.main'),allCap=[...this.act.querySelectorAll('.abrow')].every(row=>row.classList.contains('capped'));
    status.textContent=resource+'｜'+(remaining>0&&!allCap?(dice?'残りのサイコロを割り当ててください':'残りのポイントを配分してください'):remaining>0?`上限のため、残りの${unit}は確定時に破棄されます。`:'配分内容を確認して確定してください');
    footer.prepend(status);
    if(dice){
      // #al-btm is rebuilt on every render, so completion is announced from a node outside it,
      // once per transition from remaining dice to none (Undo/Reset re-arm it).
      let announcer=this.act.querySelector(':scope > [data-allocation-announcer]');
      if(!announcer){announcer=this.doc.createElement('p');announcer.dataset.allocationAnnouncer='';announcer.setAttribute('role','status');announcer.setAttribute('aria-live','polite');announcer.setAttribute('aria-atomic','true');this.act.append(announcer);}
      if(remaining>0)announcer.textContent='';else if(session.remaining>0)announcer.textContent=status.textContent;
      session.remaining=remaining;
    }
    if(!confirm){const disabled=this.doc.createElement('button');disabled.type='button';disabled.className='btn main';disabled.dataset.allocationConfirmPlaceholder='';disabled.disabled=true;disabled.textContent='確定 ▸';disabled.setAttribute('aria-describedby','allocation-status');footer.append(disabled);}
    // The old cap label says dice even in point mode. Correct only this display copy.
    if(confirm&&!dice&&allCap&&remaining>0)confirm.textContent='能力が上限に達しました。残ったポイントを捨てます ▸';
    // Only the transition to a usable native confirm button requests scrolling.
    // Wait for the original renderer's focus step; never confirm or mutate a draft.
    const ready=Boolean(confirm),becameReady=session.ready===false&&ready;session.ready=ready;
    if(becameReady)this.revealConfirmation(view,footer,confirm);
    else if(!ready)this.stopReveal();
    if(this.observedFooter!==footer){
      this.observer?.disconnect();this.observedFooter=footer;
      const measure=()=>{if(!this.home.hidden&&footer.isConnected&&this.act.hasAttribute('data-allocation-session'))this.doc.documentElement.style.setProperty('--allocation-footer-height',`${this.doc.defaultView.getComputedStyle(footer).position==='sticky'?footer.getBoundingClientRect().height:0}px`);};
      if(this.doc.defaultView.ResizeObserver){this.observer=new this.doc.defaultView.ResizeObserver(measure);this.observer.observe(footer);}
      measure();
    }
  }
  returnTarget(){
    if(this.getDecision()?.kind!=='ALLOCATION'||!this.act.hasAttribute('data-allocation-session'))return null;
    const {top,bottom}=this.visibleBounds();
    const candidates=[this.focusTarget,...this.act.querySelectorAll('.abrow[aria-disabled="false"],#al-btm button:not(:disabled),[data-allocation-guide]>summary')];
    return candidates.find(node=>{if(!node?.isConnected||!this.act.contains(node))return false;const b=node.getBoundingClientRect();return b.height>0&&b.top>=top&&b.bottom<=bottom&&node.contains(this.doc.elementFromPoint(b.x+b.width/2,b.y+b.height/2));})||this.act.querySelector(':scope > .title');
  }
}
