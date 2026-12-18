// UI-LAYOUT-COMBO-01 (2.8.0): on phones the scoreboard collapses while the page is scrolled, which hides the
// board-only controls (the salary-detail cell, the position line). Expand it the way a player does, with the
// toggle, before using them. A no-op when the board is already expanded or the page predates the collapse.
export async function expandBoard(page){
  // Let a pending game scroll (e.g. the rAF scroll to the bottom after a re-render) and the collapse it causes
  // land first; checking right away can see an expanded board that collapses a frame later.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
  const expanded=await page.evaluate(()=>{
    const toggle=document.getElementById('board-collapse');
    if(!toggle||toggle.getAttribute('aria-expanded')!=='false')return false;
    toggle.click();return true;
  });
  if(expanded)await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  return expanded;
}
