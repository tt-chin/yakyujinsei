// Keeps the browser UI colour (<meta name="theme-color">) in step with the display theme.
// The colour is the active theme's --bg, so a theme added to themes.css needs no change here.
// It only reads computed style and listens to the existing display-change event.
export function syncThemeColor(documentRef=document,windowRef=window){
  const meta=documentRef.querySelector('meta[name="theme-color"]');
  const color=windowRef.getComputedStyle(documentRef.documentElement).getPropertyValue('--bg').trim();
  if(meta&&color)meta.setAttribute('content',color);
  return color;
}

export function initializeThemeColor({documentRef=document,windowRef=window}={}){
  syncThemeColor(documentRef,windowRef);
  windowRef.addEventListener('yakyujinsei:displaychange',()=>syncThemeColor(documentRef,windowRef));
}
