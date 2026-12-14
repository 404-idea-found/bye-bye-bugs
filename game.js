import {toy,names,roachToy} from './toys.js';
import {makeAudio,families} from './audio.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const random=(a,b)=>a+(b-a)*Math.random();
const colors=['#8bdaf9','#f99fc1','#ffaf62','#cebeff','#8ed8a0','#ffda66','#af9bec','#ff84a8'];
// Direction is the current wander destination, while phase drives the toy's own gait.
export function gait(kind,phase,dx,dy){
  const wave=Math.sin(phase), slow=Math.sin(phase*.52), beat=phase%(Math.PI*2);
  switch(kind){
    case 0: return {x:dx*.72+slow*.42,y:dy*.68-.35+.24*wave,tilt:3*slow,squash:.014*wave};
    case 1: {const hop=Math.sin(phase*1.7);return {x:dx*.78,y:dy*.65+1.45*hop,tilt:wave*4,squash:.075*Math.cos(phase*1.7)};}
    case 2: {const dash=beat<1.3?2.8:.24;return {x:dx*dash,y:dy*dash*.8,tilt:dash>1?-dx*11:wave*2,squash:dash>1?-.05:.02};}
    case 3: return {x:dx*1.16+.32*slow,y:dy*.34+.24*Math.cos(phase*.37),tilt:slow*3,squash:.018*slow};
    case 4: return {x:dx*1.16,y:dy*.65+.45*Math.sin(phase*2),tilt:dx*12+9*wave,squash:.035*Math.cos(phase*2)};
    case 5: {const turn=clamp((beat-4.65)/1.3,0,1);return {x:dx+.31*wave,y:dy+.31*Math.cos(phase),tilt:360*turn*turn*(3-2*turn)+4*wave,squash:0};}
    case 6: return {x:dx*.9+.5*Math.cos(phase*.8),y:dy*.78+.65*slow,tilt:slow*12,squash:.025*wave};
    default:return {x:dx*.76,y:dy*.76+.45*slow,tilt:4*slow,squash:.052*slow};
  }
}
export function createGame(stage,{onHud,onEnd,settings}){
  const audio=makeAudio(settings), layer=document.createElement('div'),canvas=document.createElement('canvas');
  layer.className='pop-layer';canvas.className='pop-fx';layer.append(canvas);
  const ctx=canvas.getContext('2d'),hands=new Map();
  let toys=[],fx=[],bursts=[],mode,theme='cute',active=false,paused=false,raf,age,prev,stats,lastPop,combo,spawnAt,surpriseAt,noteAt,count=0,uid=0,lastHud='',rotation=[],w,h;
  function resize(){
    const oldW=w,oldH=h;
    w=Math.max(1,layer.clientWidth);h=Math.max(1,layer.clientHeight);
    if(oldW&&oldH&&(oldW!==w||oldH!==h)){
      for(const t of toys){
        t.r=radius(t.sizeScale);t.x*=w/oldW;t.y*=h/oldH;
        t.nextWander=0;t.el.style.width=t.el.style.height=2*t.r+'px';
      }
      clearHands();
    }
    const dpr=Math.min(window.devicePixelRatio||1,settings().quality==='low'?1:2);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    }
  }
  function limits(r){
    const topSpace=Math.min(165,h*.27),bottomSpace=Math.min(64,h*.12);
    return {left:r*.87+5,right:w-r*.87-5,top:topSpace+r*.83,bottom:h-bottomSpace-r*.83};
  }
  const population=()=>mode==='rush'?4:3;
  function nearest(x,y,camera){
    let best=null,bestDistance=Infinity;
    for(const t of toys){
      const distance=Math.hypot(t.x-x,t.y-y);
      const reach=t.r+(camera?clamp(t.r*.24,16,29):10);
      if(distance>reach || distance>=bestDistance)continue;
      best=t;bestDistance=distance;
    }
    return best;
  }
  function nextKind(){
    const available=rotation.findIndex(kind=>!toys.some(t=>t.kind===kind));
    if(available<0){
      const regular=[0,1,2,3,4,5,6, ...(theme==='cute'&&names[8]?[8]:[])];
      const fresh=regular.filter(kind=>!rotation.includes(kind));
      for(let i=fresh.length-1;i>0;i--){
        const j=Math.floor(random(0,i+1));[fresh[i],fresh[j]]=[fresh[j],fresh[i]];
      }
      rotation.push(...fresh);
      return nextKind();
    }
    return rotation.splice(available,1)[0];
  }
  function radius(scale){
    const fieldArea=w*Math.max(90,h-100);
    const diameter=clamp(Math.sqrt(fieldArea/(mode==='rush'?8:6))*.62,82,211);
    return Math.max(10,Math.min(diameter*scale/2,w*.37,(h-64)*.39));
  }
  const artwork=kind=>theme==='roach'?roachToy(kind):toy(kind);
  function spawn(kind=nextKind()){
    const sizeScale=kind===7?1.34:random(.82,1.12),r=radius(sizeScale);
    const bounds=limits(r);
    const candidates=Array.from({length:48},()=>({
      x:random(bounds.left,bounds.right),y:random(bounds.top,bounds.bottom)
    }));
    const clearance=p=>toys.reduce((nearest,t)=>Math.min(nearest,Math.hypot(t.x-p.x,t.y-p.y)/(r+t.r)),Infinity);
    const {x,y}=candidates.reduce((best,p)=>clearance(p)>clearance(best)?p:best);
    const el=document.createElement('button');el.className='pop-toy';el.setAttribute('aria-label',theme==='roach'?'Catch a roach':'Pop '+names[kind]);el.innerHTML=artwork(kind);
    el.style.width=el.style.height=2*r+'px';layer.insertBefore(el,canvas);
    const t={id:++uid,kind,x,y,r,sizeScale,el,vx:random(-19,19),vy:random(-16,16),phase:random(0,6),born:age,nextWander:0,heading:random(0,Math.PI*2),turn:0,focus:null};
    el.onclick=()=>{audio.unlock();pop(t);};
    toys.push(t);return t;
  }
  function hud(){
    const event={score:stats.score,time:Math.ceil(Math.max(0,60-age)),combo,pops:stats.pops};
    const key=JSON.stringify(event);if(key!==lastHud){lastHud=key;onHud(event);}
  }
  function burst(t,label,intense=false){
    const n=Math.round((settings().reduced?4:intense?55:mode==='rush'?36:27)*(settings().intensity??1));
    for(let i=0;i<n;i++){
      const a=random(0,Math.PI*2),v=random(35,intense?350:235);
      fx.push({x:t.x,y:t.y,vx:v*Math.cos(a),vy:v*Math.sin(a)-40,color:i%3===0?'#fff':colors[(t.kind+(intense?i:0))%8],life:random(.34,.75),shape:t.kind,size:random(3,8)});
    }
    if(!settings().reduced&&settings().intensity!==0){
      const rings=t.kind===7&&intense?3:1;
      for(let i=0;i<rings;i++)fx.push({x:t.x,y:t.y,vx:0,vy:0,life:.42+.08*i,delay:i*.08,ring:true,r:t.r*(1+i*.13),color:colors[(t.kind+i*3)%8]});
    }
    if(label)fx.push({x:t.x,y:t.y-t.r*.4,vx:0,vy:settings().reduced?0:-48,life:.8,label,tilt:random(-.14,.14),color:colors[t.kind%colors.length],punch:settings().reduced?0:(settings().intensity??1)});
    if(fx.length>220)fx.splice(0,fx.length-220);
  }
  function pop(t){
    if(!active||paused||!toys.includes(t))return;
    toys.splice(toys.indexOf(t),1);t.el.remove();
    if(!settings().reduced&&(settings().intensity??1)>0){
      const echo=document.createElement('div');echo.className='pop-echo compressed';echo.innerHTML=artwork(t.kind);
      echo.style.cssText='left:'+(t.x-t.r)+'px;top:'+(t.y-t.r)+'px;width:'+2*t.r+'px;height:'+2*t.r+'px';
      layer.insertBefore(echo,canvas);bursts.push({el:echo,until:age+.18});
      if(bursts.length>6)bursts.shift().el.remove();
    }
    stats.pops++;if(t.kind===7)stats.megaPops++;
    combo=age-lastPop<1.7?combo+1:1;lastPop=age;stats.maxCombo=Math.max(combo,stats.maxCombo);
    if(mode==='rush')stats.score+=t.kind===7?500:100;
    burst(t,theme==='roach'?'GOTCHA!':t.kind===7?'MEGA POP!':combo>1&&mode==='rush'?'POP! ×'+combo:'POP!',t.kind===7);
    audio.play(families[t.kind%families.length],1,t.x/w);if(combo===3)audio.play('combo');
    spawnAt=age+(mode==='rush'?.25:.40);
    hud();
  }
  function drawEffects(dt){
    ctx.clearRect(0,0,w,h);
    fx=fx.filter(p=>{p.life-=dt;if(p.life<=0)return false;
      p.x+=p.vx*dt;p.y+=p.vy*dt;if(!p.label&&!p.ring)p.vy+=150*dt;
      ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=Math.min(1,p.life*4);
      if(p.ring){if(p.life>.42){ctx.restore();return true;}ctx.beginPath();ctx.arc(0,0,p.r*(1.7-p.life*2.5),0,Math.PI*2);ctx.strokeStyle=p.color;ctx.lineWidth=p.life*10;ctx.stroke();}

      else if(p.label){
        const elapsed=.8-p.life,stretch=1+p.punch*Math.exp(-elapsed*10)*Math.sin(elapsed*34-.65)*.53;
        ctx.rotate(p.tilt*p.punch);ctx.scale(stretch,1/Math.sqrt(stretch));
        ctx.font='1000 '+(p.label.includes('MEGA')?'34':'26')+'px ui-rounded, system-ui';
        ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=7;ctx.strokeStyle='#52304f';
        ctx.strokeText(p.label,0,2);ctx.lineWidth=3.8;ctx.strokeStyle='#fff';ctx.strokeText(p.label,0,0);
        ctx.fillStyle='#ffd239';ctx.fillText(p.label,0,0);
      }
      else {ctx.rotate(p.life*3);ctx.fillStyle=ctx.strokeStyle=p.color;ctx.beginPath();
        if(p.shape===0){ctx.arc(0,0,p.size,0,7);ctx.lineWidth=2;ctx.stroke();}
        else if(p.shape===5||p.shape===7){for(let j=0;j<8;j++){const a=Math.PI*j/4,r=j%2?p.size*.36:p.size;ctx.lineTo(r*Math.cos(a),r*Math.sin(a));}ctx.closePath();ctx.fill();}
        else if(p.shape===4){ctx.ellipse(0,0,p.size*.43,p.size,p.life*4,0,7);ctx.fill();}
        else if(p.shape===6){ctx.lineWidth=2.5;ctx.moveTo(-p.size,0);ctx.quadraticCurveTo(0,p.size*2,p.size,-p.size);ctx.stroke();}
        else if(p.shape===2){ctx.lineWidth=3;ctx.moveTo(-p.size*.7,p.size*.6);ctx.lineTo(p.size*.7,-p.size*.6);ctx.stroke();}
        else{ctx.globalAlpha*=p.shape===3?.55:.88;ctx.ellipse(0,0,p.size*(p.shape===3?1.55:1.2),p.size*.85,0,0,7);ctx.fill();}}
      ctx.restore();return true;});
  }
  function renderToy(t){
    const reduced=settings().reduced, idle=reduced?0:Math.sin(age*(1.55+t.kind*.17)+t.phase);
    const scale=clamp((age-t.born)*5,.42,1);
    const sx=1+(reduced?0:t.gait?.squash??0),sy=1/sx;
    const lean=t.focus?clamp((t.focus.x-t.x)/t.r,-1,1):0;
    t.el.style.setProperty('--gaze-x',lean*1.8+'px');
    t.el.style.setProperty('--gaze-y',(t.focus?clamp((t.focus.y-t.y)/t.r,-1,1):0)*1.4+'px');
    t.el.classList.toggle('approach',!!t.focus);
    t.el.style.transform='translate('+ (t.x-t.r)+'px,'+(t.y-t.r)+'px) rotate('+ ((reduced?0:t.gait?.tilt??idle*3)+lean*7)+'deg) scale('+scale*sx+','+scale*sy+')';

  }
  function step(now){
    if(!active||paused)return;
    const elapsed=Math.max(0,(now-prev)/1000),dt=Math.min(.04,elapsed);prev=now;age+=elapsed;
    if(mode==='rush'&&age>=60){audio.play('finish');hud();active=false;clearHands();onEnd({...stats});return;}
    resize();bursts=bursts.filter(b=>{if(age<b.until)return true;b.el.remove();return false;});const cap=population();
    if(toys.length<cap&&age>=spawnAt){
      if(theme!=='roach'&&age>=surpriseAt&&!toys.some(t=>t.kind===7)){
        const mega=spawn(7);burst(mega,'MEGA!',true);audio.play('arrival');
        surpriseAt=age+random(12,21);
      }else spawn();
      spawnAt=age+(mode==='rush'?.25:.4);
    }
    if(settings().music&&age>=noteAt){audio.play('music',[1,1.25,1.5,1.875][count++%4]);noteAt=age+1.2;}
    for(const t of toys){
      const bounds=limits(t.r);
      const reduced=settings().reduced, rush=mode==='rush';
      if(age>=t.nextWander){
        t.turn=random(-1.9,1.9);
        t.heading+=random(-.60,.60);
        t.nextWander=age+random(.42,1.15);
      }
      t.heading+=t.turn*dt*(reduced?.25:1);
      const dx=Math.cos(t.heading),dy=Math.sin(t.heading);
      const speed=clamp(Math.min(w,h)*.135,58,116)*(rush?1.45:1)*(theme==='roach'?1.22:1)*(reduced?.25:1)*
        (t.focus?.64:1)*(t.kind===7?.65:1);
      const blend=1-Math.exp(-dt*3.15);
      t.gait=theme==='roach'?{x:dx*(1+.5*Math.sin(age*8+t.phase)),y:dy,tilt:Math.sin(age*9+t.phase)*9,squash:0}:gait(t.kind,age*(rush?2.3:1.65)+t.phase,dx,dy);
      t.vx+=((dx*.76+t.gait.x*.34)*speed-t.vx)*blend;
      t.vy+=((dy*.76+t.gait.y*.34)*speed-t.vy)*blend;
      t.x+=t.vx*dt;t.y+=t.vy*dt;
      if(t.x<bounds.left||t.y<bounds.top||t.x>bounds.right||t.y>bounds.bottom){
        if(t.x<bounds.left||t.x>bounds.right){t.vx*=-.78;t.heading=Math.PI-t.heading;}
        if(t.y<bounds.top||t.y>bounds.bottom){t.vy*=-.78;t.heading=-t.heading;}
        t.x=clamp(t.x,bounds.left,bounds.right);t.y=clamp(t.y,bounds.top,bounds.bottom);
      }
      for(const other of toys){
        if(other.id<=t.id)continue;
        const dx=other.x-t.x,dy=other.y-t.y,d=Math.hypot(dx,dy)||1;
        const overlap=(t.r+other.r)*.76-d;
        if(overlap<=0)continue;
        const push=Math.min(overlap,30)*dt*2.5;
        t.x-=dx/d*push;t.y-=dy/d*push;
        other.x+=dx/d*push;other.y+=dy/d*push;
      }
      t.focus=[...hands.values()].find(hand=>hand.focus===t);
      renderToy(t);
    }
    if(age-lastPop>=1.7)combo=0;drawEffects(dt);hud();raf=requestAnimationFrame(step);
  }
  function move(id,nx,ny){
    if(!active||paused)return false;
    const x=nx*w,y=ny*h,focus=nearest(x,y,id!=='mouse'),previous=hands.get(id);
    hands.set(id,{x,y,focus,recent:focus??previous?.recent,seenAt:focus?age:previous?.seenAt});
    return Boolean(focus);
  }
  function pinch(id,nx,ny){
    if(!active||paused)return false;
    const x=nx*w,y=ny*h,hand=hands.get(id);
    const direct=nearest(x,y,true),recent=hand?.recent;
    const stillNear=recent && toys.includes(recent) && age-hand.seenAt<=.18 &&
      Math.hypot(recent.x-x,recent.y-y)<=recent.r+38;
    const target=direct??(stillNear?recent:null);
    if(!target)return false;
    hands.delete(id);
    pop(target);
    return true;
  }
  function clearHands(){hands.clear();}
  function coords(e){const r=layer.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];}
  layer.onpointermove=e=>{if(e.pointerType==='mouse')move('mouse',...coords(e));};
  layer.onpointerleave=()=>hands.delete('mouse');
  // Native button activation also works with touch, a keyboard and assistive technology.
  function stop(){cancelAnimationFrame(raf);active=false;paused=false;clearHands();audio.silence();
    toys.forEach(t=>t.el.remove());bursts.forEach(b=>b.el.remove());toys=[];bursts=[];fx=[];layer.remove();}
  return {start(next,favorite,nextTheme='cute'){stop();stage.append(layer);mode=next;theme=nextTheme;active=true;age=0;lastHud='';rotation=[];resize();audio.unlock();
    stats={score:0,pops:0,maxCombo:0,megaPops:0};combo=0;lastPop=-5;spawnAt=0;surpriseAt=random(9,13);noteAt=1;
    if(theme==='cute'&&Number.isInteger(favorite)&&favorite>=0&&names[favorite]){
      const chosen=spawn(favorite);chosen.born=-1;renderToy(chosen);
    }
    while(toys.length<population()){const t=spawn();t.born=-1;renderToy(t);}
    prev=performance.now();hud();raf=requestAnimationFrame(step);},
    pause(){if(!active)return;paused=true;cancelAnimationFrame(raf);clearHands();audio.silence();},
    resume(){if(!active||!paused)return;paused=false;prev=performance.now();raf=requestAnimationFrame(step);},
    stop,move,pinch,lost:id=>hands.delete(id)};
}
