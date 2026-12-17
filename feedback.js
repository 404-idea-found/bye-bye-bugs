import {say} from './language.js';

const milestones = [
  [5,'nice','NICE!','漂亮！','#ffdf78'],
  [10,'amazing','AMAZING!','太棒了！','#ffbc76'],
  [15,'fire','ON FIRE!','火力全开！','#ff9365'],
  [25,'unstoppable','UNSTOPPABLE!','势不可挡！','#ffc15b'],
  [35,'insane','INSANE!','太疯狂了！','#ff9986'],
  [50,'legendary','LEGENDARY!','传奇时刻！','#ffcf37']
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

// Small ink doodles in a 32-unit square. Positions are relative to the word,
// so even a long localized label leaves the middle of the board playable.
const doodles = {
  star: '<path d="M14 4Q16 0 18 5L21 11L28 12Q33 13 29 17L24 21L25 28Q25 32 21 29L15 26L9 29Q5 31 6 26L7 20L2 15Q0 12 5 11L11 10Z"/><path d="M14 10L16 6" stroke="#fff8c4"/>',
  glint: '<path d="M16 2Q17 14 29 16Q17 17 16 30Q13 18 3 16Q14 14 16 2Z"/>',
  rays: '<path d="M5 16Q15 14 28 15M4 10L20 4M6 22L21 27" fill="none" stroke-width="4.5"/>',
  curl: '<path d="M5 27Q4 13 17 19C29 24 30 11 16 4L12 9C27 15 17 17 12 13Q-2 10 5 27Z"/>',
  chip: '<path d="M8 4Q15 7 25 24L18 28L3 10Z"/>',
  crown: '<path d="M6 25L2 9L10 14L16 4L22 14L30 9L26 25Q17 23 6 25Z"/><path d="M8 20Q16 18 24 20" fill="none" stroke="#fff5b3"/><circle cx="16" cy="14" r="2" fill="#ff8868" stroke-width="1.4"/>'
};
const ornaments = [
  // shape, x (%), y (em), size (em), rotation
  ['star', -11,-.22,.64,-16], ['rays',109,.06,.66,5],
  ['glint',88,-.65,.42,10], ['chip',11,.77,.34,-20],
  ['glint',-4,.65,.38,-12], ['star',108,.77,.48,18],
  ['curl',17,-.87,.42,-18], ['chip',77,.94,.32,71],
  ['glint',39,.86,.35,2], ['chip',66,-.90,.29,56],
  ['rays',-10,.51,.49,163], ['curl',96,-.94,.39,36],
  ['glint',22,.98,.26,12], ['star',72,-1.14,.47,9],
  ['chip',-6,-.94,.32,-10], ['glint',57,1.04,.43,5]
];
function doodle(el, [kind,x,y,size,turn], color, delay) {
  const piece = document.createElement('i');
  piece.setAttribute('aria-hidden','true');
  piece.style.cssText = 'left:'+x+'%;top:calc(50% + '+y+'em);width:'+size+'em;'+
    '--turn:'+turn+'deg;--dx:'+((x-50)*.007)+'em;--dy:'+(y*.48)+'em;--wait:'+delay+'ms';
  piece.innerHTML = '<svg viewBox="0 0 32 32" fill="'+color+'" stroke="#633920" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'+doodles[kind]+'</svg>';
  el.append(piece);
}

export function celebrate(layer, index, settings) {
  const [,voice,en,zh,color]=milestones[index];
  const el=document.createElement('div');
  const strength=settings.reduced ? 0 : settings.intensity ?? .8;
  const gold=voice==='legendary';
  const duration=gold ? 1.58 : .89 + index*.081;
  el.className='combo-call';
  el.setAttribute('data-call',voice);
  el.style.setProperty('--accent',color);
  el.style.setProperty('--tier',index);
  el.style.setProperty('--punch',strength);
  el.style.setProperty('--life',duration+'s');
  const word=document.createElement('strong');
  word.textContent=say(en,zh);
  word.setAttribute('data-word',word.textContent);
  el.append(word);
  const count=Math.min(ornaments.length, Math.round([3,5,8,11,15,20][index]*strength*(settings.quality==='low' ? .6 : 1)));
  const colors=['#ffd34f','#ff9176','#fff3b6','#f99b59','#97d8c7'];
  for(let i=0;i<count;i++){
    const item=ornaments[i];
    const ink=item[0]==='star' || (gold && i%3!==0) ? '#ffcf39' : colors[i%colors.length];
    doodle(el,item,ink,25+(i%4)*32);
  }
  if(gold) doodle(el,['crown',49,-.97,1.02,5],'#ffd344',36);
  layer.append(el);
  return {el,voice,duration};
}
