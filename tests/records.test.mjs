import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {progress} from '../records.js';
import {playerRequest, leaderboard} from '../cloud/players.mjs';

test('clearing unlocks the next stage, a retry never loses a high score or progress', () => {
  const saved=progress({level:1,best:0},1,2150,true);
  assert.deepEqual(saved,{level:2,best:2150,rankLevel:1,rankScore:2150});
  const retry=progress(saved,2,1750,false);
  assert.deepEqual(retry,{level:2,best:2150,rankLevel:2,rankScore:1750});
  assert.deepEqual(progress(retry,2,950,false),retry);
  assert.deepEqual(progress(saved,2,2000,true),{level:3,best:2150,rankLevel:2,rankScore:2000});
});

const sqliteOptions={skip:Number(process.versions.node.split('.')[0]) < 22 && 'SQLite integration requires Node 22+'};
async function database(t) {
  const {DatabaseSync} = await import('node:sqlite');
  const sql=new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../cloud/players.sql',import.meta.url),'utf8'));
  const db={prepare(q){
    const stmt=sql.prepare(q);
    let values=[];
    return {bind(...args){values=args;return this},first:()=>stmt.get(...values),
      run:()=>stmt.run(...values),all:()=>({results:stmt.all(...values)})};
  }};
  const post=async data=>playerRequest(new Request('https://game.test/api/players',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  }),db);
  t.after(()=>sql.close());
  return {sql,db,post};
}

test('save codes recover records, reject malformed data and stay out of public rankings',sqliteOptions,async t => {
  const {sql,db,post}=await database(t);
  const code='Test1234',other='test1234';
  const data={action:'create',nickname:'测试玩家',best:0,level:1,code};
  assert.equal((await post({...data,nickname:'<script>'})).status,400);
  for (const invalid of ['ABCDE1234','abcdefgh','12345678','Test123','Test 123','测验123456','a'.repeat(32)]) {
    assert.equal((await post({...data,code:invalid})).status,400);
  }
  assert.equal((await post({...data,nickname:code})).status,400);
  assert.equal((await post(data)).status,200);
  assert.equal((await post({...data,nickname:'Another'})).status,409);
  const legacy='a'.repeat(32);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(legacy));
  sql.prepare('INSERT INTO players (key,nickname,updated) VALUES (?,?,?)').run(Buffer.from(digest).toString('hex'),'Legacy',0);
  assert.equal((await (await post({action:'load',code:legacy})).json()).nickname,'Legacy');
  assert.equal((await post({action:'load',code:other})).status,404);
  await post({...data,code:other,nickname:'Cloud',best:2050,level:2});
  await post({action:'save',code,best:2650,level:2});
  await post({action:'save',code,best:100,level:1});
  const restored=await (await post({action:'load',code})).json();
  assert.deepEqual(restored,{nickname:data.nickname,best:2650,level:2,rankLevel:1,rankScore:2650});
  assert.deepEqual(await (await leaderboard(db)).json(),[{nickname:data.nickname,rankLevel:1,rankScore:2650},{nickname:'Cloud',rankLevel:1,rankScore:2050}]);
  for(let i=0;i<40;i++) await post({action:'load',code});
  assert.equal((await post({action:'load',code})).status,429);
});

test('a second device resumes the unlocked level and a stale device cannot overwrite it',sqliteOptions,async t=>{
  const {post,db}=await database(t);
  const code='Play3045';
  const fromA=async payload=>(await post({...payload,code})).json();
  const fromB=async payload=>{
    const res=await playerRequest(new Request('https://game.test/api/players',{
      method:'POST', headers:{'Content-Type':'application/json','cf-connecting-ip':'192.0.2.18'},
      body:JSON.stringify({code,...payload})
    }),db);
    assert.equal(res.status,200);
    return res.json();
  };
  const guest={nickname:'',level:1,best:950};
  const first=await fromA({action:'create',...guest,nickname:'Player A'});
  const round=progress(first,1,2450,true);
  await fromA({action:'save',...round});
  const second=await fromB({action:'load'});
  assert.deepEqual(second,{nickname:'Player A',level:2,best:2450,rankLevel:1,rankScore:2450});
  const next=progress(second,2,2100,true);
  await fromB({action:'save',...next});
  const synced=await fromA({action:'save',...round});
  assert.deepEqual(synced,{nickname:'Player A',level:3,best:2450,rankLevel:2,rankScore:2100});
  assert.deepEqual(await fromB({action:'load'}),synced);
  assert.deepEqual(await (await leaderboard(db)).json(),[{nickname:'Player A',rankLevel:2,rankScore:2100}]);
  assert.deepEqual(guest,{nickname:'',level:1,best:950});
});

test('leaderboard compares played levels first and ignores higher scores from earlier levels',sqliteOptions,async t=>{
  const {post,db}=await database(t);
  for(const [nickname,best,rankLevel,rankScore] of [
    ['A',9900,1,9900],['B',8300,2,1100],['C',3100,2,1550],['D',2700,3,250]
  ]){
    const level=rankLevel+Number(rankScore>=2000);
    const response=await post({action:'create',code:nickname+'1029384',nickname,level,best,rankLevel,rankScore});
    assert.equal(response.status,200);
  }
  const rows=async()=> (await (await leaderboard(db)).json()).map(r=>[r.nickname,r.rankLevel,r.rankScore]);
  assert.deepEqual(await rows(),[['D',3,250],['C',2,1550],['B',2,1100],['A',1,9900]]);
  for(const rankScore of [1700,100]) await post({action:'save',code:'B1029384',level:2,best:8300,rankLevel:2,rankScore});
  assert.deepEqual((await rows())[1],['B',2,1700]);
});
