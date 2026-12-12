// UX-MOBILE-01 I-1 #5: the browser back gesture closes the topmost open <dialog> as Escape does.
// Opening a dialog adds one same-URL history entry; closing it another way takes that entry back,
// unless another dialog opens in the same turn (the ☰ menu hands over to its item's dialog).
// Only native <dialog> elements are tracked (<details> also has an open attribute). No S/persistence/RNG.
// While dialog entries exist, scroll restoration is manual: a background lock scrolls the page to 0 before the
// entry is pushed, and the browser would restore that 0 over the dialog's own scroll restore on the way back.
let settle=()=>Promise.resolve();

// Resolves once the history entry of a dialog that has just closed has been taken back,
// so a caller that next rewrites or leaves the URL acts on the base entry. Gives up after 1 s.
export function afterDialogHistory(){return settle();}

export function initializeDialogHistory({windowRef=window,documentRef=document}={}){
  const history=windowRef.history;
  const open=[];
  let entries=0,backs=0,pendingBack=null,waiters=[],restoration=null;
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
    if(entries===0&&open.length>0&&restoration===null){restoration=history.scrollRestoration;history.scrollRestoration='manual';}
    while(entries<open.length){history.pushState({dialogHistory:1},'',windowRef.location.href);entries++;}
    if(entries>open.length&&pendingBack===null)pendingBack=windowRef.setTimeout(goBack,0);
  }
  const observer=new windowRef.MutationObserver(records=>{track(records);reconcile();});
  observer.observe(documentRef.documentElement,{subtree:true,attributes:true,attributeFilter:['open']});
  const restoreScrolling=()=>{if(entries===0&&idle()&&restoration!==null){history.scrollRestoration=restoration;restoration=null;}};
  windowRef.addEventListener('popstate',()=>{
    if(backs>0){backs--;track(observer.takeRecords());reconcile();restoreScrolling();release();return;}
    if(!entries)return;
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
