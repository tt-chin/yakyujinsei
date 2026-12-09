// Mobile scoreboard collapse (UI-LAYOUT-COMBO-01 batch 1). Display only: reads layout and #bd-ovr text,
// never game state, storage or RNG. The desktop shell (>=1100px wide and >=700px tall) never collapses.
export const BOARD_COLLAPSE_TOP_PX=4;
export const BOARD_COLLAPSE_RESCROLL_PX=24;
export const BOARD_COLLAPSE_ALIGNED_EVENT='yakyujinsei:content-aligned';
export const BOARD_COLLAPSE_RESTORED_EVENT='yakyujinsei:scroll-restored';
export const BOARD_COLLAPSE_DESKTOP_QUERY='(min-width:1100px) and (min-height:700px)';

// state: {collapsed, pinnedOpen, anchorY}. anchorY null = take the next scroll position as the baseline after a
// manual expand.
export function nextBoardCollapseState(state,{y,expandedHeight,active,focusInside}){
  if(!active||y<=BOARD_COLLAPSE_TOP_PX)return {collapsed:false,pinnedOpen:false,anchorY:null};
  if(state.collapsed)return {...state,pinnedOpen:false};
  if(state.pinnedOpen){
    if(state.anchorY===null)return {...state,anchorY:y};
    if(y<state.anchorY)return {...state,anchorY:y};
    if(y>state.anchorY+BOARD_COLLAPSE_RESCROLL_PX&&!focusInside)return {collapsed:true,pinnedOpen:false,anchorY:null};
    return state;
  }
  if(y>expandedHeight&&!focusInside)return {collapsed:true,pinnedOpen:false,anchorY:null};
  return state;
}

// onHeightChange: called right after the collapse class changes (navigation.js syncs --game-header-height, which is
// html scroll-padding-top). Its ResizeObserver reports only after this frame's animation frames, so a game alignment
// scroll in such a frame (the post-choice scrollIntoView) would still use the expanded header height.
export function initBoardCollapse({documentRef=document,board=documentRef.getElementById('board'),onHeightChange=()=>{}}={}){
  const view=documentRef.defaultView,root=documentRef.documentElement,button=documentRef.getElementById('board-collapse'),ovr=documentRef.getElementById('bd-ovr'),ovrCopy=button?.querySelector('.board-collapse-ovr b');
  if(!board||!button||!view)return null;
  const desktop=view.matchMedia?.(BOARD_COLLAPSE_DESKTOP_QUERY);
  let state={collapsed:false,pinnedOpen:false,anchorY:null},expandedHeight=0,settling=false,alignedTarget=null;
  const shown=()=>board.style.display!=='none'&&board.isConnected;
  const active=()=>shown()&&!desktop?.matches;
  // Browsers without scroll anchoring (or with it turned off) would jump the content by the height change.
  const anchors=()=>view.CSS?.supports?.('overflow-anchor','auto')&&view.getComputedStyle(documentRef.scrollingElement||root).overflowAnchor!=='none';
  const syncOvr=()=>{if(ovrCopy&&ovr)ovrCopy.textContent=ovr.textContent;};
  // restoredPage: the page position the game has just restored; the board change keeps that position, not the content.
  const apply=(next,restoredPage=null)=>{
    const changed=next.collapsed!==state.collapsed;state=next;
    if(changed){
      const before=board.getBoundingClientRect().height,y=view.scrollY;
      // The game has just aligned content under the header (decision-presentation.js reveal / scrollIntoView). A
      // collapse caused by that scroll keeps it at the same gap under the smaller header, not where it was.
      const nav=documentRef.getElementById('main-nav'),target=!restoredPage&&state.collapsed&&nav&&alignedTarget?.isConnected&&!board.contains(alignedTarget)?alignedTarget:null;
      const gap=target?target.getBoundingClientRect().top-nav.getBoundingClientRect().bottom:0;
      board.classList.toggle('is-collapsed',state.collapsed);onHeightChange();
      const shift=board.getBoundingClientRect().height-before;
      if(restoredPage)view.scrollTo(restoredPage[0],restoredPage[1]);
      // Keep the content in place: browsers with scroll anchoring shift scrollY themselves; otherwise shift it here.
      else if(y>BOARD_COLLAPSE_TOP_PX&&!anchors())view.scrollBy(0,shift);
      // That shift is not the player's scroll, so it is not read as one. A collapse near the top (asked for with the
      // toggle) would land on "back at the top" and expand again; it stays just below the top instead.
      const landsAtTop=state.collapsed&&y+shift<=BOARD_COLLAPSE_TOP_PX;
      settling=true;
      view.requestAnimationFrame(()=>view.requestAnimationFrame(()=>{
        settling=false;
        if(landsAtTop&&state.collapsed&&view.scrollY<=BOARD_COLLAPSE_TOP_PX)view.scrollTo(0,BOARD_COLLAPSE_TOP_PX+1);
        else if(target&&state.collapsed&&target.isConnected)view.scrollBy(0,target.getBoundingClientRect().top-nav.getBoundingClientRect().bottom-gap);
        update();
      }));
    }
    button.setAttribute('aria-expanded',String(!state.collapsed));
    // Keep a focused toggle: keyboard focus on a sticky header control scrolls Chromium to the top (also true of the ☰
    // toggle before this change), and hiding the focused button there would lose focus.
    button.hidden=!active()||(view.scrollY<=BOARD_COLLAPSE_TOP_PX&&documentRef.activeElement!==button);
  };
  // A modal dialog fixes the body (information-dialog.js lockBackground), which reads as scrollY 0; that is not the
  // player's scroll, and the dialog restores the position when it closes.
  const locked=()=>documentRef.body?.style.position==='fixed';
  const update=()=>{
    if(settling||locked())return;
    if(!state.collapsed&&shown())expandedHeight=board.getBoundingClientRect().height;
    apply(nextBoardCollapseState(state,{y:view.scrollY,expandedHeight,active:active(),focusInside:board.contains(documentRef.activeElement)&&documentRef.activeElement!==button}));
  };
  button.addEventListener('click',()=>{
    syncOvr();
    apply(state.collapsed?{collapsed:false,pinnedOpen:true,anchorY:null}:{collapsed:true,pinnedOpen:false,anchorY:null});
  });
  button.addEventListener('focusout',()=>view.setTimeout(update,0));
  // Valid for the scroll that alignment causes (scroll events run before animation frames), then forgotten.
  view.addEventListener(BOARD_COLLAPSE_ALIGNED_EVENT,event=>{
    const node=event.detail?.node;alignedTarget=node||null;
    view.requestAnimationFrame(()=>view.requestAnimationFrame(()=>{if(alignedTarget===node)alignedTarget=null;}));
  });
  // Back to ホーム, the game restores the page position saved on leaving it (decision-presentation.js). The board comes
  // back as it was then, at once, so the position shows the same content and the return alignment measures this header.
  view.addEventListener(BOARD_COLLAPSE_RESTORED_EVENT,event=>{
    const page=event.detail?.page;if(!Array.isArray(page)||typeof event.detail.collapsed!=='boolean'||locked())return;
    if(!active()||page[1]<=BOARD_COLLAPSE_TOP_PX)return update();
    syncOvr();if(!state.collapsed&&shown())expandedHeight=board.getBoundingClientRect().height;
    // Expanded below its own height means the player had pinned it open; above that it is the ordinary expanded board.
    apply({collapsed:event.detail.collapsed,pinnedOpen:!event.detail.collapsed&&page[1]>expandedHeight,anchorY:null},page);
  });
  view.addEventListener('scroll',update,{passive:true});
  view.addEventListener('resize',update);
  desktop?.addEventListener?.('change',update);
  if(ovr&&view.MutationObserver)new view.MutationObserver(syncOvr).observe(ovr,{childList:true,characterData:true,subtree:true});
  syncOvr();update();
  return {update,get state(){return {...state};}};
}
