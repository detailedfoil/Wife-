/* Fish Net Frenzy: a dev-only 3D playtest. Rules also run in Node for tests. */
(function(PN) {
'use strict';
const LENGTH=45, LINE=.72, BANK=.04, SEAL_GAP=.065;
// Each wall lists its openings as [centre, half-width].
const wallPatterns=[
 [[.20,.074],[.48,.054],[.77,.076]],
 [[.24,.077],[.68,.052]],
 [[.16,.052],[.44,.078],[.79,.066]],
 [[.32,.051],[.72,.078]],
 [[.19,.071],[.47,.066],[.82,.051]],
 [[.25,.052],[.67,.073]],
 [[.17,.071],[.49,.051],[.82,.068]],
 [[.29,.074],[.75,.05]],
 [[.13,.05],[.43,.071],[.74,.068]],
 [[.27,.05],[.70,.073]],
 [[.21,.066],[.53,.049],[.81,.068]],
 [[.18,.068],[.48,.066],[.81,.049]],
];
const fishCenters=[.25,.73,.64,.27,.76,.25,.71,.73,.27,.64,.23,.70];
const eventList=fishCenters.flatMap((x,i)=>{
 const at=1+i*3.49;
 return [[at,'fish',x,1.60-i*.058,.077],[at+1.72,'rock',null,1.45-i*.044,null,wallPatterns[i].map(([x,half])=>[x,Math.min(.105,half*1.32)])]];
});
const FISH_OFFSETS=[-1,-.72,-.44,-.16,.13,.41,.69,1];
const ROCKS=eventList.filter(e=>e[1]==='rock').length;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const gapFits=(l,r,center,half=.14)=>l>=center-half&&r<=center+half;
const matchingGap=(l,r,gaps)=>gaps.findIndex(([x,half])=>gapFits(l,r,x,half));
const gapAt=(x,gaps)=>gaps.findIndex(([center,half])=>gapFits(x,x,center,half));
const catchCount=(l,r,center,half)=>FISH_OFFSETS.filter(dx=>center+dx*half>=l-.006&&center+dx*half<=r+.006).length;
function round(){return {t:0,fish:0,crash:'',clears:0,next:0,events:[],endpoints:[.29,.71],feedback:'',flash:0};}
function tick(g,dt){
 if(g.crash)return true;
 g.t=Math.min(LENGTH,g.t+dt);g.flash=Math.max(0,g.flash-dt);
 while(g.next<eventList.length&&eventList[g.next][0]<=g.t){const [at,type,x,dur,half,gaps]=eventList[g.next++];g.events.push({at,type,x,dur,half,gaps,scored:false});}
 for(const e of g.events){
  if(!e.scored&&g.t>=e.at+e.dur){
   e.scored=true;const [l,r]=g.endpoints;
   if(e.type==='fish'){const n=catchCount(l,r,e.x,e.half);g.fish+=n;g.feedback=n?('+'+n+' fish') :'Missed that shoal!';}
   else{
    const chosen=matchingGap(l,r,e.gaps);
    if(chosen!==-1){g.clears++;g.feedback='Clean through!';}
    else{
     const left=gapAt(l,e.gaps),right=gapAt(r,e.gaps);
     g.crash=left>=0&&right>=0?'split':'hit';
     g.feedback=g.crash==='split'?'Split gaps! Net snagged.':'Hit the wall!';
     g.t=e.at+e.dur;g.flash=1.25;return true;
    }
   }
   g.flash=1.25;
  }
 }
 g.events=g.events.filter(e=>g.t<e.at+e.dur+.75);
 return g.t>=LENGTH;
}
const atX=x=>(x-.5)*12;
function move(g,side,x){
 const [left,right]=g.endpoints;
 g.endpoints[side]=side===0?clamp(x,BANK,right-SEAL_GAP):clamp(x,left+SEAL_GAP,1-BANK);
}
function eventsAt(t){
 return eventList.flatMap(([at,type,x,dur,half,gaps],i)=>t>=at&&t<at+dur+.75?[{at,type,x,dur,half,gaps,i,scored:t>=at+dur}]:[]);
}
PN.FishNetSim={round,tick,move,matchingGap,eventsAt,eventList,LENGTH,ROCKS};
if(typeof THREE==='undefined'||!PN.Games)return;
const T=THREE,G=PN.Games,K=G.kit,W=PN.World,U=PN.U,A=PN.Audio,tr=PN.L||((x)=>x);
const CAM_H=9, CAM_D=10.7, SIN=CAM_H/Math.hypot(CAM_H,CAM_D);   // the camera looks down at 40 degrees
const LINE_Z=3.2, TOP_Z=-5.25, WATER=0x2f93b4, SKY=0xbfe3f0;
const help='Spread for fish. Both seals through the same gap.';
let view,g,seals,holders,netLine,segments,floats,netSheet,netGeo,meshes,mat,shapes,bands,net,alone,going,life,gl,keys,drags,wait,sendTimer,lastHint,displayT,didEnd;
let foam,rings,fishTpl,lastFish,lastClears,lastCrash,clock,guestLook,preFrac,topZ;
const rand=(seed)=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};};
const mesh=(geo,material,x,y,z,sx,sy,sz,parent)=>{
 const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);if(parent)parent.add(m);return m;
};
/* A snowy rock: a grey lump with a white cap. Walls are built from rows of these. */
function rock(parent,x,z,r,seed){
 const grp=new T.Group(),o=rand(seed);
 mesh(shapes.sphere,mat.rock,0,r*.42,0,r*(.95+o()*.2),r*.78,r*(1+o()*.2),grp);
 mesh(shapes.sphere,mat.snow,0,r*.72,0,r*.85,r*.38,r*.82,grp);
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
function seat(i,who){
 if(seals[i]){holders[i].remove(seals[i].g);seals[i].dispose();}
 const s=seals[i]=sealFor(who);
 holders[i].add(s.g);holders[i].scale.setScalar(.62/s.size);
 s.place(0,0,0,Math.PI);
}
function build(){
 const scene=new T.Scene();scene.background=new T.Color(SKY);scene.fog=new T.Fog(SKY,42,95);
 const camera=new T.OrthographicCamera(-6,6,5,-5,.1,140);
 camera.position.set(0,CAM_H,CAM_D);camera.lookAt(0,0,0);
 scene.add(new T.HemisphereLight(0xeef8ff,0x4d86a0,1.15));
 const light=new T.DirectionalLight(0xffffff,1.0);light.position.set(-4,10,6);scene.add(light);
 view={scene,camera};
 shapes={box:new T.BoxGeometry(1,1,1),sphere:new T.SphereGeometry(1,12,9),ring:new T.RingGeometry(.5,.62,28)};
 const m=(color,o)=>new T.MeshStandardMaterial(Object.assign({color,roughness:.85},o||{}));
 mat={water:m(WATER,{roughness:.35}),rock:m(0x8696a2,{roughness:1}),snow:m(0xf6fafc,{roughness:1}),ice:m(0xdcecf3,{roughness:.5}),shore:m(0xeef4f7,{roughness:1}),
  ledge:m(0xbfdce8,{roughness:.6}),foam:new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.35}),rope:m(0xf2dcae),float:m(0xff7a3d,{roughness:.5}),
  ring:new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false})};
 const water=new T.Mesh(new T.PlaneGeometry(220,220),mat.water);water.rotation.x=-Math.PI/2;scene.add(water);
 /* the shores: banks left and right, an ice shelf below the seals and a far shore above, with spruces and rocks */
 const o=rand(7);
 const shore=(x0,x1,z0,z1,h)=>{const w=x1-x0,d=z1-z0;mesh(shapes.box,mat.shore,(x0+x1)/2,h/2-.3,(z0+z1)/2,w,h+.6,d,scene);};
 shore(6.1,60,-90,60,.5);shore(-60,-6.1,-90,60,.5);                     // left and right banks
 shore(-60,60,5.6,60,.5);shore(-60,60,-90,-24,.7);                       // the near shelf (portrait shows it below the seals) and the far shore
 mesh(shapes.box,mat.ledge,6.15,.14,-8,.3,.5,160,scene);mesh(shapes.box,mat.ledge,-6.15,.14,-8,.3,.5,160,scene);
 mesh(shapes.box,mat.ledge,0,.14,5.65,130,.5,.3,scene);mesh(shapes.box,mat.ledge,0,.2,-23.8,130,.6,.3,scene);
 const tree=(x,z)=>{const h=1.7+o()*1.3,t=PN.Props.spruce(h,.5+o()*.2,true);t.position.set(x,.2,z);t.rotation.y=o()*6;scene.add(t);};
 const tuck=(x,z)=>rock(scene,x,z,.4+o()*.5,(x*31+z*17)|0);
 for(let z=-22;z<14;z+=2.1+o()){tree(6.9+o()*3.5,z);tree(-6.9-o()*3.5,z);if(o()<.6)tuck(6.7+o()*1.6,z+1);if(o()<.6)tuck(-6.7-o()*1.6,z+1);}
 for(let x=-16;x<16;x+=2.6+o()){tree(x+o(),6.4+o()*3);tree(x+o(),-25.5-o()*3);if(o()<.5)tuck(x,6.2+o()*2);}
 for(let i=0;i<7;i++){const hill=mesh(shapes.sphere,mat.snow,-24+i*8+o()*3,-1,-34-o()*6,7+o()*4,3+o()*2,5,scene);hill.rotation.y=o();}
 /* foam streaks that slide down the screen so the water looks like it is moving */
 foam=[];for(let i=0;i<22;i++){const f=mesh(shapes.box,mat.foam,(o()-.5)*24,.015,0,.7+o()*.8,.01,.07,scene);f.userData={z0:o()*40,sp:2.2+o()*1.6};foam.push(f);}
 bands=new T.Group();scene.add(bands);meshes=new Map();
 /* the seals are the real seals; the net is a rope with floats and a sheet of netting behind it */
 seals=[];holders=[0,1].map(()=>{const h=new T.Group();scene.add(h);return h;});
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
 rings=Array.from({length:6},()=>{const r=new T.Mesh(shapes.ring,mat.ring.clone());r.rotation.x=-Math.PI/2;r.visible=false;r.userData={age:9};scene.add(r);return r;});
 fishTpl=['ahven','kuha','hauki'].map(id=>{const it=PN.items[id]||PN.items.ahven;const f=PN.Props.fish(it.look,true);f.scale.setScalar(.4);f.rotation.x=1.05;const w=U.group(f);w.rotation.y=-Math.PI/2;return U.group(w);});
}
const splash=(x,z,col)=>{
 const r=rings.find(q=>q.userData.age>=1)||rings[0];r.position.set(x,.06,z);r.userData.age=0;r.userData.col=col||0xffffff;r.material.color.setHex(r.userData.col);r.visible=true;
};
function eventMesh(e){
 const root=new T.Group();
 if(e.type==='fish'){
  const base=fishTpl[e.i%fishTpl.length],o=rand(e.i*977+3);
  FISH_OFFSETS.forEach((dx,k)=>{const f=base.clone(true);f.position.set(dx*e.half*12,.16,(o()-.5)*.8);f.userData={ph:o()*6.28};root.add(f);});
 }else{
  let previous=0;const o=rand(e.i*131+11);
  const row=(lo,hi,z,r0)=>{
   const w=(hi-lo)*12;if(w<=.05)return;
   const n=Math.max(1,Math.round(w/(r0*1.45)));
   for(let k=0;k<n;k++){rock(root,atX(lo)+(k+.5)*w/n,z+(o()-.5)*.3,Math.min(r0*(.95+o()*.3),Math.max(.3,w/n*.62)),(e.i*97+k)|0);}
  };
  e.gaps.forEach(([x,half])=>{const lo=x-half;row(previous,lo,0,.72);row(previous,lo,-.55,.58);previous=x+half;});
  row(previous,1,0,.72);row(previous,1,-.55,.58);
 }
 bands.add(root);meshes.set(e.i,root);return root;
}
/* World z of the water at the top of the screen, so objects slide in from the edge instead of appearing in mid-water. */
const _v=new T.Vector3(),_d=new T.Vector3();
function groundZ(ny){
 const c=view.camera;c.updateMatrixWorld(true);_v.set(0,ny,-1).unproject(c);c.getWorldDirection(_d);
 return _v.z+_d.z*(-_v.y/_d.y);
}
const visEvents=(t)=>eventList.flatMap(([at,type,x,dur,half,gaps],i)=>t>=at-dur*preFrac&&t<at+dur+.75?[{at,type,x,dur,half,gaps,i,scored:t>=at+dur}]:[]);
const landscape=()=>window.innerWidth>=window.innerHeight;
const visible=()=>!document.hidden&&landscape();   // the game is landscape only: held upright it pauses and asks for the phone to be turned
function viewFrame(t,ends){
 const a=gl.clientWidth/Math.max(1,gl.clientHeight);
 const hw=Math.max(6.35,2.3*a),hh=hw/Math.max(.3,a);   // the whole 12-wide field fills the screen width; the height follows
 const c=view.camera;c.left=-hw;c.right=hw;c.bottom=-hh;c.top=hh;c.updateProjectionMatrix();
 const zc=LINE_Z-.55*hh/SIN;c.position.set(0,CAM_H,zc+CAM_D);c.lookAt(0,0,zc);   // the seals sit about three quarters of the way down
 topZ=groundZ(1);preFrac=Math.max(0,(TOP_Z-(topZ-1.8))/(LINE_Z-TOP_Z));
 const l=atX(ends[0]),r=atX(ends[1]);
 seals.forEach((o,i)=>{
  const h=holders[i];h.position.set(atX(ends[i]),.02+Math.sin(clock*3.2+i*2)*.025,LINE_Z);
  h.rotation.z=Math.sin(clock*2.1+i)*.03;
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
  if(e.scored&&e.type==='fish')continue;
  const node=meshes.get(e.i)||eventMesh(e);live.add(e.i);
  const p=(t-e.at)/e.dur;
  if(e.type==='fish'){
   const dx=e.x+Math.max(0,1-p)*(e.x<.5?.115:-.115);
   node.position.set(atX(dx),0,TOP_Z+(LINE_Z-TOP_Z)*p);
   node.children.forEach((f,k)=>{f.rotation.y=Math.sin(clock*7+f.userData.ph)*.22;f.position.y=.16+Math.sin(clock*4+f.userData.ph)*.03;});
  }else node.position.set(0,0,TOP_Z+(LINE_Z-TOP_Z)*p);
 }
 for(const [i,node] of meshes){if(!live.has(i)){bands.remove(node);meshes.delete(i);}}
 for(const f of foam){f.position.z=((f.userData.z0+t*f.userData.sp)%44)-30;}
 for(const q of rings){if(q.userData.age<1){q.userData.age+=.04;const k=q.userData.age;q.scale.setScalar(.6+k*3.2);q.material.opacity=.55*(1-k);if(k>=1)q.visible=false;}}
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
 return clamp(((2*f-1)*view.camera.right)/12+.5,BANK,1-BANK);
}
function install(){
 const on=(target,n,fn)=>target.addEventListener(n,fn,{signal:life.signal});
 on(gl,'pointerdown',e=>{
  if(!going||didEnd||!visible())return;
  const want=xAt(e),taken=new Set([...drags.values()].map(d=>d.side));
  const allowed=net?[net.side]:alone?[0]:[0,1];
  const side=allowed.filter(i=>!taken.has(i)).sort((a,b)=>Math.abs(g.endpoints[a]-want)-Math.abs(g.endpoints[b]-want))[0];
  if(side===undefined)return;
  drags.set(e.pointerId,{side,x:want});move(g,side,want);
 });
 on(gl,'pointermove',e=>{const d=drags.get(e.pointerId);if(d&&going&&!didEnd&&visible()){d.x=xAt(e);move(g,d.side,d.x);}});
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
 if(net){move(g,net.side,g.endpoints[net.side]+speed*(lv||rv));}
 else{
  move(g,0,g.endpoints[0]+speed*(lv||(alone?rv:0)));
  if(alone){
   const hazard=eventsAt(g.t).find(e=>!e.scored),drag=drags.values().next().value;
   const lead=drag?.x??(g.endpoints[0]+(lv||rv)*.09);
   const target=clamp(lead+(hazard?.type==='rock'?.078:.26),BANK,1-BANK);
   move(g,1,g.endpoints[1]+(target-g.endpoints[1])*Math.min(1,dt*11));
  }else move(g,1,g.endpoints[1]+speed*rv);
 }
 for(const d of drags.values())move(g,d.side,d.x);
}
function snapshot(ready){
 if(!G.net||!net)return;
 if(net.side===0)G.net.send('fn',{type:'snap',ready,t:g.t,p:g.endpoints.slice(),s:g.fish,c:g.clears,f:g.feedback,flash:g.flash,crash:g.crash});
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
  g.t=clamp(m.t,0,LENGTH);g.fish=clamp(m.s|0,0,96);g.clears=clamp(m.c|0,0,ROCKS);
  g.crash=m.crash==='hit'||m.crash==='split'?m.crash:'';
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
  if(!view)build();g=round();const vs=G.versusInfo();
  net=vs?.coop?{side:vs.me?1:0,ready:true,x:.71}:null;
  alone=!!G.fishnetSolo;G.fishnetSolo=false;G.lastCo=null;going=false;didEnd=false;
  gl=document.getElementById('gl');life=new AbortController();keys=new Set();drags=new Map();sendTimer=0;displayT=0;lastHint='';wait=null;
  try{if(screen.orientation&&screen.orientation.lock)screen.orientation.lock('landscape').catch(()=>{});}catch(e){}   // works in an installed app; elsewhere the turn prompt does the job
  clock=0;lastFish=0;lastClears=0;lastCrash='';preFrac=0;topZ=-9;
  const me=net?net.side:0,friend=vs&&vs.friend?vs.friend:null;
  seat(me,'me');seat(1-me,friend);
  install();K.time(LENGTH);viewFrame(0,g.endpoints);
 },
 go(){going=true;if(!net)K.beat('start');},
 peek:()=>!g?null:({t:g.t,ends:g.endpoints.slice(),fish:g.fish,clears:g.clears,crash:g.crash,going,didEnd}),   // for the test bots
 pointer(){}, // main canvas keeps its usual pointer capture; this game needs the original pointer IDs
 remote:receive,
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
   if(playing&&(g.crash||g.t>=LENGTH)){didEnd=true;clear();displayT=g.t;K.over(g.crash?say(g.feedback):tr('{0} of {1} walls cleared',g.clears,ROCKS));}
   if(net&&!net.ready)text('Waiting for your friend to return.');
   else if(g.flash>.55)text(g.feedback);
   else{
    const e=eventsAt(g.t).find(x=>!x.scored);
    text(e?.type==='rock'?'Pick the same gap!':e?.type==='fish'?(e.x<.5?'Shoal on the left':'Shoal on the right'):help);
   }
  }
  clock+=Math.min(dt,.05);
  seals.forEach(o=>{try{o.update(Math.min(dt,.05),clock,null);}catch(e){}});
  if(going&&!didEnd){
   const mid=atX((g.endpoints[0]+g.endpoints[1])/2);
   if(g.fish>lastFish){splash(mid,LINE_Z+.1,0xfff2b0);A.play('pop');if(lastFish===0)K.beat('fish');}
   if(g.clears>lastClears){splash(mid,LINE_Z+.1,0xb7ffdf);A.play('chirp');if(lastClears===0)K.beat('gap');}
   if(g.crash&&!lastCrash){splash(mid,LINE_Z,0xff889c);A.play('nope');}
   if(!g.crash&&playing&&canPlay){const e=eventsAt(g.t).find(x=>!x.scored&&x.type==='rock');if(e&&e.at+.3<=g.t)K.beat('wall');}
  }
  lastFish=g.fish;lastClears=g.clears;lastCrash=g.crash;
  viewFrame(net?.side===1?displayT:g.t,g.endpoints);
 },
 stop(){
  if(life)life.abort();clear();going=false;net=null;turnPrompt(false);try{if(screen.orientation&&screen.orientation.unlock)screen.orientation.unlock();}catch(e){}for(const node of meshes.values())bands.remove(node);meshes.clear();
  seals.forEach((o,i)=>{if(o){holders[i].remove(o.g);o.dispose();}});seals=[];
 }
};
})(typeof window!=='undefined'?(window.PN=window.PN||{}):module.exports);
