import {scoreTarget, nextTarget, SCORE_CONFIG} from '../difficulty.js';
import {validCode, legacyCode, validName, rankOf} from '../save-code.js';

async function hash(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,'0')).join('');
}

// Short-lived counters for requests sharing the same edge-supplied client address.
async function permitted(request, db) {
  const now=Date.now(), windowMs=300000;
  const until=(Math.floor(now/windowMs)+1)*windowMs;
  const bucket=await hash(until+':'+(request.headers.get('cf-connecting-ip') || 'local'));
  const row=await db.prepare('INSERT INTO attempts(bucket,count,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count')
    .bind(bucket,until).first();
  if(row.count===1) await db.prepare('DELETE FROM attempts WHERE expires<=?').bind(now).run();
  return row.count<=40;
}

// Bind a D1 database with the schema in players.sql. Only the hash is stored.
const reply = (value, status=200) => Response.json(value, {status, headers:{'Cache-Control':'no-store'}});
export async function leaderboard(db) {
  const {results} = await db.prepare(
    `SELECT nickname,
      COALESCE(rank_level, MAX(1,level-1)) AS rankLevel,
      COALESCE(rank_score, CASE WHEN level<=2 THEN best ELSE 0 END) AS rankScore
      FROM players WHERE best>0
      ORDER BY rankLevel DESC,rankScore DESC,updated ASC LIMIT 20`
  ).all();
  return reply(results);
}
export async function playerRequest(request, db) {
  if (!request.headers.get('content-type')?.startsWith('application/json') ||
      Number(request.headers.get('content-length')) > 1024) return reply(null,400);
  const data = await request.json().catch(()=>null);
  if (!validCode(data?.code) && !(data?.action!=='create' && legacyCode(data?.code))) return reply(null,400);
  if (!await permitted(request,db)) return reply(null,429);
  const key=await hash(data.code);
  const readPlayer=()=>db.prepare('SELECT nickname,best,level,target,rank_level AS rankLevel,rank_score AS rankScore FROM players WHERE key=?').bind(key).first();
  if (data.action==='create' || data.action==='save') {
    // Casual, client-reported high scores. Progress and personal best never regress.
    const {best,level}=data;
    if(!Number.isInteger(level)||level<1||level>10000||!Number.isInteger(best)||best<0||best>72000||
       best%50!==0) return reply(null,400);
    const {rankLevel,rankScore}=rankOf(data);
    if(!Number.isInteger(rankLevel)||rankLevel<level-1||rankLevel>level||
       !Number.isInteger(rankScore)||rankScore<0||rankScore>best||rankScore%50!==0||
       (rankLevel===0 && best>0)) return reply(null,400);
    const existing = data.action==='save' ? await readPlayer() : null;
    const storedRank = existing && rankOf(existing);
    const retained = existing && level<=existing.level;
    const oldScore = retained && rankLevel===storedRank.rankLevel && rankScore<=storedRank.rankScore;
    const target = level>SCORE_CONFIG.through ? scoreTarget(level,data.target) : null;
    if (target!==null && data.target!=null && target!==data.target) return reply(null,400);
    // Keep the same target across retries and devices, even after a higher score.
    if (existing?.level===level && target!==null && target!==scoreTarget(level,existing.target)) return reply(null,400);
    if (rankLevel===level && rankScore>=scoreTarget(level,target) && !oldScore) return reply(null,400);
    if (level>1) {
      const previous = level-1;
      const known = existing?.level===previous;
      const previousGoal = scoreTarget(previous,known ? existing.target : undefined);
      const lastClear = rankLevel===previous ? rankScore : best;
      // Keep earlier unlocks after a curve change. Only new clears need to qualify.
      if (lastClear<previousGoal && !(retained && (rankLevel===level || oldScore))) return reply(null,400);
      if (target!==null && rankLevel===previous && !retained &&
          (known || previous===SCORE_CONFIG.through) &&
          target!==nextTarget(previous,previousGoal,rankScore)) return reply(null,400);
    }
    if(data.action==='create') {
      const name = typeof data.nickname === 'string' ? data.nickname.trim() : '';
      if(!validName(name) || name.toLowerCase().includes(data.code.toLowerCase())) return reply(null,400);
      const inserted=await db.prepare('INSERT INTO players (key,nickname,updated,best,level,rank_level,rank_score,target) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(key) DO NOTHING RETURNING nickname')
        .bind(key,name,Date.now(),best,level,rankLevel,rankScore,target).first();
      if(!inserted) return reply(null,409);
    } else {
      // Compare the level and its score together in a single atomic update.
      const improves=`(?1,?2) > (COALESCE(rank_level, MAX(1,level-1)),
        COALESCE(rank_score, CASE WHEN level<=2 THEN best ELSE 0 END))`;
      await db.prepare(`UPDATE players SET best=MAX(best,?3),level=MAX(level,?4),
          target=CASE WHEN level<?4 THEN ?7 ELSE target END,
          rank_level=CASE WHEN ${improves} THEN ?1 ELSE rank_level END,
          rank_score=CASE WHEN ${improves} THEN ?2 ELSE rank_score END,
          updated=CASE WHEN ${improves} THEN ?5 ELSE updated END
        WHERE key=?6 AND (best<?3 OR level<?4 OR ${improves})`)
        .bind(rankLevel,rankScore,best,level,Date.now(),key,target).run();
    }
  } else if(data.action!=='load') return reply(null,400);
  const result=await readPlayer();
  if (!result) return reply(null,404);
  if (result.level>SCORE_CONFIG.through) result.target=scoreTarget(result.level,result.target);
  else delete result.target;
  return reply({...result,...rankOf(result)});
}
