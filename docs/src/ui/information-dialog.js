import {bindGuideNavigation} from './guide-navigation.js';
import {releaseNotes} from '../data/release-notes.js';
export {lockBackground,watchScrollPosition};

// The body is fixed, rather than overflow-only, so iOS cannot pan the page behind
// the modal. Restore only the inline properties owned here, including priorities.
function lockBackground(){
  const position=[window.scrollX,window.scrollY],saved=[];
  const set=(element,name,value)=>{
    saved.push([element,name,element.style.getPropertyValue(name),element.style.getPropertyPriority(name)]);
    element.style.setProperty(name,value);
  };
  const gap=Math.max(0,window.innerWidth-document.documentElement.clientWidth);
  const padding=parseFloat(getComputedStyle(document.body).paddingRight)||0;
  set(document.documentElement,'scroll-behavior','auto');
  set(document.documentElement,'overflow','hidden');
  for(const [name,value] of Object.entries({position:'fixed',top:-position[1]+'px',left:-position[0]+'px',width:'100%',overflow:'hidden','padding-right':padding+gap+'px'}))set(document.body,name,value);
  return ()=>{
    // Keep scroll-behavior:auto until the saved scroll position has been restored.
    for(const [element,name,value,priority] of saved.slice(1).reverse())value?element.style.setProperty(name,value,priority):element.style.removeProperty(name);
    window.scrollTo(...position);
    const [element,name,value,priority]=saved[0];
    value?element.style.setProperty(name,value,priority):element.style.removeProperty(name);
  };
}

// All transient observers/listeners belong to one opening. No delayed focus work.
function watchScrollPosition(dialog,viewport,article,track,thumb,header,footer){
  let frame=0;
  const visual=window.visualViewport;
  const update=()=>{
    frame=0;
    if(!dialog.open)return;
    for(const [name,value] of Object.entries({height:visual?.height??window.innerHeight,width:visual?.width??window.innerWidth,top:visual?.offsetTop??0,left:visual?.offsetLeft??0}))dialog.style.setProperty('--information-viewport-'+name,value+'px');
    const distance=Math.max(0,viewport.scrollHeight-viewport.clientHeight);
    track.hidden=distance<=1;
    if(track.hidden)return;
    const height=track.clientHeight;
    const size=Math.min(height,Math.max(20,height*viewport.clientHeight/viewport.scrollHeight));
    const progress=Math.max(0,Math.min(1,viewport.scrollTop/distance));
    thumb.style.height=size+'px';thumb.style.transform='translateY('+(height-size)*progress+'px)';
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  const listeners=[];
  for(const [target,type] of [[viewport,'scroll'],[window,'resize'],[visual,'resize'],[visual,'scroll']]){
    target?.addEventListener(type,schedule,{passive:true});
    if(target)listeners.push([target,type]);
  }
  const resize=new ResizeObserver(schedule);
  for(const element of [viewport,article,header,footer])if(element)resize.observe(element);
  const mutation=new MutationObserver(schedule);
  mutation.observe(article,{childList:true,subtree:true,characterData:true,attributes:true});
  update();
  return ()=>{
    if(frame)cancelAnimationFrame(frame);
    for(const [target,type] of listeners)target.removeEventListener(type,schedule);
    resize.disconnect();mutation.disconnect();track.hidden=true;
  };
}

export function initializeInformationDialogs(){
  const entries={
    help:{title:'遊び方',sections:[]},
    updates:{title:'更新履歴',sections:releaseNotes.map(r=>[r.title,r.lines.join('\n')])},
    credits:{title:'クレジット',sections:[
      ['背景写真','「エスコンフィールド北海道」\n撮影：高梨慎太郎'],
      ['出典','Wikimedia Commons','https://commons.wikimedia.org/wiki/File:エスコンフィールド北海道.jpg'],
      ['ライセンス','CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/'],
      ['加工・適用範囲','加工：トリミング・縮小・明るさ調整・WebP形式への変換。\n加工後の写真もCC BY-SA 4.0で提供しています。適用対象は背景写真のみです。ゲーム全体のライセンスは変更しません。']]}
  };
  let activeDialog=null, guideRequest=null;
  const guideURL=new URL('../../guide.html',import.meta.url);
  const loadGuide=()=>guideRequest??=(async()=>{
    const response=await fetch(guideURL);
    if(!response.ok)throw Error('Guide unavailable');
    const content=new DOMParser().parseFromString(await response.text(),'text/html').querySelector('[data-guide-content]');
    if(!content)throw Error('Guide content unavailable');
    content.querySelectorAll('[data-guide-page-only]').forEach(node=>node.remove());
    for(const node of [content,...content.querySelectorAll('[id]')])node.id='dialog-guide-'+node.id;
    for(const link of content.querySelectorAll('a[href^="#"]'))link.setAttribute('href','#dialog-guide-'+link.hash.slice(1));
    return content;
  })().catch(error=>{guideRequest=null;throw error;});
  for(const [key,entry] of Object.entries(entries)){
    const isGuide=key==='help';
    const dialog=document.createElement('dialog');dialog.id='information-'+key;dialog.className='information-dialog';
    if(isGuide)dialog.classList.add('guide-dialog');
    dialog.setAttribute('aria-labelledby',dialog.id+'-title');
    const header=document.createElement('header');header.className='information-header';
    const heading=document.createElement('h2');heading.id=dialog.id+'-title';heading.tabIndex=-1;heading.textContent=entry.title;header.append(heading);
    const frame=document.createElement('div');frame.className='information-scroll-frame';
    const viewport=document.createElement('div');viewport.className='information-content';viewport.tabIndex=0;viewport.setAttribute('role','region');viewport.setAttribute('aria-labelledby',heading.id);
    const article=document.createElement('div');article.className='information-article';
    for(const [title,body,href] of entry.sections){const section=document.createElement('section'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=title;if(href){const a=document.createElement('a');a.href=href;a.textContent=body;a.target='_blank';a.rel='noopener noreferrer';p.append(a);}else p.textContent=body;section.append(h,p);article.append(section);}
    viewport.append(article);
    const track=document.createElement('div');track.className='information-scroll-track';track.hidden=true;track.setAttribute('aria-hidden','true');
    const thumb=document.createElement('div');thumb.className='information-scroll-thumb';track.append(thumb);frame.append(viewport,track);
    const footer=document.createElement('footer');footer.className='information-footer';
    const close=document.createElement('button');close.type='button';close.textContent=isGuide?'ゲームに戻る':'閉じる';
    if(isGuide){header.append(close);dialog.append(header,frame);bindGuideNavigation(article,viewport);}
    else{footer.append(close);dialog.append(header,frame,footer);}
    document.body.append(dialog);
    let loaded=false;
    const populateGuide=async()=>{
      if(loaded)return;
      article.textContent='読み込み中…';
      try{
        const content=await loadGuide();
        article.replaceChildren(document.importNode(content,true));
        loaded=true;
      }catch{
        const message=document.createElement('p'),link=document.createElement('a');
        message.textContent='遊び方を読み込めませんでした。';
        link.href=guideURL.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='遊び方のページを開く';
        article.replaceChildren(message,link);
      }
    };
    let opener=null,unlock=null,unwatch=null;
    const restore=()=>{
      if(!unlock)return;
      const target=opener,release=unlock;opener=null;unlock=null;
      unwatch?.();unwatch=null;release();activeDialog=null;
      target?.focus({preventScroll:true});
    };
    const dismiss=()=>{dialog.close();restore();};
    close.addEventListener('click',dismiss);
    dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
    dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dismiss();});
    dialog.addEventListener('close',()=>{if(!dialog.open)restore();});
    document.querySelectorAll('[data-information="'+key+'"]').forEach(button=>button.addEventListener('click',()=>{
      if(dialog.open||activeDialog)return;
      opener=button.closest('#board-menu')?document.getElementById('board-menu-toggle'):button;
      activeDialog=dialog;unlock=lockBackground();
      try{
        dialog.showModal();viewport.scrollTop=0;
        unwatch=watchScrollPosition(dialog,viewport,article,track,thumb,header,isGuide?null:footer);
        heading.focus({preventScroll:true});
        if(isGuide)void populateGuide();
      }catch(error){if(dialog.open)dialog.close();restore();throw error;}
    }));
  }
}
