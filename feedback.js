import {say} from './language.js';

const milestones = [
  [3,'nice','NICE!','漂亮！','#ffdf59'],
  [5,'amazing','AMAZING!','太棒了！','#ffd24f'],
  [10,'fire','ON FIRE!','火力全开！','#ff9d42'],
  [15,'unstoppable','UNSTOPPABLE!','势不可挡！','#ff895c'],
  [20,'insane','INSANE!','太疯狂了！','#ff82a1'],
  [30,'legendary','LEGENDARY!','传奇时刻！','#ffdc41']
];
export const calls = milestones.map(row => row[1]);
export function crossed(previous, combo) {
  return milestones.findLastIndex(([n]) => previous < n && n <= combo);
}

const rand = (a,b) => a + (b-a)*Math.random();
const tau = 2*Math.PI;
export function impact(bug, settings) {
  const fly = bug.kind === 'mosquito';
  const strength = settings.intensity ?? .8;
  const motion = settings.reduced ? 0 : strength;
  const count = Math.round((settings.quality==='low' ? 7 : 15)*motion);
  const radius = bug.r*(fly ? .58 : .74)*(.48+.65*strength);
  const edge = Array.from({length: 24}, (_,i) => {
    const a = i/24*tau, r = radius * (i%2 ? rand(.44,.76) : rand(.81,1.45));
    return [r*Math.cos(a),r*Math.sin(a)*.8];
  });
  const pieces = Array.from({length:count}, (_,i) => ({
    angle: i/count*tau+rand(-.18,.18), distance:bug.r*rand(.74,1.55),
    size:bug.r*rand(.038,.10), spin:rand(-4,4),
    fragment:i<(fly?2:Math.ceil(count*.36))
  }));
  return {x:bug.x,y:bug.y,edge,pieces,fly,motion,life:.78};
}

export function paintImpact(ctx, mark, dt) {
  mark.life -= dt;
  if (mark.life <= 0) return false;
  const {edge,fly,motion} = mark;
  const t = .78-mark.life, expansion = Math.min(1,t*9);
  ctx.save();
  ctx.translate(mark.x,mark.y);
  ctx.globalAlpha = Math.min(1,mark.life*3.5);
  const scale = motion ? .28+.72*(1-(1-expansion)**3) : 1;
  ctx.scale(scale,scale);
  ctx.lineJoin='round';
  ctx.lineWidth=1.8;
  ctx.strokeStyle=fly?'#812b29':'#93663f';
  ctx.fillStyle=fly?'#ca5549':'#dfcf96';
  function fillMark() {
    ctx.beginPath();
    for (let i=0;i<edge.length;i++) {
      const [x,y] = edge[i], [u,v] = edge[(i+1)%edge.length];
      if (!i) ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x,y,(x+u)/2,(y+v)/2);
    }
    ctx.closePath();
    ctx.fill();
  }
  fillMark();
  ctx.stroke();
  ctx.scale(.68,.66);
  ctx.fillStyle=fly?'#e88678':'#eee5c2';
  fillMark();
  ctx.restore();
  if (t>.52) return true;
  for (const p of mark.pieces) {
    const progress = Math.min(1,t*2.65);
    const d = p.distance*(1-(1-progress)**3)*(.62+.55*motion);
    ctx.save();
    ctx.translate(mark.x+d*Math.cos(p.angle), mark.y+d*Math.sin(p.angle)+12*progress*progress);
    ctx.rotate(p.angle+progress*p.spin);
    ctx.globalAlpha=Math.min(1,(.52-t)*6);
    ctx.scale(p.size,p.size);
    ctx.beginPath();
    if (p.fragment) {
      ctx.strokeStyle=fly?'#688a94':'#653315';
      ctx.lineWidth=.45;
      ctx.fillStyle=fly?'#d5f6ffe6':'#bb7e44';
      if (fly) {
        ctx.ellipse(0,0,3.5,1.3,0,0,tau);
        ctx.moveTo(-3,0);ctx.lineTo(2.2,.25);
      } else {
        ctx.moveTo(-1.6,-1);ctx.quadraticCurveTo(0,-2,1.9,-.2);
        ctx.lineTo(.6,1.4);ctx.lineTo(-.2,.35);ctx.lineTo(-1.4,1);ctx.closePath();
      }
      ctx.fill();ctx.stroke();
    } else {
      ctx.fillStyle=fly?'#ad3c34':'#bfa674';
      ctx.ellipse(0,0,1.5,.83,0,0,tau);ctx.fill();
      ctx.fillStyle='#fff7df';ctx.beginPath();ctx.arc(.5,-.24,.28,0,tau);ctx.fill();
    }
    ctx.restore();
  }
  return true;
}

export function celebrate(layer, index, settings) {
  const [,voice,en,zh,color]=milestones[index];
  const el=document.createElement('div');
  const strength=settings.intensity ?? .8;
  el.className='combo-call';
  el.textContent=say(en,zh);
  el.style.setProperty('--accent',color);
  el.style.setProperty('--tier',index);
  el.style.setProperty('--punch',settings.reduced?0:strength);
  const count=settings.reduced ? 0 : Math.round((4+index*2)*strength);
  for(let i=0;i<count;i++){
    const star=document.createElement('i');
    star.textContent=index===2 && i%2 ? '🔥' : '★';
    star.style.setProperty('--angle',(360*i/count)+'deg');
    el.append(star);
  }
  layer.append(el);
  return {el,voice};
}
