// UX-MOBILE-01 I-1 #5: the browser back gesture closes the topmost open <dialog> as Escape does.
// Opening a dialog adds one same-URL history entry; closing it another way takes that entry back,
// unless another dialog opens in the same turn (the ☰ menu hands over to its item's dialog).
// Only native <dialog> elements are tracked (<details> also has an open attribute). No S/persistence/RNG.
// While dialog entries exist, scroll restoration is manual: a background lock scrolls the page to 0 before the
// entry is pushed, and the browser would restore that 0 over the dialog's own scroll restore on the way back.
// WebKit reads the mode after popstate, so 'auto' returns one task later. Nothing else uses scrollRestoration.
let settle=()=>Promise.resolve();

// Resolves once the history entry of a dialog that has just closed has been taken back,
// so a caller that next rewrites or leaves the URL acts on the base entry. Gives up after 1 s.
export function afterDialogHistory(){return settle();}

export function initializeDialogHistory({windowRef=window,documentRef=document}={}){
  const history=windowRef.history;
  const open=[];
  let entries=0,backs=0,pendingBack=null,waiters=[],manual=false;
  history.scrollRestoration='auto';
  const idle=()=>backs===0&&pendingBack===null;
  const release=()=>{if(!idle())return;const list=waiters;waiters=[];list.forEach(resolve=>resolve());};
  const track=records=>{
    for(const record of records){
      const dialog=record.target;if(dialog.tagName!=='DIALOG')continue;
      const at=open.indexOf(dialog);
      if(dialog.open&&at<0)open.push(dialog);else if(!dialog.open&&at>=0)open.splice(at,1);
    }
  };
  const goBack=()=>{
    pendingBack=null;const extra=entries-open.length;
    if(extra>0){entries=open.length;backs++;history.go(-extra);}
    else reconcile();
    release();
  };
  function reconcile(){
    if(backs>0)return;
    if(entries===0&&open.length>0){manual=true;history.scrollRestoration='manual';}
    while(entries<open.length){history.pushState({dialogHistory:1},'',windowRef.location.href);entries++;}
    if(entries>open.length&&pendingBack===null)pendingBack=windowRef.setTimeout(goBack,0);
  }
  const observer=new windowRef.MutationObserver(records=>{track(records);reconcile();});
  observer.observe(documentRef.documentElement,{subtree:true,attributes:true,attributeFilter:['open']});
  const restoreScrolling=()=>{
    if(!manual||entries!==0||!idle())return;
    windowRef.setTimeout(()=>{if(manual&&entries===0&&idle()){manual=false;history.scrollRestoration='auto';}},0);
  };
  windowRef.addEventListener('popstate',()=>{
    if(backs>0){backs--;track(observer.takeRecords());reconcile();restoreScrolling();release();return;}
    // Arriving on an entry left manual by a reload or a forward step: back to automatic one task later.
    if(!entries){if(history.scrollRestoration==='manual'){manual=true;restoreScrolling();}return;}
    entries--;
    const top=open.at(-1);
    if(top&&top.dispatchEvent(new windowRef.Event('cancel',{cancelable:true}))&&top.open)top.close();
    track(observer.takeRecords());
    reconcile();
    restoreScrolling();
    release();
  });
  settle=()=>{
    track(observer.takeRecords());reconcile();
    if(idle())return Promise.resolve();
    return new Promise(resolve=>{
      let done=false;const finish=()=>{if(!done){done=true;resolve();}};
      waiters.push(finish);windowRef.setTimeout(finish,1000);
    });
  };
}
