import {confirmAction} from './confirmation-dialog.js';

const MAX_LINE=300;
const URL_PATTERN=/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"()<>]+/gi;

// The last non-empty path segment (the host when there is no path), keeping a trailing :line:column.
function shortUrl(url){
  const [,base,position='']=url.match(/^(.*?)((?::\d+){1,2})?$/);
  const path=base.replace(/[?#].*$/,'').replace(/^[^:]*:\/\//,'');
  return (path.split('/').filter(Boolean).pop()||'')+position;
}

// First line of an uncaught error for the report body: no stack, URLs cut to the file name.
export function errorFirstLine(value){
  const raw=value&&typeof value==='object'&&typeof value.message==='string'
    ?(value.name?`${value.name}: ${value.message}`:value.message)
    :String(value);
  const line=raw.split(/\r?\n/,1)[0].replace(URL_PATTERN,shortUrl).trim();
  const chars=Array.from(line);
  return chars.length>MAX_LINE?chars.slice(0,MAX_LINE-1).join('')+'…':line;
}

// Browsers report a ResizeObserver loop as an error event without an error object. It is not a page fault:
// ignore it without using up the one prompt.
function isResizeObserverLoop(event){
  return event.type==='error'&&event.error==null&&/^ResizeObserver loop\b/.test(String(event.message??''));
}

function eventFirstLine(event){
  const value=event.type==='unhandledrejection'?event.reason:(event.error??event.message);
  return errorFirstLine(value)||event.type;
}

// Once per page load, after the error card has drawn and taken focus (two frames, then a task),
// ask before opening the bug report with the first line filled in. Never sends anything itself.
export function installErrorCapture({
  target=globalThis,confirm=confirmAction,openReport,
  dialogOpen=()=>!!globalThis.document?.querySelector('dialog[open]'),
  schedule=fn=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(fn,0))),
}={}){
  if(typeof openReport!=='function'||!target?.addEventListener)return;
  let prompted=false,busy=false;
  const fail=error=>console.error('ERROR_CAPTURE_FAILED',{message:String(error?.message||error)});
  const prompt=async line=>{
    // confirmAction returns false without showing anything while another dialog is open: retry on the next error.
    if(dialogOpen())return;
    prompted=true;
    const approved=await confirm({
      title:'不具合報告',
      message:'エラーが発生しました。不具合報告を開きますか？エラーの内容は本文に入力されます。送信前に確認・編集できます。',
      confirmLabel:'報告を開く',
    });
    if(approved)openReport({description:`エラー：${line}\n\n`});
  };
  const handle=event=>{
    if(prompted||busy||isResizeObserverLoop(event))return;
    busy=true;
    try{
      const line=eventFirstLine(event);
      schedule(()=>{Promise.resolve().then(()=>prompt(line)).catch(fail).finally(()=>{busy=false;});});
    }catch(error){busy=false;fail(error);}
  };
  target.addEventListener('error',handle);
  target.addEventListener('unhandledrejection',handle);
}
