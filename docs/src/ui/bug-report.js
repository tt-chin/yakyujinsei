import {VERSION} from '../config.js';
import {lockBackground,watchScrollPosition} from './information-dialog.js';

// QA-REPLAY-01 phase 2c (tasks/QA_REPLAY_PLAN.md §12): why the choice record of this career cannot be attached.
const CHOICES_UNAVAILABLE={SAVE:'途中からの記録しかないため、操作記録は添付できません。',INVALID:'操作記録に不備があるため、添付できません。',SIZE:'操作記録が長すぎるため、添付できません。'};
const node=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text)n.textContent=text;return n;};

// Private form memory only. No game mutations, URL reads, save writes or career RNG.
export function initializeBugReportDialog({getContext=()=>({version:VERSION,seed:null}),fetcher=(...args)=>fetch(...args)}={}){
  const trigger=document.getElementById('board-bug-report');if(!trigger)return;
  const dialog=node('dialog','information-dialog bug-report-dialog');dialog.id='bug-report';dialog.setAttribute('aria-labelledby','bug-report-title');
  const header=node('header','information-header'),title=node('h2',null,'不具合報告');title.id='bug-report-title';title.tabIndex=-1;header.append(title);
  const frame=node('div','information-scroll-frame'),viewport=node('div','information-content');viewport.tabIndex=0;viewport.setAttribute('role','region');viewport.setAttribute('aria-labelledby',title.id);
  const form=node('form','information-article bug-report-form');form.id='bug-report-form';form.noValidate=true;
  const field=(labelText,id,kind,placeholder)=>{
    const label=node('label','bug-report-field',labelText),input=node(kind);input.id=id;input.name=id.replace('bug-report-','');
    if(placeholder)input.placeholder=placeholder;label.htmlFor=id;label.append(input);form.append(label);return input;
  };
  const description=field('不具合の内容（必須）','bug-report-description','textarea','どの画面で何が起きましたか？');description.required=true;description.maxLength=4000;description.rows=5;
  const reproduction=field('再現手順（任意）','bug-report-reproduction','textarea','不具合が起きるまでの操作');reproduction.maxLength=4000;reproduction.rows=4;
  const email=field('連絡先メールアドレス（任意）','bug-report-email','input');email.type='email';email.maxLength=254;email.autocomplete='email';email.inputMode='email';
  // Off by default; the preview holds exactly the text that is sent.
  const choices=node('div','bug-report-choices'),choicesOffer=node('div'),attachLabel=node('label','bug-report-attach'),attach=node('input'),choicesNote=node('p','bug-report-choices-note','このキャリアで選んだ内容の記録です。不具合の再現に使います。選手名は含まれません。'),choicesDetails=node('details'),choicesSummary=node('summary'),choicesText=node('pre'),choicesReason=node('p','bug-report-choices-note');
  choices.id='bug-report-choices';attach.type='checkbox';attach.id='bug-report-attach';attach.setAttribute('aria-describedby','bug-report-choices-note');choicesNote.id='bug-report-choices-note';choicesText.id='bug-report-choices-text';choicesText.tabIndex=0;choicesReason.id='bug-report-choices-reason';
  attachLabel.append(attach,node('span',null,'操作記録を添付する（任意）'));choicesDetails.append(choicesSummary,choicesText);choicesOffer.append(attachLabel,choicesNote,choicesDetails);choices.append(choicesOffer,choicesReason);form.append(choices);
  const trap=node('input');trap.type='hidden';trap.name='website';form.append(trap);
  const status=node('p','bug-report-status');status.id='bug-report-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');form.append(status);
  const fresh=node('button',null,'新しい報告を書く');fresh.type='button';fresh.hidden=true;fresh.id='bug-report-new';form.append(fresh);
  const track=node('div','information-scroll-track'),thumb=node('div','information-scroll-thumb');track.hidden=true;track.setAttribute('aria-hidden','true');track.append(thumb);viewport.append(form);frame.append(viewport,track);
  const footer=node('footer','information-footer'),close=node('button',null,'閉じる'),send=node('button',null,'送信する');close.type='button';close.id='bug-report-close';send.type='submit';send.id='bug-report-send';send.setAttribute('form',form.id);footer.append(node('p','bug-report-attachment-note','ゲームのバージョンとシードは、報告に自動で添付されます。'),close,send);dialog.append(header,frame,footer);document.body.append(dialog);
  let unlock,unwatch,opener,context,challenge=null,busy=false,uncertain=false,completed=false,attempt=null;
  const fields=[description,reproduction,email,attach,trap];
  const controls=()=>{const locked=busy||uncertain||completed;for(const f of fields)f.disabled=locked;send.disabled=busy||completed;form.setAttribute('aria-busy',String(busy));};
  const renderChoices=()=>{
    const {choices:record}=context,available=typeof record?.text==='string';
    choices.hidden=!record;choicesOffer.hidden=!available;choicesReason.hidden=available;
    choicesSummary.textContent=available?`送信する記録を確認（${record.steps}手）`:'';choicesText.textContent=available?record.text:'';
    choicesReason.textContent=available?'':CHOICES_UNAVAILABLE[record?.reason]??'';if(!available){attach.checked=false;choicesDetails.open=false;}
  };
  const resetAttachment=()=>{attach.checked=false;choicesDetails.open=false;};
  const snapshot=({reset=false}={})=>{
    const value=getContext(),next={version:typeof value?.version==='string'?value.version:VERSION,seed:typeof value?.seed==='string'?value.seed:'',choices:value?.choices??null};
    // Consent applies to the exact displayed record, not to future steps or a different career.
    if(reset||context?.choices?.text!==next.choices?.text)resetAttachment();
    context=next;renderChoices();
  };
  const getChallenge=async()=>{
    const result=await fetcher('./api/bug-reports/config',{method:'GET',cache:'no-store',credentials:'omit',mode:'same-origin',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(15_000)});
    const value=await result.json();if(!result.ok||typeof value.challenge!=='string')throw Error('CONFIG');challenge=value.challenge;return challenge;
  };
  const dismiss=()=>{if(dialog.open)dialog.close();};
  const restore=()=>{if(!unlock)return;unwatch?.();unwatch=null;const release=unlock;unlock=null;release();if(opener?.isConnected)opener.focus({preventScroll:true});};
  close.addEventListener('click',dismiss);dialog.addEventListener('close',restore);dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dismiss();});
  dialog.addEventListener('keydown',event=>{
    if(event.key!=='Tab')return;
    const all=[...dialog.querySelectorAll('button,input,textarea,a[href],summary,pre[tabindex]')].filter(n=>!n.disabled&&!n.hidden&&n.tabIndex!==-1&&n.getClientRects().length),at=all.indexOf(document.activeElement);
    if(event.shiftKey&&at<=0){event.preventDefault();all.at(-1)?.focus();}else if(!event.shiftKey&&at===all.length-1){event.preventDefault();all[0]?.focus();}
  });
  // The menu item and the error prompt open the same way. A prefill only goes into an empty, editable body.
  const open=({description:text}={})=>{
    if(dialog.open||document.querySelector('dialog[open]'))return false;
    opener=document.getElementById('board-menu-toggle');
    if(!busy&&!uncertain&&!completed){snapshot({reset:typeof text==='string'});if(typeof text==='string'&&!description.value)description.value=text.slice(0,description.maxLength);}
    unlock=lockBackground();try{dialog.showModal();viewport.scrollTop=0;unwatch=watchScrollPosition(dialog,viewport,form,track,thumb,header,footer);title.focus({preventScroll:true});}catch(error){restore();throw error;}
    if(!completed&&!challenge)getChallenge().catch(()=>{if(!busy&&!completed)status.textContent='送信の準備ができませんでした。内容を入力後、もう一度「送信する」を押してください。';});
    return true;
  };
  trigger.addEventListener('click',()=>{open();});
  fresh.addEventListener('click',()=>{form.reset();completed=false;uncertain=false;attempt=null;status.textContent='';fresh.hidden=true;challenge=null;snapshot({reset:true});controls();description.focus();});
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy||completed)return;
    if(!description.value.trim()){description.setCustomValidity('不具合の内容を入力してください。');description.reportValidity();description.focus();return;}description.setCustomValidity('');
    if(!form.reportValidity())return;
    let dispatched=false;busy=true;controls();status.textContent='送信しています…';
    try{
      const attached=attach.checked?context.choices.text:null,signature=JSON.stringify([description.value,reproduction.value,email.value,context.version,context.seed,attached]);
      if(!attempt||attempt.signature!==signature){if(uncertain)throw Error('FROZEN');attempt={key:crypto.randomUUID(),signature};}
      if(!challenge)await getChallenge();
      const data=new FormData();for(const [key,value]of Object.entries({description:description.value,reproduction:reproduction.value,email:email.value,version:context.version,seed:context.seed,website:trap.value,challenge}))data.append(key,value);if(attached!==null)data.append('choices',attached);
      dispatched=true;const result=await fetcher('./api/bug-reports',{method:'POST',headers:{'X-Report-Key':attempt.key},body:data,credentials:'omit',mode:'same-origin',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(30_000)});
      const value=await result.json();
      if(result.ok&&/^BUG-\d{4,}$/.test(value.receipt||'')){
        completed=true;uncertain=false;status.textContent='不具合報告を受け付けました。受付番号：'+value.receipt;fresh.hidden=false;
      }else if(result.status===202){uncertain=true;status.textContent='送信処理中です。少し待ってから、入力を変更せず「送信する」を押してください。';}
      else if(value.code==='CHALLENGE'){challenge=null;uncertain=true;status.textContent=value.error;}
      else{uncertain=value.editable!==true;status.textContent=typeof value.error==='string'?value.error:'送信できませんでした。内容を保持しています。もう一度お試しください。';}
    }catch{uncertain=uncertain||dispatched;status.textContent=uncertain?'送信結果を確認できませんでした。内容を保持しています。入力を変更せず、もう一度「送信する」を押してください。':'接続できませんでした。内容を保持しています。もう一度お試しください。';challenge=null;}
    finally{busy=false;controls();}
  });
  description.addEventListener('input',()=>description.setCustomValidity(''));
  return {dialog,open};
}
