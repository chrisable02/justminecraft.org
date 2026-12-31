import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
class Statement{
 constructor(conn,query,params=[]){this.conn=conn;this.query=query;this.params=params}
 bind(...args){return new Statement(this.conn,this.query,args)}
 first(){return this.conn.prepare(this.query).get(...this.params)??null}
 all(){return {success:true,results:this.conn.prepare(this.query).all(...this.params)}}
 run(){const meta=this.conn.prepare(this.query).run(...this.params);return {success:true,meta:{changes:Number(meta.changes)}}}
}
export function makeTestEnv(accounts={}){
 const conn=new DatabaseSync(':memory:');
 conn.exec(readFileSync(new URL('../backend/migrations/0001_events.sql',import.meta.url),'utf8'));
 const images=new Map;
 const bindings={
 EVENTS_DB:{
  prepare:q=>new Statement(conn,q),
  async batch(stmts){conn.exec('BEGIN IMMEDIATE');try{const result=stmts.map(s=>/^\s*SELECT\b/i.test(s.query)?s.all():s.run());conn.exec('COMMIT');return result}catch(err){conn.exec('ROLLBACK');throw err}}
 },
 EVENT_IMAGES:{
  async put(key,data){images.set(key,new Uint8Array(data))},
  async get(key){return images.has(key)?{body:images.get(key)}:null}
 },
 AUTH:{async fetch(req){
  const token=req.headers.get('Cookie')?.split('=')[1],u=accounts[token];
  if(u==='outage')return new Response('unavailable',{status:503});
  return Response.json(u?{authenticated:true,user:u}:{authenticated:false})
 }}
 };
 return {env:bindings,conn,images,accounts}
}
