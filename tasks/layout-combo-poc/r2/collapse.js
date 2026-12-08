// Layout combo POC round 2 (R0, injected only): PR #176 I-1 #4 collapsed board.
// Scrolling past the expanded board collapses it to one line (name + 総合 + current season + menu);
// back at the top, or a tap on the collapsed line, expands it; scrolling on after a tap collapses it again.
// Phones and tablets only (<1100px: the desktop shell keeps its own fixed layout).
(()=>{
  const board=document.getElementById('board');
  if(!board||board.dataset.pocCollapse)return;
  board.dataset.pocCollapse='1';
  const ovr=document.createElement('span');ovr.className='poc-ovr';ovr.setAttribute('aria-hidden','true');
  board.querySelector('.bd-name-row').appendChild(ovr);
  let fullHeight=board.offsetHeight,tapped=false,lastY=scrollY;
  const syncOverall=()=>{const value=document.getElementById('bd-ovr');ovr.textContent='総合 '+(value?value.textContent.trim():'');};
  function update(){
    syncOverall();
    const y=scrollY,compact=board.classList.contains('poc-compact');
    if(!compact)fullHeight=board.offsetHeight;
    if(innerWidth>=1100||y<=4){board.classList.remove('poc-compact');tapped=false;}
    else if(tapped){if(y>lastY+24){tapped=false;board.classList.add('poc-compact');}}
    else if(y>fullHeight)board.classList.add('poc-compact');
    lastY=y;
  }
  addEventListener('scroll',update,{passive:true});
  addEventListener('resize',update);
  board.addEventListener('click',event=>{
    if(!board.classList.contains('poc-compact')||event.target.closest('#board-menu'))return;
    board.classList.remove('poc-compact');tapped=true;lastY=scrollY;
  });
  update();
})();
