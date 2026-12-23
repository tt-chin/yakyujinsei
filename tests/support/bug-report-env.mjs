import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

// Real SQLite executes the production SQL; only the Cloudflare transport/ACKs
// is simulated. No cloud credentials or actual mail.
export class LocalD1 {
  constructor(){this.sqlite=new DatabaseSync(':memory:');for(const file of ['001-init.sql','002-choice-sequence.sql'])this.sqlite.exec(readFileSync(new URL('../../ops/bug-reports/'+file,import.meta.url),'utf8'));this.fail=null;}
  withSession(){return this;}
  prepare(sql){return new LocalStatement(this,sql);}
  async batch(statements){
    this.fail?.('batch','before',statements);this.sqlite.exec('BEGIN');let results;
    try{results=statements.map(s=>s.execute(/\bRETURNING\b|^\s*SELECT/i.test(s.sql)?'all':'run'));this.sqlite.exec('COMMIT');}catch(error){this.sqlite.exec('ROLLBACK');throw error;}
    this.fail?.('batch','after',statements);return results;
  }
  rows(sql,...args){return this.sqlite.prepare(sql).all(...args).map(r=>({...r}));}
  close(){this.sqlite.close();}
}
class LocalStatement {
  constructor(owner,sql,values=[]){Object.assign(this,{owner,sql,values});}
  bind(...values){return new LocalStatement(this.owner,this.sql,values);}
  execute(kind){
    this.owner.fail?.(this.sql,'before',this.values);const stmt=this.owner.sqlite.prepare(this.sql);let result;
    if(kind==='first'){const row=stmt.get(...this.values);result=row?{...row}:null;}
    else if(kind==='all')result={success:true,results:stmt.all(...this.values).map(r=>({...r})),meta:{changes:Number(this.owner.sqlite.prepare('SELECT changes() AS n').get().n)}};
    else{const r=stmt.run(...this.values);result={success:true,meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}};}
    this.owner.fail?.(this.sql,'after',this.values);return result;
  }
  async first(){return this.execute('first');}
  async run(){return this.execute('run');}
  async all(){return this.execute('all');}
}
export function reportEnv(){return {BUG_REPORT_ENABLED:'true',BUG_REPORT_ENV:'preview',BUG_REPORT_ORIGINS:'["https://report.test"]',BUG_REPORT_HASH_SECRET:'local-unit-secret-'.repeat(3),BUG_REPORT_ADMIN_TOKEN:'local-admin-token-'.repeat(3),BUG_REPORT_DB:new LocalD1(),BUG_REPORT_EMAIL_MODE:'cloudflare',BUG_REPORT_EMAIL_ACCOUNT_ID:'0'.repeat(32),BUG_REPORT_EMAIL_TOKEN:'local-fake-token',BUG_REPORT_EMAIL_FROM:'reports@example.invalid',BUG_REPORT_EMAIL_TO:'owner@example.invalid'};}
