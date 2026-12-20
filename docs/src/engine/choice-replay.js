// UX-MOBILE-01 I-2 (tasks/UX_MOBILE_I2_PLAN.md §3-3): replays the steps saved after the year start by clicking the same
// controls the player clicked, so every rule, draw and record runs through the product as it did the first time. It only
// clicks: it never chooses, never reads or writes S beyond the guards below, and never draws. A step waits (one frame at a
// time) until its control is ready; one that does not become ready in stepTimeout milliseconds of shown frames fails the
// replay (a frame counts at most 100 ms, so time spent hidden, when no frame runs, does not count).
// Steps (choice-recorder.js): c<index> option, r:<key> allocation row, u undo, x reset, a allocation confirm,
// j<number>/j- entry jersey dialog result/cancel, n<number> board jersey change.
const fail=(code,detail)=>Object.assign(new Error(code+(detail?': '+detail:'')),{code});

export class ChoiceReplay {
  #deps;#answering=false;#closed=null;
  constructor({getState,choiceViews,doc=globalThis.document,readSequence,nextFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())),now=()=>performance.now(),stepTimeout=3000}){
    this.#deps={getState,choiceViews,doc,readSequence,nextFrame,now,stepTimeout};
  }
  // Resolves with the recorder's sequence once every step has been played and recorded; rejects (after closing a dialog
  // the replay opened) when a step cannot be played or records anything but itself (each step is checked before the
  // next is played). A dialog the replay opened is answered only by the replay (plan §4-4): while it plays, the player's
  // own clicks and keys (trusted events; the replay's clicks are not) and a dialog's cancel (the back gesture of
  // dialog-history.js) are stopped before any page handler, so Escape makes no close request; a dialog closed anyway (a
  // close request the browser does not let the page cancel) keeps its pending answer and is opened again for the replay.
  async play(steps){
    const {readSequence,doc}=this.#deps,before=readSequence()?.steps.length;
    if(!Number.isSafeInteger(before))throw fail('REPLAY_NO_SEQUENCE');
    const hold=event=>{event.preventDefault();event.stopImmediatePropagation();};
    const input=event=>{if(event.isTrusted)hold(event);};
    const close=event=>{if(this.#answering||event.target?.tagName!=='DIALOG')return;event.stopImmediatePropagation();this.#closed=event.target;};
    const listeners=[['cancel',hold],['click',input],['keydown',input],['close',close]];
    let held=true;const release=()=>{if(!held)return;held=false;for(const [type,f] of listeners)doc.removeEventListener(type,f,true);};
    this.#answering=false;this.#closed=null;
    for(const [type,f] of listeners)doc.addEventListener(type,f,true);
    try{
      for(let i=0;i<steps.length;i++){
        await this.#step(steps[i],i);
        // Jersey dialog results are recorded in the dialog's promise callback, after the click.
        await this.#until(()=>readSequence()?.steps.length>before+i?true:null,steps[i],i);
        const recorded=readSequence();
        if(recorded.invalid||recorded.steps.length!==before+i+1||recorded.steps[before+i]!==steps[i])throw fail('REPLAY_RECORD_MISMATCH',`${i}:${steps[i]}:${recorded.steps.slice(before).join(' ')}`);
      }
      const sequence=readSequence(),played=sequence.steps.slice(before);
      if(sequence.invalid||played.length!==steps.length||played.some((step,i)=>step!==steps[i]))throw fail('REPLAY_RECORD_MISMATCH',played.join(' '));
      return sequence;
    }catch(error){
      // Listeners off first, so the dialog's own close handling settles its pending answer.
      release();
      const open=doc.querySelector('dialog[open]');if(open)open.close();
      else if(this.#closed)this.#closed.dispatchEvent(new Event('close'));
      throw error;
    }finally{release();this.#closed=null;}
  }
  async #step(step,index){
    const kind=step.startsWith('r:')?'r':step[0];
    if(kind==='n'){
      // The board number opens the same dialog: click it once, then answer the dialog like a j step.
      const opener=await this.#until(()=>!this.#dialog()&&this.#enabled(this.#deps.doc.getElementById('board-number')),step,index);
      opener.click();
      return this.#answer(step.slice(1),step,index);
    }
    if(kind==='j')return this.#answer(step.slice(1),step,index);
    const target=await this.#until(()=>this.#dialog()?null:this.#control(kind,step),step,index);
    target.click();
  }
  #control(kind,step){
    const {getState,choiceViews,doc}=this.#deps,S=getState(),act=doc.getElementById('act');
    if(kind==='c'){const view=choiceViews.get(S);if(view?.kind!=='CHOICE'||view.year!==S.year||!view.rendered||view.accepted)return null;return this.#enabled(view.buttons[Number(step.slice(1))]);}
    if(kind==='r')return this.#enabled(act?.querySelector(`.abrow[data-ability-key="${step.slice(2)}"][aria-disabled="false"]`));
    const buttons=[...(doc.getElementById('al-btm')?.querySelectorAll('button')||[])];
    if(kind==='u')return this.#enabled(buttons.find(b=>!b.classList.contains('warn')&&!b.classList.contains('main')));
    if(kind==='x')return this.#enabled(buttons.find(b=>b.classList.contains('warn')));
    if(kind==='a')return this.#enabled(buttons.find(b=>b.classList.contains('main')));
    throw fail('REPLAY_STEP',step);
  }
  async #answer(value,step,index){
    const dialog=await this.#until(()=>{
      const d=this.#dialog();if(d)return d.id==='jersey-dialog'?d:null;
      const closed=this.#closed;if(closed?.id!=='jersey-dialog'||closed.open)return null;
      this.#closed=null;closed.showModal();return closed;
    },step,index);
    const select=dialog.querySelector('#jersey-select');
    if(value!=='-'&&![...select.options].some(option=>option.value===value))throw fail('REPLAY_MISMATCH',`${index}:${step}`);
    // The dialog closes inside the click: that close is the replay's own answer.
    this.#answering=true;
    try{if(value==='-')dialog.querySelector('#jersey-cancel').click();else{select.value=value;dialog.querySelector('#jersey-ok').click();}}
    finally{this.#answering=false;}
  }
  #dialog(){return this.#deps.doc.querySelector('dialog[open]');}
  #enabled(element){return element&&element.isConnected&&!element.disabled?element:null;}
  async #until(probe,step,index){
    const {getState,nextFrame,now,stepTimeout}=this.#deps;let last=now(),waited=0;
    for(;;){
      if(getState()?.done)throw fail('REPLAY_CAREER_ENDED',`${index}:${step}`);
      const found=probe();if(found)return found;
      if(waited>stepTimeout)throw fail('REPLAY_TIMEOUT',index===undefined?step:`${index}:${step}`);
      await nextFrame();
      const at=now();waited+=Math.min(at-last,100);last=at;
    }
  }
}
