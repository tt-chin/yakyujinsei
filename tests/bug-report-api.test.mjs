import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker,{MAX_REQUEST_BYTES,MAX_CHOICES,CHOICE_STEP as WORKER_STEP,validEmail,} from '../docs/_worker.js';
import {CHOICE_STEP,REPORT_CHOICES_LIMIT,reportChoiceSequence} from '../docs/src/engine/choice-recorder.js';
import {reportEnv} from './support/bug-report-env.mjs';

const origin='https://report.test';let passed=0;
const test=async(name,fn)=>{await fn();passed++;console.log('PASS '+name);};
const key=()=>crypto.randomUUID();
async function challenge(env){const r=await worker.fetch(new Request(origin+'/api/bug-reports/config'),env);assert.equal(r.status,200);return (await r.json()).challenge;}
async function request(env,{id=key(),image=null,email='',seed='実際のシード',extra={},token,description='画面の表示がおかしい',originHeader=origin,ip='192.0.2.10'}={}){
  const f=new FormData();for(const [k,v]of Object.entries({description,reproduction:'1. メニューを開く',email,version:'2.4.0',seed,website:'',challenge:token||await challenge(env),...extra}))f.append(k,v);
  if(image)for(const file of Array.isArray(image)?image:[image])f.append('image',file);
  return worker.fetch(new Request(origin+'/api/bug-reports',{method:'POST',headers:{Origin:originHeader,'CF-Connecting-IP':ip,'X-Report-Key':id},body:f}),env);
}
const sql=env=>env.BUG_REPORT_DB;
const originals={fetch:globalThis.fetch};let deliveries=[];
globalThis.fetch=async(url,options)=>{
  assert.match(String(url),/^https:\/\/api\.cloudflare\.com\/client\/v4\/accounts\/[a-f0-9]{32}\/email\/sending\/send$/);
  const body=JSON.parse(options.body);deliveries.push(body);return Response.json({success:true,result:{message_id:'mock-message-'+deliveries.length,delivered:[body.to],queued:[]}});
};
try{

  await test('email validation including header injection',()=>{for(const s of ['','user+tag@example.com',"o'hara@example.co.jp"])assert.ok(validEmail(s));for(const s of ['a@','@x.com','a..b@x.com','a\r\nb@example.com','x@example.com\nBcc:other@example.com','a@-example.com'])assert.equal(validEmail(s),false);});
  await test('optional email/seed and private receipt',async()=>{
    for(const contact of ['', 'player@example.invalid'])for(const seed of ['', '実際のシード']){
      const env=reportEnv(),before=deliveries.length,r=await request(env,{email:contact,seed});assert.equal(r.status,200);const result=await r.json();assert.deepEqual(Object.keys(result),['receipt']);assert.equal(result.receipt,'BUG-0001');
      const row=sql(env).rows('SELECT * FROM bug_reports')[0],mail=deliveries.at(-1);assert.equal(row.status,'ready');assert.equal(row.contact_email,contact||null);assert.equal(row.seed,seed||null);assert.equal(row.game_version,'2.4.0');assert.equal(row.notification_state,'sent');assert.equal(deliveries.length,before+1);
      assert.equal(mail.from,env.BUG_REPORT_EMAIL_FROM);assert.equal(mail.to,env.BUG_REPORT_EMAIL_TO);assert.equal(mail.reply_to,contact||undefined);assert.equal('attachments' in mail,false);assert.equal('html' in mail,false);assert.match(mail.text,/ゲームバージョン：2\.4\.0/);assert.match(mail.text,/シード：/);assert.equal(mail.text.includes('/api/'),false);assert.equal(mail.text.includes('画面名：'),false);
      sql(env).close();
    }
  });
  await test('parallel double submit and lost-response replay create one row/mail',async()=>{
    const env=reportEnv(),id=key(),token=await challenge(env),before=deliveries.length;
    const responses=await Promise.all([request(env,{id,token}),request(env,{id,token})]);assert.ok(responses.every(r=>[200,202].includes(r.status)));
    const repeat=await request(env,{id});assert.equal((await repeat.json()).receipt,'BUG-0001');assert.equal(sql(env).rows('SELECT * FROM bug_reports').length,1);assert.equal(deliveries.length,before+1);
    const altered=await request(env,{id,description:'別の内容'});assert.equal(altered.status,409);assert.equal(sql(env).rows('SELECT * FROM bug_reports').length,1);sql(env).close();
  });



  await test('stream/body cap, Origin, challenge, honeypot and rate enforcement',async()=>{
    const env=reportEnv();assert.equal((await request(env,{originHeader:'https://evil.invalid'})).status,403);assert.equal((await request(env,{token:'forged'})).status,400);assert.equal((await request(env,{extra:{website:'spam'}})).status,400);
    const tooLarge=await worker.fetch(new Request(origin+'/api/bug-reports',{method:'POST',headers:{Origin:origin,'X-Report-Key':key(),'Content-Type':'multipart/form-data; boundary=x','CF-Connecting-IP':'192.0.2.10','Content-Length':String(MAX_REQUEST_BYTES+1)},body:'x'}),env);assert.equal(tooLarge.status,413);
    for(let i=0;i<5;i++)assert.equal((await request(env)).status,200);assert.equal((await request(env)).status,429);assert.equal(sql(env).rows('SELECT * FROM bug_reports').length,5);sql(env).close();
  });




  // QA-REPLAY-01 phase 2c (tasks/QA_REPLAY_PLAN.md §12).
  const snapshot=(over={})=>({format:'yakyujinsei-choice-sequence',schemaVersion:2,gameVersion:'2.19.0',start:{seed:'実際のシード',pos:'P',name:'秘密太郎'},from:{kind:'START'},steps:['c0','r:pow','u','x','a','j-','j18','n0'],...over});
  const record=over=>reportChoiceSequence(snapshot(over)).text;
  await test('choice record: optional, stored exactly, counted but not quoted in the mail',async()=>{
    assert.equal(String(WORKER_STEP),String(CHOICE_STEP));assert.equal(MAX_CHOICES,REPORT_CHOICES_LIMIT);
    const env=reportEnv(),choices=record();assert.equal((await request(env,{extra:{choices}})).status,200);
    let mail=deliveries.at(-1);assert.equal(sql(env).rows('SELECT choice_sequence FROM bug_reports')[0].choice_sequence,choices);
    assert.ok(mail.text.includes('操作記録：あり（8手・記録開始時 2.19.0）'));assert.ok(!mail.text.includes('r:pow'));
    assert.equal((await request(env)).status,200);mail=deliveries.at(-1);const plain=sql(env).rows('SELECT * FROM bug_reports ORDER BY id DESC')[0];
    assert.equal(plain.choice_sequence,null);assert.ok(mail.text.includes('操作記録：なし'));
    assert.equal(plain.payload_hash,createHash('sha256').update(JSON.stringify(['画面の表示がおかしい','1. メニューを開く','','2.4.0','実際のシード',[]])).digest('hex'),'a report without the record keeps its former hash');
    sql(env).close();
  });
  await test('choice record: anything but the exact client form is refused and nothing is stored',async()=>{
    const env=reportEnv(),good=JSON.parse(record()),text=v=>JSON.stringify(v);
    const bad={
      empty:'',notJson:'c0 a',nullJson:'null',array:'[]',name:text({...good,start:{...good.start,name:'秘密太郎'}}),extra:text({...good,extra:1}),
      format:text({...good,format:'x'}),schema:text({...good,schemaVersion:3}),version:text({...good,gameVersion:'2.19'}),seed:text({...good,start:{...good.start,seed:'別のシード'}}),
      pos:text({...good,start:{...good.start,pos:'X'}}),fromSave:text({...good,from:{kind:'SAVE',year:2030}}),noSteps:text({...good,steps:''}),step:text({...good,steps:'c0 bogus'}),
      spacing:text({...good,steps:'c0  a'}),array_steps:text({...good,steps:['c0']}),order:text({steps:good.steps,...good}),pretty:JSON.stringify(good,null,1),
    };
    for(const [label,choices]of Object.entries(bad)){const r=await request(env,{extra:{choices}});assert.equal(r.status,400,label);assert.equal((await r.json()).code,'INVALID',label);}
    assert.equal((await request(env,{seed:'',extra:{choices:record()}})).status,400,'a record needs the report seed');
    const twice=new FormData();for(const [k,v]of Object.entries({description:'x',reproduction:'',email:'',version:'2.4.0',seed:'実際のシード',website:'',challenge:await challenge(env)}))twice.append(k,v);twice.append('choices',record());twice.append('choices',record());
    assert.equal((await worker.fetch(new Request(origin+'/api/bug-reports',{method:'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.10','X-Report-Key':key()},body:twice}),env)).status,400,'one record only');
    assert.equal(sql(env).rows('SELECT * FROM bug_reports').length,0);sql(env).close();
  });
  await test('choice record: size limit, full form under the request cap and retry identity',async()=>{
    const env=reportEnv(),room=MAX_CHOICES-record({steps:['a']}).length,full=record({steps:['c'+'1'.repeat(room)]});assert.equal(full.length,MAX_CHOICES);
    assert.equal((await request(env,{description:'あ'.repeat(4000),extra:{choices:full,reproduction:'い'.repeat(4000)}})).status,200,'every field full still fits');
    assert.equal((await request(env,{extra:{choices:full.replace('"c1','"c11')}})).status,400);
    const id=key(),choices=record();assert.equal((await (await request(env,{id,extra:{choices}})).json()).receipt,'BUG-0002');
    assert.equal((await (await request(env,{id,extra:{choices}})).json()).receipt,'BUG-0002');
    assert.equal((await request(env,{id})).status,409,'dropping the record is another report');assert.equal((await request(env,{id,extra:{choices:record({steps:['c1']})}})).status,409);
    assert.equal(sql(env).rows('SELECT * FROM bug_reports').length,2);sql(env).close();
  });
  await test('002 adds one nullable column and keeps the stored reports',()=>{
    const read=file=>readFileSync(new URL('../ops/bug-reports/'+file,import.meta.url),'utf8'),db=new DatabaseSync(':memory:');db.exec(read('001-init.sql'));
    db.exec("INSERT INTO bug_reports(request_key,payload_hash,creation_token,created_at,updated_at,description,reproduction,game_version) VALUES('k','h','t',1,1,'d','r','2.18.1')");
    const before=db.prepare('SELECT * FROM bug_reports').get();db.exec(read('002-choice-sequence.sql'));
    assert.deepEqual({...db.prepare('SELECT * FROM bug_reports').get()},{...before,choice_sequence:null});db.close();
  });

  await test('mail rejection/unknown/ACK failure never loses report or duplicates acknowledged mail',async()=>{
    for(const mode of ['rejected','timeout','ackLost']){
      const env=reportEnv(),id=key(),before=deliveries.length,original=globalThis.fetch;
      globalThis.fetch=async(...args)=>{if(mode==='rejected')return Response.json({success:false,errors:[{code:10102}]},{status:403});if(mode==='timeout')throw Error('NETWORK_UNKNOWN');return original(...args);};
      if(mode==='ackLost')sql(env).fail=(text,phase)=>{if(text.startsWith('UPDATE bug_reports SET notification_state=?')&&phase==='before')throw Error('ACK_STORAGE_FAILED');};
      const received=await request(env,{id});assert.equal(received.status,200);assert.equal((await received.json()).receipt,'BUG-0001');
      const row=sql(env).rows('SELECT notification_state,notification_error FROM bug_reports')[0];
      assert.equal(row.notification_state,mode==='rejected'?'failed':mode==='timeout'?'unknown':'sending');
      assert.equal(row.notification_error,{rejected:'MAIL_REJECTED_403_10102',timeout:'MAIL_REQUEST_FAILED',ackLost:null}[mode]);
      sql(env).fail=null;await request(env,{id});assert.equal(deliveries.length,before+(mode==='ackLost'?1:0));globalThis.fetch=original;sql(env).close();
    }
  });
  await test('mail diagnostics keep only safe codes for ambiguous responses',async()=>{
    for(const [reply,expected] of [
      [()=>{throw new DOMException('private detail','TimeoutError');},'MAIL_TIMEOUT'],
      [()=>new Response('private detail',{status:502}),'MAIL_RESPONSE_INVALID_502'],
      [()=>Response.redirect('https://example.invalid/',307),'MAIL_REDIRECT_307'],
      [()=>Response.json({success:false,errors:[{code:10205},{code:'private detail'}]},{status:503}),'MAIL_HTTP_ERROR_503_10205'],
      [()=>Response.json({success:true}),'MAIL_ACK_MISSING_200'],
      [()=>Response.json({success:true,result:{message_id:'provider-id',queued:[]}}),'MAIL_OUTCOME_MISSING_200']
    ]){
      const env=reportEnv(),original=globalThis.fetch;
      globalThis.fetch=reply;
      try{
        assert.equal((await request(env)).status,200);
        assert.deepEqual(sql(env).rows('SELECT notification_state,notification_error FROM bug_reports').map(row=>[row.notification_state,row.notification_error]),[['unknown',expected]]);
      }finally{globalThis.fetch=original;sql(env).close();}
    }
  });
  await test('invalid mail authorization header fails before transport',async()=>{
    const env=reportEnv(),before=deliveries.length;
    env.BUG_REPORT_EMAIL_TOKEN='private\ninvalid';
    try{
      assert.equal((await request(env)).status,200);
      const row=sql(env).rows('SELECT notification_state,notification_error FROM bug_reports')[0];
      assert.equal(row.notification_state,'failed');
      assert.equal(row.notification_error,'MAIL_REQUEST_BUILD_FAILED');
      assert.equal(deliveries.length,before);
    }finally{sql(env).close();}
  });
  await test('administrator retry is authenticated, failed-only, and unknown requires reconciliation',async()=>{
    const env=reportEnv(),id=key(),original=globalThis.fetch;globalThis.fetch=async()=>Response.json({success:false},{status:403});await request(env,{id});globalThis.fetch=original;
    assert.equal((await admin(env,{action:'retry-notification',receipt:'BUG-0001'},false)).status,404);assert.equal((await admin(env,{action:'retry-notification',receipt:'BUG-0001'})).status,200);const count=deliveries.length;await admin(env,{action:'retry-notification',receipt:'BUG-0001'});assert.equal(deliveries.length,count);
    sql(env).sqlite.exec("UPDATE bug_reports SET notification_state='unknown'");await admin(env,{action:'retry-notification',receipt:'BUG-0001'});assert.equal(deliveries.length,count);await admin(env,{action:'resolve-notification',receipt:'BUG-0001',outcome:'sent',providerId:'verified-provider-id'});await admin(env,{action:'retry-notification',receipt:'BUG-0001'});assert.equal(deliveries.length,count);sql(env).close();
  });
  await test('undeclared oversized stream is cancelled before multipart parsing or storage',async()=>{
    const env=reportEnv();let cancelled=false;
    const body=new ReadableStream({pull(controller){controller.enqueue(new Uint8Array(128*1024));},cancel(){cancelled=true;}});
    const r=await worker.fetch(new Request(origin+'/api/bug-reports',{method:'POST',duplex:'half',headers:{Origin:origin,'X-Report-Key':key(),'Content-Type':'multipart/form-data; boundary=test'},body}),env);
    assert.equal(r.status,413);assert.ok(cancelled);assert.equal(sql(env).rows('SELECT * FROM bug_reports').length,0);sql(env).close();
  });
  await test('initial D1 failure stores nothing; same key recovers without duplicate rows',async()=>{
    const env=reportEnv(),id=key();sql(env).fail=(text,phase)=>{if(text==='batch'&&phase==='before')throw Error('D1_UNAVAILABLE');};
    const r=await request(env,{id});assert.equal(r.status,503);assert.equal((await r.json()).editable,false);
    sql(env).fail=null;const received=await request(env,{id});assert.equal(received.status,200);assert.equal(sql(env).rows('SELECT * FROM bug_reports').length,1);sql(env).close();
  });


  await test('unconfigured deployment advertises unavailable and never stores a report',async()=>{
    const env={};const config=await worker.fetch(new Request(origin+'/api/bug-reports/config'),env);assert.equal(config.status,200);assert.deepEqual(await config.json(),{available:false});assert.equal((await worker.fetch(new Request(origin+'/api/bug-reports',{method:'POST'}),env)).status,503);
  });






  await test('no public lookup, mock Preview distinct from sent, Production mock disabled, static passthrough',async()=>{
    const env=reportEnv();env.BUG_REPORT_EMAIL_MODE='mock';await request(env);assert.equal(sql(env).rows('SELECT notification_state FROM bug_reports')[0].notification_state,'simulated');
    assert.equal((await worker.fetch(new Request(origin+'/api/bug-reports/BUG-0001'),env)).status,404);const token=await challenge(env);env.BUG_REPORT_ENV='production';assert.equal((await request(env,{token})).status,503);
    let asset=false;const r=await worker.fetch(new Request(origin+'/styles/base.css'),{ASSETS:{fetch:()=>{asset=true;return new Response('css');}}});assert.equal(await r.text(),'css');assert.ok(asset);sql(env).close();
  });
  await test('API rejects file parts and unknown fields without storing reports',async()=>{
    const env=reportEnv();for(const options of [{image:new File(['test'],'capture.png',{type:'image/png'})},{extra:{screenName:'選手'}},{description:' '},{email:'bad@'}])assert.equal((await request(env,options)).status,400);
    assert.equal(sql(env).rows('SELECT id FROM bug_reports').length,0);sql(env).close();
  });
  console.log(`PASS ${passed} backend groups: real SQLite + simulated Email`);
}finally{globalThis.fetch=originals.fetch;}
async function admin(env,data,auth=true){return worker.fetch(new Request(origin+'/api/bug-reports/admin',{method:'POST',headers:auth?{Authorization:'Bearer '+env.BUG_REPORT_ADMIN_TOKEN}:{},body:JSON.stringify(data)}),env);}
