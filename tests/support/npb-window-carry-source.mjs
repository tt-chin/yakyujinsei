// D1 (PR #162, 2.3.6): the NPB1 offer-window carry to a KBO／CPBL signing. Behaviour is tested natively in
// npb-window-carry.test. Source freezes on career-movement.js revert only these exact texts, each exactly once,
// so every other line still compares strictly against their historical baselines.
export const NPB_WINDOW_CARRY_TEXTS=[
  "  // D1 (PR #162): before 2.3.4 the NPB1 season-end faElig also held the offer window (league change / 5th top season),\n"+
  "  // and a KBO／CPBL signing from that season end read it. NPB keeps its own FA rule, so the window is carried only to\n"+
  "  // such a signing. Bound to state and year; a reload replays movement() from the year-start save. No draw.\n"+
  "  let npbWindowCarry=null;\n"+
  "  function carryNpbOfferWindow(org){const S=getState();if((org==='KBO'||org==='CPBL')&&npbWindowCarry?.state===S&&npbWindowCarry.year===S.year&&npbWindowCarry.value)S.faElig=true;}\n",
  "    npbWindowCarry={state:S,year:S.year,value:npbOfferWindow};\n",
  "carryNpbOfferWindow('CPBL');",
  "carryNpbOfferWindow(org);",
  "carryNpbOfferWindow(offer.org);",
];
export function revertNpbWindowCarry(source,texts=NPB_WINDOW_CARRY_TEXTS){
  for(const text of texts){
    if(source.split(text).length!==2)throw Error('NPB_WINDOW_CARRY_TEXT '+JSON.stringify(text.slice(0,60)));
    source=source.replace(text,()=>'');
  }
  return source;
}
