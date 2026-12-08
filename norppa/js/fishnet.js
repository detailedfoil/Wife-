/* Fish Net Frenzy: a dev-only 3D playtest. Rules also run in Node for tests. */
(function(PN) {
'use strict';
const LENGTH=45, LINE=.72, BANK=.04, SEAL_GAP=.065;
const SEAL_HALF=.035;   // how far a canoe reaches either side of its spot
const ROOM=.26;          // the solo partner only stays out past a rock when at least this much river is left beyond it (both seals and some net)
const travel=t=>Math.max(1,1.45-.044*(t-1)/3.49);   // seconds a thing takes to come down the screen; it shortens as the round goes
/* The river is laid out afresh for each round from a seed (both phones in an online game share it, so they see the same river).
   The rocks: single rocks at random spots and moments, a bit more often as the round goes, never within 0.9 s of each other unless well to the
   side, so there is always time to steer round one. eventList = [appears at, 'rock', x, seconds to reach the seals, half-width, log?]. */
const mulberry=(seed)=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};};
function obstacles(seed){
 const r=mulberry(seed),out=[];let t=3.4;
 const arr=e=>e[0]+e[3],fits=(at,x)=>out.every(e=>{const d=Math.abs(arr(e)-at);return d>=.45&&(d>=.9||Math.abs(e[2]-x)>.3);});
 while(t<LENGTH-1){
  let x=.1+.8*r();
  for(let k=0;k<12&&!fits(t,x);k++)x=.1+.8*r();          // too close to the last one and too near in line: try another spot
  if(!fits(t,x))t=arr(out[out.length-1])+.9;
  if(t>=LENGTH-1)break;
  const dur=travel(t);out.push([t-dur,'rock',x,dur,.035+.03*r()]);t+=1.5-.65*t/LENGTH+.5*r();
 }
 // a second stream, floating logs, on its own beat, so there are twice as many obstacles to steer round. One never lands within 0.45 s of another, and when it is
 // under 0.9 s from one it is well to the side, so there is always a way round.
 let lt=4.1;
 while(lt<LENGTH-1){
  const dur=travel(lt);let placed=false;
  for(let k=0;k<24&&!placed;k++){
   const x=.1+.8*r(),half=.05+.035*r(),at=lt+.08*k;
   if(at>=LENGTH-1)break;
   if(fits(at,x)){out.push([at-dur,'rock',x,dur,half,1]);placed=true;}
  }
  lt+=.6*(1.5-.65*lt/LENGTH+.5*r());
 }
 out.sort((p,q)=>p[0]-q[0]);
 return out;
}
/* The fish come one at a time, each at its own spot across the river, a few more every second as the round goes. Not in groups: the net has to be
   spread wide and swept across to get them, then steered clear of each rock (no fish arrive right where a rock does). FISH = [{at, x, tr}]: when it
   reaches the seals, where, and how many seconds it took to swim down the screen. */
function fishFor(seed,events){
 const r=mulberry(seed),out=[],rockAt=events.map(e=>[e[0]+e[3],e[2],e[4]]);let t=2.2;
 while(t<LENGTH-.4){
  t+=(.5+r())/(1.6+2*t/LENGTH);
  const x=.07+r()*.86;
  if(r()<.45||rockAt.some(([w,rx,rh])=>Math.abs(t-w)<.5&&Math.abs(x-rx)<rh+.05))continue;
  out.push({at:t,x,tr:travel(t)});
 }
 // fish bunch up on both sides of every rock, so going round one pays
 rockAt.forEach(([w,rx,rh])=>{for(const side of[-1,1]){const n=r()<.25?2:1;for(let k=0;k<n;k++){
  const x=rx+side*(rh+.07+r()*.09),at=w+(r()-.5)*1.1;
  if(x>.05&&x<.95&&at>2.2&&at<LENGTH-.4)out.push({at,x,tr:travel(at)});}}});
 out.sort((p,q)=>p.at-q.at);
 return out;
}
let eventList,FISH,MAX_FISH,ROCKS,riverSeed;
function layout(seed){   // lay out the river for a round (the tests use the first one, 20261207, unless they pick another)
 riverSeed=seed>>>0;eventList=obstacles(riverSeed);FISH=fishFor((riverSeed-1)>>>0,eventList);MAX_FISH=FISH.length;ROCKS=eventList.length;
 if(PN.FishNetSim)Object.assign(PN.FishNetSim,{eventList,FISH,MAX_FISH,ROCKS,seed:riverSeed});
 return riverSeed;
}
layout(20261207);
const tail=()=>.75;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rockHits=(l,r,x,half)=>r+SEAL_HALF>x-half&&l-SEAL_HALF<x+half;   // a rock anywhere along the net, or under either canoe, snags it
function round(){return {t:0,fish:0,lastX:.5,fnext:0,crash:'',clears:0,next:0,events:[],endpoints:[.29,.71],feedback:'',flash:0};}
function tick(g,dt){
 if(g.crash)return true;
 g.t=Math.min(LENGTH,g.t+dt);g.flash=Math.max(0,g.flash-dt);
 while(g.next<eventList.length&&eventList[g.next][0]<=g.t){const i=g.next,[at,type,x,dur,half,log]=eventList[g.next++];g.events.push({at,type,x,dur,half,log,i,scored:false});}
 while(g.fnext<FISH.length&&FISH[g.fnext].at<=g.t){   // each fish counts the moment it reaches the net: the net either covers it or it swims on
  const f=FISH[g.fnext++],[l,r]=g.endpoints;
  if(f.x>=l-.006&&f.x<=r+.006){g.fish++;g.lastX=f.x;}
 }
 for(const e of g.events){
  if(!e.scored&&g.t>=e.at+e.dur){
   e.scored=true;const [l,r]=g.endpoints;
   if(!rockHits(l,r,e.x,e.half)){g.clears++;g.feedback='Clean through!';}
   else{
    g.crash='hit';g.feedback=e.log?'Hit a log!':'Hit a rock!';
    g.t=e.at+e.dur;g.flash=1.25;return true;
   }
   g.flash=1.25;
  }
 }
 g.events=g.events.filter(e=>g.t<e.at+e.dur+tail());
 return g.t>=LENGTH;
}
const atX=x=>(x-.5)*12;
function move(g,side,x){
 const [left,right]=g.endpoints;
 g.endpoints[side]=side===0?clamp(x,BANK,right-SEAL_GAP):clamp(x,left+SEAL_GAP,1-BANK);
}
// Match Fish Rain's roughly two-thirds of a second across the full lane, not its world scale.
const SWIM_SPEED=(1-2*BANK)*7.5/5;
function swim(g,side,target,dt){
 const x=g.endpoints[side],limit=SWIM_SPEED*dt;
 const step=(target-x)*(1-Math.exp(-12*dt));
 move(g,side,x+clamp(step,-limit,limit));
}
function eventsAt(t){
 return eventList.flatMap(([at,type,x,dur,half,log],i)=>t>=at&&t<at+dur+tail()?[{at,type,x,dur,half,log,i,scored:t>=at+dur}]:[]);
}
/* The solo partner: the other seal plays its own end of the net like a person would. It knows nothing the player can't see, stays as wide from the
   player as it needs to be for the fish it can see coming (never just parked on the bank), and for each rock or log that would end up under the net it picks, for itself, the side with more fish:
   pull in short of it, or stay out past it and leave the player to come across. It does not give in to keep the player safe. Like a person it is a
   bit slow to notice things, misjudges where they are and when they arrive, sometimes changes its mind, and has a mood each round (quick or slow,
   careful or greedy, early or late to move). partner(seed).target(g) says where it wants its seal; swim() moves it at the player's drag speed. */
function rngFrom(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function partner(seed){
 const r=rngFrom(seed),n=()=>Math.sqrt(-2*Math.log(r()+1e-9))*Math.cos(6.283*r());
 const mood={
  react:.17+.15*r(),    // seconds to notice something new coming down
  margin:.02+.025*r(),  // how much room it leaves round a rock when it pulls in
  slip:.02+.04*r(),     // chance it badly misjudges a rock
  lead:.15+.45*r(),     // how early it starts to move (late movers are harder to read)
  eager:.45+.45*r(),    // chance it pulls in as soon as it has decided, rather than at the last moment
  width:.2+.14*r(),     // how far from the player it likes to sit when there are no fish to reach for
  reach:.65+.5*r(),     // how far ahead (seconds) it looks for fish to spread out to
  gut:.25+.35*r(),      // how much a hunch sways a close call
  fickle:.04+.08*r()    // chance it starts one way and then changes its mind
 };
 const plans=new Map(),log=[];
 let goal=null,glanceT=0;
 const right=1-BANK;
 const fishIn=(t,at,lo,hi)=>{let c=0;for(const f of FISH){if(f.at-f.tr>t)break;if(f.at>t&&Math.abs(f.at-at)<.75){const x=f.x+n()*.02;if(x>=lo&&x<=hi)c++;}}return c;};
 function weigh(p,g,t){   // fish it can see near the rock's moment, plus room on that side for ones still to come, plus a hunch
  const l=g.endpoints[0],inn=p.ex-p.eh-SEAL_HALF-p.margin,out=p.ex+p.eh+SEAL_HALF;
  const canIn=inn>=l+SEAL_GAP+.01,canOut=out+ROOM<=right;   // past it only if both seals and a real stretch of net fit between it and the bank
  if(!canIn)return'out';
  if(!canOut)return'in';
  // it won't ask for the impossible: if the player is held on the left by a rock it is pulling in for just before, and could not get across this one in time, it pulls in
  let pinL=l,pinT=t+.25;
  for(const q of plans.values())if(typeof q==='object'&&q.choice==='in'&&q!==p&&q.tA<p.tA&&q.tA>t){pinL=Math.min(pinL,q.ex-q.eh-SEAL_HALF-q.margin-SEAL_GAP);pinT=Math.max(pinT,q.tA);}
  if((out+.015-pinL)/SWIM_SPEED+.3>p.tA-pinT)return'in';
  // the fish it can see on each side of the rock decide it (owner, 7 Dec: 3 fish one side and 1 the other, it goes for the 3); room for more only breaks a tie
  const fIn=fishIn(t,p.tA,Math.max(BANK,l-.12),inn),fOut=fishIn(t,p.tA,out,right);
  p.fIn=fIn;p.fOut=fOut;
  const vIn=fIn+1.2*Math.max(0,inn-l),vOut=fOut+1.2*Math.max(0,right-out);
  return vOut+n()*mood.gut>vIn?'out':'in';
 }
 function notice(e,i,g,t){
  const [at,,x,dur,half]=e,arrive=at+dur;
  const slip=r()<mood.slip?4:1;                             // now and then it badly misreads one
  const p={i,arrive,tA:arrive+n()*.015*slip,ex:x+n()*.005*slip,eh:Math.max(.02,half*(1+.04*n()*slip)),margin:Math.max(.018,mood.margin+.006*n()),
   release:.08+.12*r(),choice:'',flipAt:0,seenAt:t,slip:slip>1,moveAt:r()<mood.eager?t+.03+.15*r():1e9};
  const l=g.endpoints[0];
  if(p.ex+p.eh+SEAL_HALF<l-.01)p.choice='clear';          // already on the far side of the player: nothing to do unless the player moves
  else{
   p.choice=weigh(p,g,t);
   if(r()<mood.fickle){const other=p.choice==='in'?'out':'in';p.flipTo=p.choice;p.choice=other;p.flipAt=t+.15+.25*r();}
  }
  log.push({i,x,first:p.choice,t,fIn:p.fIn,fOut:p.fOut});
  plans.set(i,p);
 }
 function target(g){
  const t=g.t,l=g.endpoints[0],me=g.endpoints[1];
  for(let i=0;i<eventList.length;i++){
   const e=eventList[i];if(e[0]>t)break;
   if(plans.has(i)||t>e[0]+e[3])continue;
   const late=r()<.025?.25+.3*r():0;                        // now and then it isn't looking
   if(!plans.has(-1-i))plans.set(-1-i,e[0]+mood.react*Math.exp(.3*n())+late);
   if(t>=plans.get(-1-i))notice(e,i,g,t);
  }
  // where it wants to be: a comfortable net-width from the player, or further out only as far as the furthest fish it can see coming and still reach.
  // It looks again every so often, like a person glancing up, rather than tracking every fish exactly.
  if(t>=glanceT||goal===null){
   let far=0;
   for(const f of FISH){if(f.at-f.tr>t)break;const tl=f.at-t;if(tl<.12||tl>mood.reach)continue;const x=f.x+n()*.025;if(x>l&&x>far&&Math.abs(x-me)/SWIM_SPEED<tl)far=x;}
   goal=far?far+.02+.02*r():null;glanceT=t+.18+.25*r();
  }
  let want=Math.min(right,Math.max(l+mood.width,goal||0)),lo=BANK,hi=right;
  const live=[...plans.values()].filter(p=>typeof p==='object'&&t<p.tA+p.release).sort((a,b)=>a.tA-b.tA);
  for(const p of live){
   if(p.flipAt&&t>=p.flipAt){p.choice=p.flipTo;p.flipAt=0;log.push({i:p.i,flip:p.choice,t});}
   const inn=p.ex-p.eh-SEAL_HALF-p.margin,out=p.ex+p.eh+SEAL_HALF;
   if(p.choice==='clear'&&out>=l-.005&&p.tA-t>.25){p.choice=weigh(p,g,t);log.push({i:p.i,late:p.choice,t});}   // the player moved back across it
   if(p.choice==='in'&&inn<l+SEAL_GAP){p.choice='out';log.push({i:p.i,pushed:1,t});}                         // the player is in the way: it has to go round the far side
   else if(p.choice==='out'&&out+ROOM>right&&inn>=l+SEAL_GAP+.01){p.choice='in';log.push({i:p.i,room:1,t});}   // it was pushed out but there is no room past it, and now there is room inside
   // the next thing to arrive comes first: a later rock only moves it as far as the earlier ones still allow
   if(p.choice==='in'){
    const need=mood.lead+Math.max(0,me-inn)/SWIM_SPEED+.18;
    if((p.tA-t<=need||t>=p.moveAt||me<inn+.08)&&inn>=lo)hi=Math.min(hi,inn);   // already about there: no point swinging out and back
   }else if(p.choice==='out'){const o=Math.min(right,out+SEAL_GAP+.03);if(o<=hi)lo=Math.max(lo,o);}
  }
  return clamp(clamp(want,lo,hi),BANK,right);
 }
 return {target,mood,log,plans};
}
PN.FishNetSim={round,tick,move,swim,rockHits,SEAL_HALF,SEAL_GAP,BANK,ROOM,SWIM_SPEED,eventsAt,LENGTH,partner,layout};
layout(riverSeed);
if(typeof THREE==='undefined'||!PN.Games)return;
const T=THREE,G=PN.Games,K=G.kit,W=PN.World,U=PN.U,A=PN.Audio,tr=PN.L||((x)=>x);
const LINE_Z=3.2, TOP_Z=-5.25, WATER=0x2f93b4, SKY=0xbfe3f0;
const help='Spread the net for fish. Steer round the rocks and logs.';
let buddy,view,g,seals,holders,netLine,segments,floats,netSheet,netGeo,meshes,mat,shapes,bands,net,alone,going,life,gl,keys,drags,wait,sendTimer,lastHint,displayT,didEnd;
let sealHolders,fishMeshes,foam,rings,waterMap,sealRings,fishTpl,lastFish,lastClears,lastCrash,clock,guestLook,preFrac,topZ;
function waterTexture(){
 const t=U.tex(256,256,(c,w,h)=>{
  const r=U.rng(4471);
  c.fillStyle='#3f93b3';c.fillRect(0,0,w,h);
  for(let i=0;i<26;i++){                      // soft deeper and lighter patches
   const x=r()*w,y=r()*h,rad=20+r()*50;
   for(const dx of [-w,0,w])for(const dy of [-h,0,h]){
    const gr=c.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,rad);
    gr.addColorStop(0,i%2?'rgba(24,96,128,0.26)':'rgba(130,200,214,0.22)');gr.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=gr;c.fillRect(x+dx-rad,y+dy-rad,rad*2,rad*2);
   }
  }
  for(let i=0;i<38;i++){                      // glints along the flow
   const x=r()*w,y=r()*h,len=8+r()*20,bend=(r()-.5)*8;
   c.strokeStyle=i%5?'rgba(214,240,240,0.2)':'rgba(255,255,255,0.4)';c.lineWidth=1+r()*2;c.lineCap='round';
   for(const dx of [-w,0,w])for(const dy of [-h,0,h]){c.beginPath();c.moveTo(x+dx,y+dy);c.quadraticCurveTo(x+dx+bend,y+dy+len/2,x+dx,y+dy+len);c.stroke();}
  }
 });
 t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(26,26);return t;
}
const rand=(seed)=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};};
const mesh=(geo,material,x,y,z,sx,sy,sz,parent)=>{
 const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);if(parent)parent.add(m);return m;
};
/* A snowy rock: a grey lump with a white cap. Walls are built from rows of these. */
function rock(parent,x,z,r,seed,inWater){
 const grp=new T.Group(),o=rand(seed),base=mat.rocks[(o()*3)|0];
 mesh(shapes.sphere,base,0,r*.42,0,r*(.95+o()*.2),r*.78,r*(1+o()*.2),grp);
 mesh(shapes.sphere,base,r*.4,r*.28,r*.25,r*.55,r*.45,r*.5,grp);
 mesh(shapes.sphere,mat.snow,0,r*.74,0,r*.8,r*.34,r*.78,grp);
 if(inWater){const ring=mesh(shapes.ring,mat.foam,0,.04,0,r*2.5,r*2.5,1,grp);ring.rotation.x=-Math.PI/2;}
 grp.position.set(x,0,z);grp.rotation.y=o()*6.28;parent.add(grp);return grp;
}
function sealFor(who){
 const st=G.state||PN.Game.state;
 let look,stage,wear=null,grow=1;
 if(who==='me'){look=st.appearance;stage=st.stage;wear=st.wearing;grow=PN.Game.seal?PN.Game.seal.grow:1;}
 else if(who&&who.appearance){look=who.appearance;stage=clamp(who.stage|0,0,2);wear=who.wearing;}
 else{look={coat:st.appearance&&st.appearance.coat==='silver'?'brown':'silver',belly:'pearl',marking:'charcoal'};stage=2;}
 const s=new PN.Seal({stage,appearance:look});
 s.freeY=true;if(s.shadow)s.shadow.visible=false;s.grow=grow;s.applyScale();
 if(wear)['head','neck','face','back'].forEach(slot=>{const id=wear[slot];if(id&&PN.items[id])try{s.setWear(slot,id);}catch(e){}});
 return s;
}
/* A wooden canoe for one seal: an open hull pointed at both ends, a rim, two seats and a paddle. */
function canoeMesh(){
 const g=new T.Group(),LEN=2.1,BW=.5,DEP=.3;
 const hull=(back)=>{
  const geo=new T.SphereGeometry(1,28,12,0,Math.PI*2,Math.PI/2,Math.PI/2);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),az=Math.abs(z);
   const f=1-.78*Math.pow(az,2.2);
   pos.setXYZ(i,x*BW*f,y*DEP+.1*Math.pow(az,3),z*LEN/2);
  }
  geo.computeVertexNormals();
  return new T.Mesh(geo,new T.MeshStandardMaterial({color:back?0xe9c18a:0xb97a46,roughness:.6,side:back?T.BackSide:T.FrontSide}));
 };
 g.add(hull(false),hull(true));
 const dark=new T.MeshStandardMaterial({color:0x7a4a2c,roughness:.6}),light=new T.MeshStandardMaterial({color:0xe7bd86,roughness:.7});
 for(const side of [-1,1]){
  const pts=[];for(let i=0;i<=20;i++){const u=-.97+1.94*i/20,f=1-.78*Math.pow(Math.abs(u),2.2);pts.push(new T.Vector3(side*BW*f,.1*Math.pow(Math.abs(u),3)+.01,u*LEN/2));}
  g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),40,.03,6,false),dark));
 }
 for(const z of [.55,-.6])g.add(mesh(shapes.box,light,0,-.06,z,BW*1.6,.04,.2));
 for(const end of [-1,1])mesh(shapes.box,dark,0,.13,end*(LEN/2-.02),.05,.16,.06,g).rotation.x=end*-.35;
 const paddle=new T.Group();paddle.position.set(BW*.95,.32,.05);
 mesh(shapes.box,dark,0,-.3,0,.03,.8,.03,paddle);mesh(shapes.box,light,0,-.72,0,.12,.28,.03,paddle);
 g.add(paddle);g.userData.paddle=paddle;
 return g;
}
function seat(i,who){
 if(seals[i]){sealHolders[i].remove(seals[i].g);seals[i].dispose();}
 const s=seals[i]=sealFor(who);
 sealHolders[i].add(s.g);sealHolders[i].scale.setScalar(.6/s.size);
 s.place(0,0,0,Math.PI);
}
function build(){
 const scene=new T.Scene();scene.background=G.kit3d&&G.kit3d.sky?G.kit3d.sky('#9fcbe4','#eef5f8'):new T.Color(SKY);scene.fog=new T.Fog(0xeef5f8,24,90);
 const camera=new T.PerspectiveCamera(50,1,.1,300);   // the same low look ahead as Seal Canoe (elevation 0.6, set every frame by viewFrame)
 scene.add(new T.HemisphereLight(0xf2faff,0x5a93ad,1.3));
 const light=new T.DirectionalLight(0xfff0d8,1.25);light.position.set(-5,9,6);scene.add(light);
 view={scene,camera};
 shapes={box:new T.BoxGeometry(1,1,1),sphere:new T.SphereGeometry(1,12,9),ring:new T.RingGeometry(.5,.62,28)};
 const m=(color,o)=>new T.MeshStandardMaterial(Object.assign({color,roughness:.85},o||{}));
 waterMap=waterTexture();
 mat={water:m(0xffffff,{roughness:.4,map:waterMap}),rocks:[m(0x7d8d99,{roughness:1}),m(0x8fa0ab,{roughness:1}),m(0x6c7d89,{roughness:1})],rock:m(0x8696a2,{roughness:1}),log:m(0x6b4a2c,{roughness:1}),logEnd:m(0xd8b98a,{roughness:1}),snow:m(0xf6fafc,{roughness:1}),ice:m(0xdcecf3,{roughness:.5}),shore:m(0xeef4f7,{roughness:1}),
  ledge:m(0xbfdce8,{roughness:.6}),foam:new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.35}),rope:m(0xf2dcae),float:m(0xff7a3d,{roughness:.5}),
  ring:new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false})};
 const water=new T.Mesh(new T.PlaneGeometry(220,220),mat.water);water.rotation.x=-Math.PI/2;scene.add(water);
 /* the shores: banks left and right, an ice shelf below the seals and a far shore above, with spruces and rocks */
 const o=rand(7);
 const shore=(x0,x1,z0,z1,h)=>{const w=x1-x0,d=z1-z0;mesh(shapes.box,mat.shore,(x0+x1)/2,h/2-.3,(z0+z1)/2,w,h+.6,d,scene);};
 shore(6.1,60,-90,60,.5);shore(-60,-6.1,-90,60,.5);                     // left and right banks
 shore(-60,60,-90,-24,.7);                                               // the far shore
 mesh(shapes.box,mat.ledge,6.15,.14,-8,.3,.5,160,scene);mesh(shapes.box,mat.ledge,-6.15,.14,-8,.3,.5,160,scene);
 mesh(shapes.box,mat.ledge,0,.2,-23.8,130,.6,.3,scene);
 const tree=(x,z)=>{const h=1.7+o()*1.3,t=PN.Props.spruce(h,.5+o()*.2,true);t.position.set(x,.2,z);t.rotation.y=o()*6;scene.add(t);};
 const tuck=(x,z)=>rock(scene,x,z,.4+o()*.5,(x*31+z*17)|0);
 for(let z=-22;z<14;z+=2.1+o()){tree(6.9+o()*3.5,z);tree(-6.9-o()*3.5,z);if(o()<.6)tuck(6.7+o()*1.6,z+1);if(o()<.6)tuck(-6.7-o()*1.6,z+1);}
 for(let x=-16;x<16;x+=2.6+o()){tree(x+o(),-25.5-o()*3);}
 for(let i=0;i<7;i++){const hill=mesh(shapes.sphere,mat.snow,-24+i*8+o()*3,-1,-34-o()*6,7+o()*4,3+o()*2,5,scene);hill.rotation.y=o();}
 /* a sloping icy edge to each bank, and reeds along the water */
 for(const sd of [-1,1]){const slope=mesh(shapes.box,mat.ledge,sd*6.45,.1,-8,1.1,.1,160,scene);slope.rotation.z=sd*-.22;}
 const reedMat=new T.MeshStandardMaterial({color:0x9a8b5a,roughness:1});
 for(let z=-30;z<9;z+=1.3+o()*1.4)for(const sd of [-1,1]){const clump=new T.Group();for(let k=0;k<4;k++){const h=.5+o()*.5;mesh(shapes.box,reedMat,(o()-.5)*.35,h/2,(o()-.5)*.3,.035,h,.035,clump).rotation.z=(o()-.5)*.4;}clump.position.set(sd*(5.7+o()*.3),0,z);scene.add(clump);}
 /* a pale rim of froth where the water meets each bank */
 mesh(shapes.box,mat.foam,6.0,.03,-8,.18,.02,160,scene);mesh(shapes.box,mat.foam,-6.0,.03,-8,.18,.02,160,scene);
 bands=new T.Group();scene.add(bands);meshes=new Map();fishMeshes=new Map();
 /* the seals are the real seals; the net is a rope with floats and a sheet of netting behind it */
 seals=[];sealHolders=[];
 holders=[0,1].map((i)=>{const h=new T.Group(),sh=new T.Group();sh.position.set(0,-.02,.04);h.add(canoeMesh(),sh);sealHolders.push(sh);scene.add(h);return h;});
 netLine=new T.MeshStandardMaterial({color:0xf2dcae,emissive:0x2a2012,roughness:.8});
 segments=Array.from({length:10},()=>mesh(shapes.box,netLine,0,.2,0,1,.06,.06,scene));
 floats=Array.from({length:11},()=>mesh(shapes.sphere,mat.float,0,.2,0,.1,.1,.1,scene));
 const cv=document.createElement('canvas');cv.width=cv.height=64;const cx=cv.getContext('2d');cx.strokeStyle='rgba(255,255,255,.9)';cx.lineWidth=3;
 cx.beginPath();for(let i=0;i<=64;i+=16){cx.moveTo(i,0);cx.lineTo(i,64);cx.moveTo(0,i);cx.lineTo(64,i);}cx.stroke();
 const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;
 netGeo=new T.BufferGeometry();netGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(22*3),3));
 const uv=new Float32Array(22*2),idx=[];
 for(let i=0;i<11;i++){uv.set([i*.5,0,i*.5,1],i*4);if(i<10){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}}
 netGeo.setAttribute('uv',new T.BufferAttribute(uv,2));netGeo.setIndex(idx);
 netSheet=new T.Mesh(netGeo,new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.75,side:T.DoubleSide,depthWrite:false}));netSheet.frustumCulled=false;scene.add(netSheet);
 sealRings=[0,1].map(()=>{const r=new T.Mesh(shapes.ring,mat.ring.clone());r.rotation.x=-Math.PI/2;r.material.opacity=.4;scene.add(r);return r;});
 rings=Array.from({length:6},()=>{const r=new T.Mesh(shapes.ring,mat.ring.clone());r.rotation.x=-Math.PI/2;r.visible=false;r.userData={age:9};scene.add(r);return r;});
 fishTpl=['ahven','kuha','hauki'].map(id=>{const it=PN.items[id]||PN.items.ahven;const f=PN.Props.fish(it.look,true);f.scale.setScalar(.7);f.rotation.x=1.05;const w=U.group(f);w.rotation.y=-Math.PI/2;return U.group(w);});
}
const splash=(x,z,col)=>{
 const r=rings.find(q=>q.userData.age>=1)||rings[0];r.position.set(x,.06,z);r.userData.age=0;r.userData.col=col||0xffffff;r.material.color.setHex(r.userData.col);r.visible=true;
};
function eventMesh(e){
 const root=new T.Group(),o=rand(e.i*131+11),R=e.half*12*1.2;
 if(e.log){   // a floating log: long, low and brown, with pale cut ends and a ring of froth
  const L=e.half*12,lg=mesh(shapes.sphere,mat.log,atX(e.x),.1,0,L*1.05,.3,.36,root);lg.rotation.y=(o()-.5)*.35;
  mesh(shapes.sphere,mat.logEnd,atX(e.x)-L*.98,.1,0,.1,.26,.3,root);mesh(shapes.sphere,mat.logEnd,atX(e.x)+L*.98,.1,0,.1,.26,.3,root);
  mesh(shapes.ring,mat.foam,atX(e.x),.05,0,L*1.7,1,L*1.7,root).rotation.x=-Math.PI/2;
 }else rock(root,atX(e.x),0,R,(e.i*97)|0,true);
 if(R>.62&&!e.log){rock(root,atX(e.x)-R*.75,-.3,R*.55,(e.i*97+1)|0,true);rock(root,atX(e.x)+R*.7,.25,R*.5,(e.i*97+2)|0,true);}
 bands.add(root);meshes.set(e.i,root);return root;
}
/* World z of the water at the top of the screen, so objects slide in from the edge instead of appearing in mid-water. */
const _v=new T.Vector3(),_d=new T.Vector3(),_w=new T.Vector3();
function groundZ(ny){
 const c=view.camera;c.updateMatrixWorld(true);_v.set(0,ny,.5).unproject(c);_d.copy(_v).sub(c.position).normalize();
 if(_d.y>-.03)return -30;   // the top of the screen is above the horizon
 return Math.max(-30,c.position.z+_d.z*(-c.position.y/_d.y));
}
const visEvents=(t)=>eventList.flatMap(([at,type,x,dur,half,log],i)=>t>=at-dur*preFrac&&t<at+dur+tail()?[{at,type,x,dur,half,log,i,scored:t>=at+dur}]:[]);
let wentFull=false;
const landscape=()=>window.innerWidth>=window.innerHeight;
const visible=()=>!document.hidden&&landscape();   // the game is landscape only: held upright it pauses and asks for the phone to be turned
function viewFrame(t,ends){
 const a=gl.clientWidth/Math.max(1,gl.clientHeight);
 const c=view.camera,hh=G.kit3d.lens(view);   // Seal Canoe's camera: elevation 0.6 rad, looking 4.6 ahead of the seals, backed off until the whole field fits across
 const D=clamp(6.2/Math.tan(hh),7.5,13);
 c.position.set(0,D*Math.sin(.6),LINE_Z+D*Math.cos(.6));c.lookAt(0,0,LINE_Z-4.6);c.updateMatrixWorld(true);
 view.scene.fog.near=D+6;view.scene.fog.far=D+40;   // things come in out of the haze instead of popping up
 { const v=_w.set(0,0,LINE_Z).applyMatrix4(c.matrixWorldInverse);view.xScale=-v.z*Math.tan(hh); }   // half the width of the screen, in field units, at the seals
 topZ=groundZ(1);preFrac=Math.max(0,(TOP_Z-(topZ-1.8))/(LINE_Z-TOP_Z));
 const l=atX(ends[0]),r=atX(ends[1]);
 seals.forEach((o,i)=>{
  const h=holders[i];h.position.set(atX(ends[i]),.02+Math.sin(clock*3.2+i*2)*.025,LINE_Z);
  h.rotation.z=Math.sin(clock*2.1+i)*.03;
  const pd=h.children[0].userData.paddle;if(pd){pd.rotation.x=Math.sin(clock*4+i*1.7)*.5;pd.rotation.z=(i?-.3:.3);}
  const sr=sealRings[i],k=(clock*.9+i*.5)%1;sr.position.set(atX(ends[i]),.05,LINE_Z);sr.scale.setScalar(1.4+k*1.4);sr.material.opacity=.38*(1-k);
 });
 for(let i=0;i<segments.length;i++){
  const a=i/segments.length,b=(i+1)/segments.length;
  const za=LINE_Z+.30*4*a*(1-a),zb=LINE_Z+.30*4*b*(1-b),dx=(r-l)*(b-a);
  const part=segments[i];part.position.set(l+(r-l)*(a+b)/2,.2,(za+zb)/2);
  part.scale.x=Math.hypot(dx,zb-za)+.015;part.rotation.y=-Math.atan2(zb-za,dx);
 }
 const pos=netGeo.attributes.position;
 for(let i=0;i<=10;i++){
  const a=i/10,z=LINE_Z+.30*4*a*(1-a),x=l+(r-l)*a;
  floats[i].position.set(x,.2,z);
  pos.setXYZ(i*2,x,.07,z);pos.setXYZ(i*2+1,x,.07,z-.95);
 }
 pos.needsUpdate=true;
 const uv=netGeo.attributes.uv,rep=Math.max(1,Math.abs(r-l)/.6);for(let i=0;i<=10;i++){uv.setXY(i*2,i/10*rep,0);uv.setXY(i*2+1,i/10*rep,1.6);}uv.needsUpdate=true;
 netLine.color.setHex(g.crash?0xff889c:0xf2dcae);
 const live=new Set();
 for(const e of visEvents(t)){
  const node=meshes.get(e.i)||eventMesh(e);live.add(e.i);
  node.position.set(0,0,TOP_Z+(LINE_Z-TOP_Z)*(t-e.at)/e.dur);
 }
 for(const [i,node] of meshes){if(!live.has(i)){bands.remove(node);meshes.delete(i);}}
 /* the fish: each swims down on its own, and dives under the net as it arrives */
 const fishLive=new Set();
 for(let k=0;k<FISH.length;k++){
  const f=FISH[k],p=1+(t-f.at)/f.tr;
  if(p<-preFrac-.05||t>f.at+.4)continue;
  fishLive.add(k);let m=fishMeshes.get(k);
  if(!m){m=fishTpl[k%fishTpl.length].clone(true);m.userData.ph=k*1.7;bands.add(m);fishMeshes.set(k,m);}
  const sink=p>1?Math.max(0,1-(p-1)*f.tr/.3):1;
  m.visible=sink>0;m.position.set(atX(f.x),.16-(1-sink)*.25,TOP_Z+(LINE_Z-TOP_Z)*p);m.scale.setScalar(sink);m.rotation.y=Math.sin(clock*7+m.userData.ph)*.22;
 }
 for(const [k,m] of fishMeshes){if(!fishLive.has(k)){bands.remove(m);fishMeshes.delete(k);}}
 waterMap.offset.y=(t*.6)%1;   // the water slides past at the speed the rocks come
 for(const q of rings){if(q.userData.age<1){q.userData.age+=.04;const k=q.userData.age;q.scale.setScalar(.6+k*1.6);q.material.opacity=.55*(1-k);if(k>=1)q.visible=false;}}
}
let turnCard;
function turnPrompt(show){
 if(!turnCard){
  turnCard=document.createElement('div');
  turnCard.style.cssText='position:fixed;inset:0;z-index:30;pointer-events:none;display:none;align-items:center;justify-content:center;background:rgba(10,39,57,.9);color:#fff;text-align:center;padding:24px;font:700 22px/1.3 "DynaPuff",system-ui,sans-serif';
  turnCard.innerHTML='<div><div style="font-size:64px;line-height:1;margin-bottom:12px">\u21BB</div><div></div></div>';
  document.body.appendChild(turnCard);
 }
 turnCard.lastChild.lastChild.textContent=tr('Turn your phone sideways to play Fish Net Frenzy.');
 turnCard.style.display=show?'flex':'none';
}
const say=(s)=>{const m=/^\+(\d+) fish$/.exec(s);return m?tr('+{0} fish',m[1]):tr(s);};
const text=(s)=>{if(lastHint!==s){lastHint=s;K.hint(say(s));}};
const clear=()=>{keys.clear();drags.clear();};
function xAt(event){
 const r=gl.getBoundingClientRect(),f=(event.clientX-r.left)/Math.max(1,r.width);
 return clamp((2*f-1)*view.xScale/12+.5,BANK,1-BANK);
}
function install(){
 const on=(target,n,fn)=>target.addEventListener(n,fn,{signal:life.signal});
 on(gl,'pointerdown',e=>{
  if(!going||didEnd||!visible())return;
  const want=xAt(e),taken=new Set([...drags.values()].map(d=>d.side));
  const allowed=net?[net.side]:alone?[0]:[0,1];
  const side=allowed.filter(i=>!taken.has(i)).sort((a,b)=>Math.abs(g.endpoints[a]-want)-Math.abs(g.endpoints[b]-want))[0];
  if(side===undefined)return;
  drags.set(e.pointerId,{side,x:want});
 });
 on(gl,'pointermove',e=>{const d=drags.get(e.pointerId);if(d&&going&&!didEnd&&visible())d.x=xAt(e);});
 for(const n of ['pointerup','pointercancel','lostpointercapture'])on(gl,n,e=>drags.delete(e.pointerId));
 on(window,'keydown',e=>{
  const k=e.key.length===1?e.key.toLowerCase():e.key;
  if(going&&!didEnd&&visible()&&['a','d','ArrowLeft','ArrowRight'].includes(k)){keys.add(k);e.preventDefault();}
 });
 on(window,'keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
 on(window,'blur',clear);on(document,'visibilitychange',()=>{clear();if(going)snapshot(visible());});
 const resize=()=>{clear();if(W.resize)W.resize();};
 on(window,'resize',resize);
 if(window.visualViewport)on(window.visualViewport,'resize',resize);
}
const axis=(l,r)=>(keys.has(r)?1:0)-(keys.has(l)?1:0);
function steer(dt){
 const lv=axis('a','d'),rv=axis('ArrowLeft','ArrowRight'),speed=.56*dt;
 const targets=[null,null];
 for(const d of drags.values())targets[d.side]=d.x;
 const steerSeal=(side,key)=>{
  const target=targets[side];
  if(target!==null)swim(g,side,target,dt);
  else if(key)move(g,side,g.endpoints[side]+speed*key);
 };
 if(net)steerSeal(net.side,lv||rv);
 else{
  steerSeal(0,lv||(alone?rv:0));
  if(alone){if(!buddy)buddy=PN.FishNetSim.partner((Math.random()*4294967296)>>>0);swim(g,1,buddy.target(g),dt);}   // the other seal plays for itself
  else steerSeal(1,rv);
 }
}
function snapshot(ready){
 if(!G.net||!net)return;
 if(net.side===0)G.net.send('fn',{type:'snap',ready,t:g.t,p:g.endpoints.slice(),s:g.fish,lx:g.lastX,c:g.clears,f:g.feedback,flash:g.flash,crash:g.crash});
 else G.net.send('fn',{type:'pos',ready,x:g.endpoints[1]});
}
function receive(m){
 if(!net)return;
 if(m.kind==='cogone'){
  if(net.side===1){g.next=eventList.filter(e=>e[0]<=g.t).length;g.events=eventsAt(g.t);}
  net=null;alone=true;clear();return;
 }
 if(m.kind!=='fn'||typeof m.ready!=='boolean')return;
 if(net.side===0&&m.type==='pos'&&Number.isFinite(m.x)){
  net.ready=m.ready;net.x=clamp(m.x,BANK,1-BANK);
 }else if(net.side===1&&m.type==='snap'&&Number.isFinite(m.t)&&m.t>=g.t&&Array.isArray(m.p)&&m.p.length===2&&m.p.every(Number.isFinite)){
  net.ready=m.ready;
  g.t=clamp(m.t,0,LENGTH);g.fish=clamp(m.s|0,0,MAX_FISH);if(Number.isFinite(m.lx))g.lastX=clamp(m.lx,0,1);g.clears=clamp(m.c|0,0,ROCKS);
  g.crash=m.crash==='hit'?'hit':'';
  g.feedback=typeof m.f==='string'?m.f.slice(0,40):'';g.flash=Number.isFinite(m.flash)?clamp(m.flash,0,1.25):0;
  g.endpoints[0]=clamp(m.p[0],BANK,1-BANK-SEAL_GAP);move(g,1,g.endpoints[1]);
  if(!drags.size&&!axis('a','d')&&!axis('ArrowLeft','ArrowRight'))move(g,1,m.p[1]);
  displayT=Math.max(displayT,g.t);
 }
}
G.ext.fishnet={
 label:'label|Fish',label2:'Time',hint:help,
 view:()=>view,
 start(){
  if(!view)build();const vs=G.versusInfo();
  PN.FishNetSim.layout(vs&&vs.seed?vs.seed>>>0:(Math.random()*4294967296)>>>0);   // a new river each round; online both phones get the shared seed
  g=round();
  net=vs?.coop?{side:vs.me?1:0,ready:true,x:.71}:null;
  alone=!!G.fishnetSolo;G.fishnetSolo=false;buddy=null;G.lastCo=null;going=false;didEnd=false;
  gl=document.getElementById('gl');life=new AbortController();keys=new Set();drags=new Map();sendTimer=0;displayT=0;lastHint='';wait=null;
  // turn the phone sideways by itself: Android needs fullscreen before it allows a lock (the tap that started the game counts as the gesture);
  // iPhone Safari allows neither, so the turn prompt stays as the fallback
  const lock=()=>{try{if(screen.orientation&&screen.orientation.lock)screen.orientation.lock('landscape').catch(()=>{});}catch(e){}};
  try{const de=document.documentElement;if(!document.fullscreenElement&&de.requestFullscreen){wentFull=true;de.requestFullscreen({navigationUI:'hide'}).then(lock,()=>{wentFull=false;lock();});}else lock();}catch(e){lock();}   // works in an installed app; elsewhere the turn prompt does the job
  clock=0;lastFish=0;lastClears=0;lastCrash='';preFrac=0;topZ=-9;
  const me=net?net.side:0,friend=vs&&vs.friend?vs.friend:null;
  seat(me,'me');seat(1-me,friend);
  install();K.time(LENGTH);viewFrame(0,g.endpoints);
 },
 go(){going=true;if(!net)K.beat('start');},
 peek:()=>!g?null:({xs:view.xScale,t:g.t,ends:g.endpoints.slice(),fish:g.fish,clears:g.clears,crash:g.crash,going,didEnd,mate:buddy}),   // for the test bots (mate: the solo partner's plans)
 pointer(){}, // main canvas keeps its usual pointer capture; this game needs the original pointer IDs
 remote:receive,
 solo:()=>!!alone&&!net,   // the tutorial's rock tip changes when the other seal plays for itself
 update(dt,playing){
  const ready=visible();
  turnPrompt(!landscape()&&!didEnd);
  if(!ready)clear();
  const canPlay=ready&&(!net||net.ready);
  if(going&&(playing||didEnd)){
   if(playing&&canPlay&&!didEnd){
    steer(dt);
    if(!net||net.side===0){
     if(net)move(g,1,net.x);
     tick(g,Math.min(dt,.05));
    }else displayT=Math.min(g.t+.09,displayT+dt);
   }
   sendTimer-=dt;
   if(net&&(sendTimer<=0||wait!==ready||(playing&&g.t>=LENGTH))){snapshot(ready);sendTimer=.065;wait=ready;}
   K.score(g.fish,true);K.time(Math.ceil(LENGTH-g.t));
   if(playing&&(g.crash||g.t>=LENGTH)){didEnd=true;clear();displayT=g.t;K.over(g.crash?say(g.feedback):tr('Time is up!'));}
   if(net&&!net.ready)text('Waiting for your friend to return.');
   else if(g.flash>.55)text(g.feedback);
   else{
    const e=eventsAt(g.t).find(x=>!x.scored);
    text(e?.type==='rock'?(e.log?'Steer round the log!':'Steer round the rock!'):help);
   }
  }
  clock+=Math.min(dt,.05);
  seals.forEach(o=>{try{o.update(Math.min(dt,.05),clock,null);}catch(e){}});
  if(going&&!didEnd){
   const mid=atX((g.endpoints[0]+g.endpoints[1])/2);
   if(g.fish>lastFish){splash(atX(g.lastX),LINE_Z+.1,0xfff2b0);A.play('pop');if(lastFish===0)K.beat('fish');}
   if(g.clears>lastClears){splash(mid,LINE_Z+.1,0xb7ffdf);A.play('chirp');if(lastClears===0)K.beat('gap');}
   if(g.crash&&!lastCrash){splash(mid,LINE_Z,0xff889c);A.play('nope');}
   if(!g.crash&&playing&&canPlay){const e=eventsAt(g.t).find(x=>!x.scored&&x.type==='rock');if(e&&e.at+.3<=g.t)K.beat('rock');}
  }
  lastFish=g.fish;lastClears=g.clears;lastCrash=g.crash;
  viewFrame(net?.side===1?displayT:g.t,g.endpoints);
 },
 stop(){
  if(life)life.abort();clear();going=false;net=null;turnPrompt(false);try{if(screen.orientation&&screen.orientation.unlock)screen.orientation.unlock();}catch(e){}try{if(wentFull&&document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});}catch(e){}wentFull=false;for(const node of meshes.values())bands.remove(node);meshes.clear();for(const m of fishMeshes.values())bands.remove(m);fishMeshes.clear();
  seals.forEach((o,i)=>{if(o){sealHolders[i].remove(o.g);o.dispose();}});seals=[];
 }
};
})(typeof window!=='undefined'?(window.PN=window.PN||{}):module.exports);
