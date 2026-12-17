import {scoreTarget, nextTarget} from '../difficulty.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {progress} from '../records.js';
import {playerRequest, leaderboard} from '../cloud/players.mjs';

test('clearing unlocks the next stage, a retry never loses a high score or progress', () => {
  const saved=progress({level:1,best:0},1,4150);
  assert.deepEqual(saved,{level:2,best:4150,rankLevel:1,rankScore:4150});
  const retry=progress(saved,2,1750);
  assert.deepEqual(retry,{level:2,best:4150,rankLevel:2,rankScore:1750});
  assert.deepEqual(progress(retry,2,950),retry);
  assert.deepEqual(progress(saved,2,3500),{level:3,best:4150,rankLevel:2,rankScore:3500});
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
  await post({...data,code:other,nickname:'Cloud',best:3050,level:2});
  await post({action:'save',code,best:3650,level:2});
  await post({action:'save',code,best:100,level:1});
  const restored=await (await post({action:'load',code})).json();
  assert.deepEqual(restored,{nickname:data.nickname,best:3650,level:2,rankLevel:1,rankScore:3650});
  assert.deepEqual(await (await leaderboard(db)).json(),[{nickname:data.nickname,rankLevel:1,rankScore:3650},{nickname:'Cloud',rankLevel:1,rankScore:3050}]);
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
  const round=progress(first,1,4450);
  await fromA({action:'save',...round});
  const second=await fromB({action:'load'});
  assert.deepEqual(second,{nickname:'Player A',level:2,best:4450,rankLevel:1,rankScore:4450});
  const next=progress(second,2,3600);
  await fromB({action:'save',...next});
  const synced=await fromA({action:'save',...round});
  assert.deepEqual(synced,{nickname:'Player A',level:3,best:4450,rankLevel:2,rankScore:3600});
  assert.deepEqual(await fromB({action:'load'}),synced);
  assert.deepEqual(await (await leaderboard(db)).json(),[{nickname:'Player A',rankLevel:2,rankScore:3600}]);
  assert.deepEqual(guest,{nickname:'',level:1,best:950});
});

test('leaderboard compares played levels first and ignores higher scores from earlier levels',sqliteOptions,async t=>{
  const {post,db}=await database(t);
  for(const [nickname,best,rankLevel,rankScore] of [
    ['A',9900,1,9900],['B',8300,2,1100],['C',3100,2,1550],['D',3750,3,250]
  ]){
    const level=rankLevel+Number(rankScore>=scoreTarget(rankLevel));
    const response=await post({action:'create',code:nickname+'1029384',nickname,level,best,rankLevel,rankScore});
    assert.equal(response.status,200);
  }
  const rows=async()=> (await (await leaderboard(db)).json()).map(r=>[r.nickname,r.rankLevel,r.rankScore]);
  assert.deepEqual(await rows(),[['D',3,250],['C',2,1550],['B',2,1100],['A',1,9900]]);
  for(const rankScore of [1700,100]) await post({action:'save',code:'B1029384',level:2,best:8300,rankLevel:2,rankScore});
  assert.deepEqual((await rows())[1],['B',2,1700]);
});

test('score targets and exact pass boundaries follow the level even after a high score', () => {
  for (const [level,goal] of [[1,2000],[2,3000],[9,10000],[10,11000],[11,11050],[12,11100],[20,11500],[50,12500]]) {
    assert.equal(scoreTarget(level),goal);
    const prior={level,best:9500,rankLevel:level-1,rankScore:9500};
    assert.equal(progress(prior,level,goal-50).level,level);
    assert.equal(progress(prior,level,goal).level,level+1);
    assert.equal(progress(prior,level,goal+50).level,level+1);
  }
});

test('cloud accepts new retries, rejects premature unlocks and preserves existing old clears',sqliteOptions,async t=>{
  const {post,sql}=await database(t);
  const code='Goal0123';
  const create={code,action:'create',nickname:'Player',level:1,best:1950};
  assert.equal((await post({...create,level:2})).status,400);
  assert.equal((await post(create)).status,200);
  const save={action:'save',code,level:2,best:3000,rankLevel:1,rankScore:3000};
  assert.equal((await post({...save,rankScore:1950})).status,400);
  assert.equal((await post(save)).status,200);
  assert.equal((await post({...save,best:2950,rankLevel:2,rankScore:2950})).status,200);
  assert.equal((await post({...save,best:3000,rankLevel:2,rankScore:3000})).status,400);
  assert.equal((await post({...save,best:14000,level:12,rankLevel:11,rankScore:11000})).status,400);
  assert.equal((await post({...save,best:14000,level:12,rankLevel:11,rankScore:11050})).status,200);
  sql.exec('UPDATE players SET level=5,best=2000,rank_level=4,rank_score=2000');
  const old={action:'save',code,level:5,best:2000,rankLevel:4,rankScore:2000};
  assert.equal((await post(old)).status,200);
  assert.equal((await post({...old,level:6,rankLevel:5})).status,400);
  const retry={...old,best:2500,rankLevel:5,rankScore:2500};
  assert.equal((await post(retry)).status,200);
  const clear=await post({...retry,best:6000,rankScore:6000,level:6});
  assert.equal((await clear.json()).level,6);
});

test('adaptive steps depend on this clear alone and stay fixed on retry',()=>{
  const prior={level:10,best:19000};
  for(const [score,expected] of [[11000,11050],[11450,11050],[11500,11150],[12450,11150],[12500,11300]]) {
    const passed=progress(prior,10,score);
    assert.equal(passed.target,expected);
    const retry=progress(passed,11,expected-50);
    assert.equal(retry.level,11);
    assert.equal(retry.target,expected);
    assert.equal(progress(retry,11,expected).target,expected+50);
  }
  assert.equal(nextTarget(17,12450,18000),12500);
  assert.equal(nextTarget(21,12500,16000),12500);
});

test('cloud carries the actual target across logins, rejects lowered goals and survives stale saves',sqliteOptions,async t=>{
  const {post}=await database(t);
  const code='Next1234';
  const save=async data=>post({code,action:'save',...data});
  const seed={nickname:'Player',level:10,best:10000,rankLevel:9,rankScore:10000};
  assert.equal((await post({action:'create',code,...seed})).status,200);
  const clear=progress(seed,10,13000);
  assert.equal((await save({...clear,target:11050})).status,400);
  assert.equal((await (await save(clear)).json()).target,11300);
  const retry=progress(clear,11,11250);
  assert.equal((await save(retry)).status,200);
  assert.equal((await save({...retry,target:11150,rankScore:11100})).status,400);
  assert.equal((await save({...retry,level:12,target:11300})).status,400);
  assert.equal((await (await save(seed)).json()).target,11300);
  const end=progress(retry,11,11800);
  assert.equal((await save(end)).status,200);
  const loaded=await (await post({action:'load',code})).json();
  assert.equal(loaded.level,12);
  assert.equal(loaded.target,11450);
});
