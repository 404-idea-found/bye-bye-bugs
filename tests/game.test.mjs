import test from 'node:test';
import assert from 'node:assert/strict';
import {families,synthesize} from '../audio.js';

test('all eight toy voices are distinct, bounded and decay to silence',()=>{
 const traces=new Set();
 for(const name of families){const data=synthesize(name);const peak=Math.max(...data.map(Math.abs));
 assert.ok(peak>.05&&peak<.9);assert.ok(Math.abs(data.at(-1))<.001);traces.add(data.slice(100,110).join(','));}
 assert.equal(traces.size,8);
});

import {createGame} from '../game.js';
function testWorld(t){
 let seed=8974;
 t.mock.method(Math,'random',()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;});
 const ctx=new Proxy({}, {get:()=>()=>{}});
 class Element {
   children=[]; style={setProperty(){}}; classList={add(){},remove(){},toggle(){}};
   clientWidth=1100;clientHeight=650;
   setAttribute(key,value){this[key]=value;} getContext(){return ctx;}
   append(el){this.children.push(el);el.parent=this;}
   insertBefore(el){this.append(el);}
   remove(){if(this.parent)this.parent.children=this.parent.children.filter(e=>e!==this);}
 }
 let next,clock=0,frame=0;
 globalThis.window={};globalThis.document={createElement:()=>new Element()};
 globalThis.requestAnimationFrame=cb=>{next=cb;return ++frame;};
 globalThis.cancelAnimationFrame=()=>{next=null;};
 const stage=new Element(),hud=[],ends=[];
 const game=createGame(stage,{onHud:e=>hud.push(e),onEnd:e=>ends.push(e),settings:()=>({mute:true,reduced:false})});
 const advance=(seconds)=>{for(let i=0;i<Math.ceil(seconds*60)&&next;i++){clock+=1000/60;next(clock);}};
 const toys=()=>stage.children[0].children.filter(e=>e.className==='pop-toy');
 const pos=el=>{const [,x,y]=el.style.transform.match(/translate\(([-.\d]+)px,([-.\d]+)px\)/);
   const r=parseFloat(el.style.width)/2;return [(Number(x)+r)/1100,(Number(y)+r)/650];};
 return {game,stage,advance,toys,pos,hud,ends,sync:()=>{clock=performance.now();}};
}
test('one pinch immediately removes one toy and scores once',t=>{
 const {game,toys,pos,hud,ends,sync,advance}=testWorld(t);
 game.start('rush');sync();
 const first=toys()[0],point=pos(first);
 assert.ok(game.move('hand',...point));assert.equal(toys().length,4);
 assert.ok(game.pinch('hand',...point));assert.ok(!toys().includes(first));
 assert.equal(game.pinch('hand',...point),false);assert.equal(hud.at(-1).score,100);
 game.pause();advance(100);assert.equal(ends.length,0);game.resume();sync();advance(61);
 assert.equal(ends.length,1);assert.equal(ends[0].pops,1);game.stop();
});
test('selected toy leads a unique mix and regular families rotate through replenishment',t=>{
 const {game,toys,pos,advance,sync}=testWorld(t);
 game.start('zen',4);sync();
 const labels=()=>toys().map(toy=>toy['aria-label']);
 assert.equal(labels()[0],'Pop Fruit Friends');assert.equal(new Set(labels()).size,3);
 const seen=new Set(labels());
 for(let round=0;round<12;round++){
   game.pinch('hand',...pos(toys()[0]));advance(.6);
   assert.equal(toys().length,3);assert.equal(new Set(labels()).size,3);
   for(const label of labels())seen.add(label);
 }
 assert.ok(seen.size>=7);game.stop();
});
test('MEGA pops with a single pinch and does not remove bystanders',t=>{
 const {game,toys,pos,hud,sync,advance}=testWorld(t);
 game.start('rush',7);sync();const mega=toys()[0];
 assert.equal(mega['aria-label'],'Pop Mega Cutie');
 assert.ok(game.pinch('hand',...pos(mega)));assert.equal(toys().length,3);
 assert.equal(hud.at(-1).score,500);advance(.6);assert.equal(toys().length,4);
 game.stop();
});
import {gait} from '../game.js';
import {setCustomCharacter} from '../toys.js';
test('family locomotion includes sustained lift, elastic bounce, burst and full twirl',()=>{
 const bubble=gait(0,0,1,0),cloud=gait(3,0,1,0);
 assert.ok(bubble.y<0&&cloud.x>1);
 assert.ok(gait(2,.4,1,0).x>5*gait(2,3,1,0).x);
 assert.ok(gait(1,0,1,0).squash>.06&&gait(1,2,1,0).squash<0);
 assert.ok(gait(5,6,1,0).tilt>350);
});

test('camera can pop the recently highlighted toy when the pinch drifts just outside its hit area',t=>{
 const {game,toys,pos}=testWorld(t);
 game.start('zen');
 const toy=toys()[0],[x,y]=pos(toy),radius=parseFloat(toy.style.width)/2;
 const direction=x<.5?1:-1;
 assert.ok(game.move('hand',x,y));
 const near=x+direction*(radius+33)/1100;
 assert.equal(game.move('hand',near,y),false);
 assert.ok(game.pinch('hand',near,y));
 assert.ok(!toys().includes(toy));
 game.stop();
});

test('roach theme uses only bugs, counts pinches, and resets cleanly to cute toys',t=>{
 const {game,toys,pos,hud,advance,sync}=testWorld(t);
 setCustomCharacter({name:'Theme Tester',image:'data:image/png;base64,YQ=='});
 game.start('zen',8,'roach');sync();
 assert.equal(toys().length,3);
 assert.ok(toys().every(el=>el['aria-label']==='Catch a roach'&&el.innerHTML.includes('roach-toy')));
 assert.ok(game.pinch('hand',...pos(toys()[0])));
 assert.equal(hud.at(-1).pops,1);
 advance(14);
 assert.equal(toys().length,3);
 assert.ok(toys().every(el=>el['aria-label']==='Catch a roach'));
 game.start('rush',8,'cute');sync();
 assert.equal(toys()[0]['aria-label'],'Pop Theme Tester');
 assert.ok(game.pinch('hand',...pos(toys()[0])));
 assert.equal(hud.at(-1).score,100);
 assert.equal(hud.at(-1).pops,1);game.stop();
});
test('a selected local sticker joins the same Zen spawn and pop flow',t=>{
 const {game,toys,pos,sync}=testWorld(t);
 setCustomCharacter({name:'Local Hero',image:'data:image/png;base64,YQ=='});
 game.start('zen',8);sync();
 const custom=toys()[0];assert.equal(custom['aria-label'],'Pop Local Hero');
 assert.ok(game.pinch('mouse',...pos(custom)));assert.ok(!toys().includes(custom));
 game.stop();
});
