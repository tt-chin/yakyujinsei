// Mobile scoreboard manual collapse (2.16.0; formerly auto-scroll in 2.8.0). Display only: reads layout and #bd-ovr
// text, never game state, storage or RNG. The desktop shell (>=1100px wide and >=700px tall) stays expanded.
export const BOARD_COLLAPSE_DESKTOP_QUERY='(min-width:1100px) and (min-height:700px)';

export function nextBoardCollapseState(state,{active}){
  if(!active)return {collapsed:false};
  return {collapsed:Boolean(state?.collapsed)};
}

// onHeightChange: called right after the collapse class changes (navigation.js syncs --game-header-height, which is
// html scroll-padding-top) so layout consumers do not wait for the next ResizeObserver turn.
export function initBoardCollapse({documentRef=document,board=documentRef.getElementById('board'),onHeightChange=()=>{}}={}){
  const view=documentRef.defaultView,root=documentRef.documentElement,button=documentRef.getElementById('board-collapse'),ovr=documentRef.getElementById('bd-ovr'),ovrCopy=button?.querySelector('.board-collapse-ovr b');
  if(!board||!button||!view)return null;
  const desktop=view.matchMedia?.(BOARD_COLLAPSE_DESKTOP_QUERY);
  let state={collapsed:false};
  const shown=()=>board.style.display!=='none'&&board.isConnected;
  const active=()=>shown()&&!desktop?.matches;
  // Browsers without scroll anchoring (or with it turned off) would jump the content by the height change when scrolled.
  const anchors=()=>view.CSS?.supports?.('overflow-anchor','auto')&&view.getComputedStyle(documentRef.scrollingElement||root).overflowAnchor!=='none';
  const syncOvr=()=>{if(ovrCopy&&ovr)ovrCopy.textContent=ovr.textContent;};
  const apply=next=>{
    const changed=next.collapsed!==state.collapsed;state=next;
    if(changed){
      const before=board.getBoundingClientRect().height,y=view.scrollY;
      board.classList.toggle('is-collapsed',state.collapsed);onHeightChange();
      const shift=board.getBoundingClientRect().height-before;
      if(y>0&&!anchors())view.scrollBy(0,shift);
    }
    button.setAttribute('aria-expanded',String(!state.collapsed));
    button.hidden=!active();
  };
  const update=()=>{syncOvr();apply(nextBoardCollapseState(state,{active:active()}));};
  button.addEventListener('click',()=>{
    if(!active())return;
    syncOvr();
    apply({collapsed:!state.collapsed});
  });
  view.addEventListener('resize',update);
  desktop?.addEventListener?.('change',update);
  if(ovr&&view.MutationObserver)new view.MutationObserver(syncOvr).observe(ovr,{childList:true,characterData:true,subtree:true});
  update();
  return {update,get state(){return {...state};}};
}
