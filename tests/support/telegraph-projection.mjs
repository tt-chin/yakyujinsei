// UX-TELEGRAPH-01 (approved 2026-12-18, plan §5 A): the path and draft buttons gained a hint wrapped in
// <span data-telegraph> inside the button's <small>. Historical comparisons capture button text or #act markup
// from an old build that has no hint, so both sides drop exactly those <small> elements before comparing.
// Nothing else is projected: a button without [data-telegraph] returns its value unchanged.
//
// Browser-side and self-contained (passed by source). value is node.outerHTML, node.innerText or node.textContent
// read by the caller; the matching form of each hint is removed, and a hint that cannot be found in value throws,
// so a capture this projection does not understand fails instead of passing silently.
export function withoutTelegraph(node,value){
  if(value==null||!node||typeof node.querySelectorAll!=='function')return value;
  let out=String(value);
  for(const small of node.querySelectorAll('small:has(> [data-telegraph])')){
    const forms=[small.outerHTML,'\n'+small.innerText,small.textContent],form=forms.find(text=>text&&out.includes(text));
    if(!form)throw Error('TELEGRAPH_PROJECTION_MISMATCH');
    out=out.replace(form,'');
  }
  return out;
}

// For pages whose capture code reads window.__withoutTelegraph (append to the served game.js, old and new alike).
export const TELEGRAPH_HOOK='\nwindow.__withoutTelegraph='+withoutTelegraph.toString()+';\n';
