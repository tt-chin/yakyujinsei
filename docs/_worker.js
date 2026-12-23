// Pages Functions advanced mode: ships through the existing docs/ publication sync.
// No game imports, public report lookup, request-body logging or client secrets.
export const MAX_REQUEST_BYTES=64*1024;
// QA-REPLAY-01 phase 2c: the optional choice record. Same step grammar and size as docs/src/engine/choice-recorder.js
// (tests/bug-report-api.test.mjs compares them); requires ops/bug-reports/002-choice-sequence.sql.
export const CHOICE_STEP=/^(c\d+|r:[a-z]+|u|x|a|j(\d+|-)|n\d+)$/,MAX_CHOICES=16*1024;
const encoder=new TextEncoder(),LEASE_MS=120_000;
const receipt=id=>'BUG-'+String(id).padStart(4,'0');
const response=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
class ReportError extends Error {constructor(code,message,status=400,editable=true){super(message);Object.assign(this,{code,status,editable});}}
const invalid=(message='入力内容を確認してください。')=>{throw new ReportError('INVALID',message);};
const unavailable=()=>new ReportError('UNAVAILABLE','現在は報告を受け付けられません。時間をおいて再度お試しください。',503);
const first=(db,sql,...values)=>db.prepare(sql).bind(...values).first();
const run=(db,sql,...values)=>db.prepare(sql).bind(...values).run();
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
const base64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const unbase64=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
async function mac(secret,text){const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(text)));}
function configured(env,origin){
  let origins;try{origins=JSON.parse(env.BUG_REPORT_ORIGINS||'[]');}catch{return false;}
  return env.BUG_REPORT_ENABLED==='true'&&['preview','production'].includes(env.BUG_REPORT_ENV)&&
    !(env.BUG_REPORT_ENV==='production'&&env.BUG_REPORT_EMAIL_MODE==='mock')&&
    Array.isArray(origins)&&origins.includes(origin)&&typeof env.BUG_REPORT_HASH_SECRET==='string'&&env.BUG_REPORT_HASH_SECRET.length>=32&&
    env.BUG_REPORT_DB;
}
async function challenge(env,origin){const value=base64(encoder.encode(JSON.stringify({issued:Date.now(),nonce:crypto.randomUUID(),origin})));return value+'.'+base64(await mac(env.BUG_REPORT_HASH_SECRET,'form:'+value));}
async function verifyChallenge(value,env,origin){
  try{
    const [data,signature,...extra]=value.split('.');if(extra.length||data.length>512)return false;
    const key=await crypto.subtle.importKey('raw',encoder.encode(env.BUG_REPORT_HASH_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
    if(!await crypto.subtle.verify('HMAC',key,unbase64(signature),encoder.encode('form:'+data)))return false;
    const p=JSON.parse(new TextDecoder().decode(unbase64(data))),age=Date.now()-p.issued;
    return p.origin===origin&&Number.isSafeInteger(p.issued)&&age>=0&&age<2*60*60_000&&typeof p.nonce==='string';
  }catch{return false;}
}
async function boundedBody(request,max){
  const declared=request.headers.get('Content-Length');
  if(declared&&(!/^\d+$/.test(declared)||Number(declared)>max))throw new ReportError('TOO_LARGE','送信データが大きすぎます。入力内容を短くしてください。',413);
  if(!request.body)invalid();
  const reader=request.body.getReader(),chunks=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new ReportError('TOO_LARGE','送信データが大きすぎます。入力内容を短くしてください。',413);}chunks.push(value);}}finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}return bytes;
}
export function validEmail(email){
  if(!email)return true;if(email.length>254||/[^\x21-\x7e]/.test(email))return false;
  const parts=email.split('@');if(parts.length!==2||parts[0].length>64||!parts[0]||/^\.|\.$|\.\./.test(parts[0]))return false;
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(parts[0])&&parts[1].includes('.')&&parts[1].split('.').every(p=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(p));
}
// The rebuilt text must equal the input, so another key (such as the player name), order or spelling is rejected.
function parseChoices(value,seed){
  let v;try{v=JSON.parse(value);}catch{invalid();}
  const steps=v?.steps,start=v?.start;
  if(v?.format!=='yakyujinsei-choice-sequence'||v.schemaVersion!==2||typeof v.gameVersion!=='string'||!/^\d+\.\d+\.\d+$/.test(v.gameVersion)||!seed||start?.seed!==seed||!['P','C','IF','OF'].includes(start.pos)||typeof steps!=='string'||!steps.split(' ').every(step=>CHOICE_STEP.test(step)))invalid();
  const text=JSON.stringify({format:v.format,schemaVersion:2,gameVersion:v.gameVersion,start:{seed,pos:start.pos},from:{kind:'START'},steps});
  if(text!==value)invalid();return text;
}
async function parseReport(request,env,origin){
  if(!/^multipart\/form-data\s*;/i.test(request.headers.get('Content-Type')||''))invalid();
  const bytes=await boundedBody(request,MAX_REQUEST_BYTES);let form;try{form=await new Response(bytes,{headers:{'Content-Type':request.headers.get('Content-Type')}}).formData();}catch{invalid();}
  const names=new Set(['description','reproduction','email','version','seed','website','challenge','choices']);
  for(const [key,value]of form){if(!names.has(key)||form.getAll(key).length!==1||typeof value!=='string')invalid();}
  const text=(key,max)=>{const value=(form.get(key)||'').replace(/\r\n?/g,'\n');if(value.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value))invalid('文字数や入力内容を確認してください。');return value;};
  const description=text('description',4000).trim(),reproduction=text('reproduction',4000).trim(),email=text('email',254).trim(),version=text('version',32),seed=text('seed',2048);
  if(!description)invalid('不具合の内容を入力してください。');if(!validEmail(email))invalid('メールアドレスの形式を確認してください。');
  if(!/^\d+\.\d+\.\d+$/.test(version)||/[\r\n]/.test(seed)||text('website',200)!=='')invalid();
  if(!await verifyChallenge(text('challenge',1024),env,origin))throw new ReportError('CHALLENGE','送信の有効期限が切れました。もう一度「送信する」を押してください。',400,false);
  const choices=form.has('choices')?parseChoices(text('choices',MAX_CHOICES),seed):null;
  const payloadHash=await sha(encoder.encode(JSON.stringify([description,reproduction,email,version,seed,choices===null?[]:[choices]])));
  return {description,reproduction,email:email||null,version,seed:seed||null,choices,payloadHash};
}
async function reserve(db,requestKey,p,ipHash){
  let row=await first(db,'SELECT * FROM bug_reports WHERE request_key=?',requestKey);if(row)return row;
  const now=Date.now(),token=crypto.randomUUID(),short='short:'+Math.floor(now/600_000)+':'+ipHash,day='day:'+Math.floor(now/86_400_000)+':'+ipHash;
  await db.batch([
    db.prepare(`INSERT INTO bug_reports(request_key,payload_hash,creation_token,created_at,updated_at,description,reproduction,contact_email,game_version,seed,choice_sequence)
      SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE COALESCE((SELECT count FROM bug_report_limits WHERE key=?),0)<5 AND COALESCE((SELECT count FROM bug_report_limits WHERE key=?),0)<20
      ON CONFLICT(request_key) DO NOTHING`).bind(requestKey,p.payloadHash,token,now,now,p.description,p.reproduction,p.email,p.version,p.seed,p.choices,short,day),
    ...[short,day].map(key=>db.prepare(`INSERT INTO bug_report_limits(key,count,expires_at) SELECT ?,1,? WHERE EXISTS(SELECT 1 FROM bug_reports WHERE request_key=? AND creation_token=?) ON CONFLICT(key) DO UPDATE SET count=count+1`).bind(key,now+2*86_400_000,requestKey,token))
  ]);
  row=await first(db,'SELECT * FROM bug_reports WHERE request_key=?',requestKey);if(!row)throw new ReportError('RATE_LIMIT','報告が続いています。しばらく待ってから再度お試しください。',429);return row;
}
export function notificationMessage(row,env){
  if(!validEmail(env.BUG_REPORT_EMAIL_FROM)||!env.BUG_REPORT_EMAIL_FROM||!validEmail(env.BUG_REPORT_EMAIL_TO)||!env.BUG_REPORT_EMAIL_TO)throw Error('MAIL_CONFIG');
  const choices=row.choice_sequence?JSON.parse(row.choice_sequence):null;
  const id=receipt(row.id),message={from:env.BUG_REPORT_EMAIL_FROM,to:env.BUG_REPORT_EMAIL_TO,
    subject:`【野球人生・不具合報告】${id}${env.BUG_REPORT_ENV==='preview'?' [Preview]':''}`,
    text:[`受付番号：${id}`,`受付日時：${new Date(row.created_at).toISOString()}`,`不具合の内容：\n${row.description}`,`再現手順：\n${row.reproduction||'記入なし'}`,`ゲームバージョン：${row.game_version}`,`シード：${row.seed||'なし'}`,`操作記録：${choices?`あり（${choices.steps.split(' ').length}手・記録開始時 ${choices.gameVersion}）`:'なし'}`].join('\n\n'),headers:{'X-Case-ID':id}};
  if(row.contact_email){if(!validEmail(row.contact_email))throw Error('MAIL_ADDRESS');message.reply_to=row.contact_email;}return message;
}
export async function notifyReport(db,env,id,fetcher=fetch){
  const token=crypto.randomUUID(),row=await first(db,"UPDATE bug_reports SET notification_state='sending',notification_attempt=?,notification_started=?,notification_error=NULL WHERE id=? AND status='ready' AND notification_state='pending' RETURNING *",token,Date.now(),id);
  if(!row)return;
  const finish=(state,code=null,provider=null)=>run(db,'UPDATE bug_reports SET notification_state=?,notification_error=?,notification_provider_id=? WHERE id=? AND notification_attempt=? AND notification_state=\'sending\'',state,code,provider,id,token);
  if(env.BUG_REPORT_EMAIL_MODE==='mock'&&env.BUG_REPORT_ENV==='preview'){await finish('simulated','PREVIEW_MOCK');return;}
  let message;
  try{message=notificationMessage(row,env);if(!/^[a-f0-9]{32}$/i.test(env.BUG_REPORT_EMAIL_ACCOUNT_ID||'')||!env.BUG_REPORT_EMAIL_TOKEN)throw Error('MAIL_CONFIG');}catch{await finish('failed','MAIL_CONFIG');return;}
  const signal=AbortSignal.timeout(20_000);
  let options;
  try{
    const headers=new Headers({Authorization:'Bearer '+env.BUG_REPORT_EMAIL_TOKEN,'Content-Type':'application/json'});
    options={method:'POST',headers,body:JSON.stringify(message),signal,redirect:'manual'};
  }catch{await finish('failed','MAIL_REQUEST_BUILD_FAILED');return;}
  let result;
  try{result=await fetcher(`https://api.cloudflare.com/client/v4/accounts/${env.BUG_REPORT_EMAIL_ACCOUNT_ID}/email/sending/send`,options);}catch(error){
    await finish('unknown',signal.aborted||error?.name==='TimeoutError'?'MAIL_TIMEOUT':'MAIL_REQUEST_FAILED');return;
  }
  if([301,302,303,307,308].includes(result.status)){
    await finish('unknown','MAIL_REDIRECT_'+result.status);return;
  }
  let data;
  try{data=await result.json();}catch{
    await finish('unknown',(signal.aborted?'MAIL_RESPONSE_TIMEOUT_':'MAIL_RESPONSE_INVALID_')+result.status);return;
  }
  const codes=Array.isArray(data?.errors)?data.errors.map(error=>error?.code).filter(code=>Number.isSafeInteger(code)&&code>0).slice(0,3):[];
  const diagnostic=(stage)=>[stage,result.status,...codes].join('_');
  if(result.ok&&data?.success===true&&typeof data.result?.message_id==='string'){
    const matches=value=>typeof value==='string'&&value.toLowerCase()===env.BUG_REPORT_EMAIL_TO.toLowerCase();
    const accepted=[...(data.result.delivered||[]),...(data.result.queued||[])].some(matches),rejected=[...(data.result.permanent_bounces||[]),...(data.result.suppressed_recipients||[])].some(matches);
    await finish(accepted?'sent':rejected?'failed':'unknown',accepted?null:diagnostic(rejected?'RECIPIENT_REJECTED':'MAIL_OUTCOME_MISSING'),data.result.message_id.slice(0,512));return;
  }
  const rejected=result.status>=400&&result.status<500&&data?.success===false;
  await finish(rejected?'failed':'unknown',diagnostic(rejected?'MAIL_REJECTED':result.ok?'MAIL_ACK_MISSING':'MAIL_HTTP_ERROR'));
}
async function accepted(db,env,row){
  // Never re-send sending/unknown/sent mail after a lost response or D1 ACK.
  try{await notifyReport(db,env,row.id);}catch{}
  return response({receipt:receipt(row.id)});
}
async function submit(request,env,origin){
  const key=request.headers.get('X-Report-Key');if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(key||''))invalid();
  const p=await parseReport(request,env,origin),db=env.BUG_REPORT_DB.withSession?.('first-primary')||env.BUG_REPORT_DB,ip=request.headers.get('CF-Connecting-IP');if(!ip)throw unavailable();
  const ipHash=base64(await mac(env.BUG_REPORT_HASH_SECRET,'rate:'+ip)),requestKey=await sha(encoder.encode(key));
  let row=await reserve(db,requestKey,p,ipHash);
  if(row.payload_hash!==p.payloadHash)throw new ReportError('CONFLICT','前回の送信結果を確認するため、入力を変更せずに再送してください。',409,false);
  if(row.status==='ready')return accepted(db,env,row);
  const saved=await first(db,"UPDATE bug_reports SET status='ready',updated_at=? WHERE id=? AND status!='ready' RETURNING *",Date.now(),row.id)
    || await first(db,"SELECT * FROM bug_reports WHERE id=? AND status='ready'",row.id);
  if(!saved)throw unavailable();
  return accepted(db,env,saved);
}
async function authorized(request,env){
  const wanted=env.BUG_REPORT_ADMIN_TOKEN,got=request.headers.get('Authorization')?.match(/^Bearer ([\w-]{32,128})$/)?.[1];if(!wanted||wanted.length<32||!got)return false;
  const a=await crypto.subtle.digest('SHA-256',encoder.encode(wanted)),b=await crypto.subtle.digest('SHA-256',encoder.encode(got));let diff=0;const x=new Uint8Array(a),y=new Uint8Array(b);for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
async function admin(request,env){
  if(!await authorized(request,env))return response({error:'Not found'},404);
  let input;try{input=JSON.parse(new TextDecoder().decode(await boundedBody(request,4096)));}catch{return response({error:'Invalid request'},400);}
  const db=env.BUG_REPORT_DB.withSession?.('first-primary')||env.BUG_REPORT_DB,now=Date.now();
  if(input.action==='cleanup'){
    await run(db,'DELETE FROM bug_report_limits WHERE expires_at<?',now);
    await run(db,"UPDATE bug_reports SET notification_state='unknown',notification_error='DELIVERY_UNCONFIRMED' WHERE notification_state='sending' AND notification_started<?",now-LEASE_MS);
    return response({ok:true});
  }
  const id=/^BUG-\d{4,}$/.test(input.receipt||'')?Number(input.receipt.slice(4)):null;if(!Number.isSafeInteger(id)||id<1)return response({error:'Invalid receipt'},400);
  if(input.action==='retry-notification'){
    await run(db,"UPDATE bug_reports SET notification_state='pending',notification_error=NULL WHERE id=? AND status='ready' AND notification_state='failed'",id);
    await notifyReport(db,env,id);const row=await first(db,'SELECT notification_state FROM bug_reports WHERE id=?',id);return response({receipt:receipt(id),notification:row?.notification_state||'not_found'});
  }
  if(input.action==='resolve-notification'&&['sent','not_sent'].includes(input.outcome)){
    if(input.outcome==='sent'&&(typeof input.providerId!=='string'||!input.providerId||input.providerId.length>512))return response({error:'Provider message ID required'},400);
    await run(db,"UPDATE bug_reports SET notification_state=?,notification_error=?,notification_provider_id=? WHERE id=? AND (notification_state='unknown' OR notification_state='sending' AND notification_started<?)",input.outcome==='sent'?'sent':'failed','OPERATOR_CONFIRMED',input.outcome==='sent'?input.providerId:null,id,now-LEASE_MS);
    return response({receipt:receipt(id)});
  }
  return response({error:'Invalid action'},400);
}
export default {async fetch(request,env){
  const url=new URL(request.url);if(!url.pathname.startsWith('/api/bug-reports'))return env.ASSETS.fetch(request);
  try{
    if(!configured(env,url.origin)){
      if(url.pathname==='/api/bug-reports/config'&&request.method==='GET')return response({available:false});
      throw unavailable();
    }
    if(url.pathname==='/api/bug-reports/admin'&&request.method==='POST')return await admin(request,env);
    if(request.headers.get('Sec-Fetch-Site')==='cross-site')return response({error:'Forbidden'},403);
    if(url.pathname==='/api/bug-reports/config'&&request.method==='GET')return response({challenge:await challenge(env,url.origin)});
    if(url.pathname==='/api/bug-reports'&&request.method==='POST'){
      if(request.headers.get('Origin')!==url.origin)return response({error:'Forbidden'},403);
      return await submit(request,env,url.origin);
    }
    return response({error:'Not found'},404);
  }catch(error){
    if(error instanceof ReportError)return response({error:error.message,code:error.code,editable:error.editable},error.status);
    // An unknown storage ACK must retain the same key/content on the client.
    return response({error:'送信結果を確認できませんでした。入力を変更せずに再送してください。',code:'UNCONFIRMED',editable:false},503);
  }
}};
