/* Fish Net Frenzy: a dev-only 3D playtest. Rules also run in Node for tests. */
(function(PN) {
'use strict';
const LENGTH=45, LINE=.72, BANK=.04, SEAL_GAP=.065, SNAG_COST=6;
// [gap centre, half-width]; labels are assigned in left-to-right order.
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
 return [[at,'fish',x,1.60-i*.058,.077],[at+1.72,'rock',null,1.45-i*.044,null,wallPatterns[i]]];
});
const FISH_OFFSETS=[-1,-.72,-.44,-.16,.13,.41,.69,1];
const ROCKS=eventList.filter(e=>e[1]==='rock').length;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const gapFits=(l,r,center,half=.14)=>l>=center-half&&r<=center+half;
const matchingGap=(l,r,gaps)=>gaps.findIndex(([x,half])=>gapFits(l,r,x,half));
const gapAt=(x,gaps)=>gaps.findIndex(([center,half])=>gapFits(x,x,center,half));
const catchCount=(l,r,center,half)=>FISH_OFFSETS.filter(dx=>center+dx*half>=l-.006&&center+dx*half<=r+.006).length;
function round(){return {t:0,fish:0,lost:0,snags:0,clears:0,next:0,events:[],endpoints:[.29,.71],feedback:'',flash:0};}
function tick(g,dt){
 g.t=Math.min(LENGTH,g.t+dt);g.flash=Math.max(0,g.flash-dt);
 while(g.next<eventList.length&&eventList[g.next][0]<=g.t){const [at,type,x,dur,half,gaps]=eventList[g.next++];g.events.push({at,type,x,dur,half,gaps,scored:false});}
 for(const e of g.events){
  if(!e.scored&&g.t>=e.at+e.dur){
   e.scored=true;const [l,r]=g.endpoints;
   if(e.type==='fish'){const n=catchCount(l,r,e.x,e.half);g.fish+=n;g.feedback=n?('+'+n+' fish') :'Missed that shoal!';}
   else{
    const chosen=matchingGap(l,r,e.gaps);
    if(chosen!==-1){
     g.clears++;g.feedback='Gap '+(chosen+1)+' clear!';
    }else{
     const split=gapAt(l,e.gaps)>=0&&gapAt(r,e.gaps)>=0;
     const loss=Math.min(g.fish,SNAG_COST);g.snags++;g.fish-=loss;g.lost+=loss;
     g.feedback=(split?'Split gaps!':'Net snag!')+(loss?' −'+loss+' fish':'');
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
const T=THREE,G=PN.Games,K=G.kit,W=PN.World,tr=PN.L||((x)=>x);
const LINE_Z=3.2, TOP_Z=-5.25;
const help='Drag a seal. Spread for fish; call the same numbered gap for walls.';
let view,g,seals,netLine,span,meshes,mat,shapes,bands,labels,net,alone,going,life,gl,keys,drags,wait,sendTimer,lastHint,displayT,didEnd;
const box=(x,y,z,sx,sy,sz,material,parent)=>{
 const m=new T.Mesh(shapes.box,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
};
function oval(parent,material,x,y,z,sx,sy,sz){
 const m=new T.Mesh(shapes.sphere,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
}
function build(){
 const scene=new T.Scene();scene.background=new T.Color(0x0a2739);
 const camera=new T.OrthographicCamera(-6,6,5,-5,.1,65);
 camera.position.set(0,14,8);camera.lookAt(0,0,-.4);
 scene.add(new T.HemisphereLight(0xd8f7ff,0x376183,1.1));
 const light=new T.DirectionalLight(0xffffff,1.05);light.position.set(-3,8,5);scene.add(light);
 view={scene,camera};shapes={box:new T.BoxGeometry(1,1,1),sphere:new T.SphereGeometry(1,12,8)};
 const m=color=>new T.MeshStandardMaterial({color,roughness:.85});
 mat={water:m(0x237d9d),line:m(0x76cce0),rock:m(0x547185),edge:m(0x9dd9ed),fish:m(0xffc668),eye:m(0x0c2637),seal:[m(0xc1e5e8),m(0x9db9dd)]};
 box(0,-.4,-.15,12,.65,13,mat.water,scene);box(0,-.058,LINE_Z,12,.05,.045,mat.line,scene);
 bands=new T.Group();scene.add(bands);meshes=new Map();
 seals=mat.seal.map((color)=>{
  const seal=new T.Group();
  oval(seal,color,0,.20,0,.29,.23,.50);oval(seal,color,0,.33,-.36,.255,.235,.26);
  oval(seal,mat.eye,-.098,.445,-.52,.035,.038,.033);oval(seal,mat.eye,.098,.445,-.52,.035,.038,.033);
  oval(seal,color,-.263,.10,.03,.15,.075,.24);oval(seal,color,.263,.10,.03,.15,.075,.24);
  scene.add(seal);return seal;
 });
 span=new Float32Array(3*11);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(span,3));
 netLine=new T.Line(geo,new T.LineBasicMaterial({color:0xb7ffdf}));netLine.frustumCulled=false;scene.add(netLine);
 labels=[1,2,3].map(n=>{
  const c=document.createElement('canvas');c.width=c.height=64;const p=c.getContext('2d');
  p.fillStyle='#e8fbff';p.font='bold 52px sans-serif';p.textAlign='center';p.textBaseline='middle';p.fillText(n,32,34);
  return new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthTest:false,depthWrite:false});
 });
}
function eventMesh(e){
 const root=new T.Group();
 if(e.type==='fish'){
  for(const dx of FISH_OFFSETS){const fish=oval(root,mat.fish,dx*e.half*12,.13,0,.15,.09,.10);fish.rotation.y=-.35;}
 }else{
  let previous=0;
  const rock=(lo,hi)=>{
   if(hi<=lo)return;
   box(atX((lo+hi)/2),.17,0,(hi-lo)*12,.49,.55,mat.rock,root);
   box(atX((lo+hi)/2),.44,-.03,(hi-lo)*12,.08,.48,mat.edge,root);
  };
  e.gaps.forEach(([x,half],i)=>{
   rock(previous,x-half);previous=x+half;
   const label=new T.Sprite(labels[i]);label.position.set(atX(x),.32,0);label.scale.set(.55,.55,1);label.renderOrder=2;root.add(label);
  });
  rock(previous,1);
 }
 bands.add(root);meshes.set(e.i,root);return root;
}
const landscape=()=>window.innerWidth>window.innerHeight;
function viewFrame(t,ends){
 const a=gl.clientWidth/Math.max(1,gl.clientHeight);
 const hw=Math.max(6.35,4.5*a),hh=hw/Math.max(.5,a);
 const c=view.camera;c.left=-hw;c.right=hw;c.bottom=-hh;c.top=hh;c.updateProjectionMatrix();
 seals.forEach((o,i)=>o.position.set(atX(ends[i]),0,LINE_Z));
 const l=atX(ends[0]),r=atX(ends[1]);
 for(let i=0;i<=10;i++){const f=i/10;span.set([l+(r-l)*f,.15,LINE_Z+.30*4*f*(1-f)],3*i);}
 netLine.geometry.attributes.position.needsUpdate=true;
 netLine.material.color.setHex(/snag|split gaps/i.test(g.feedback)&&g.flash>.48?0xff889c:0xb7ffdf);
 const live=new Set();
 for(const e of eventsAt(t)){
  if(e.scored&&e.type==='fish')continue;
  const node=meshes.get(e.i)||eventMesh(e);live.add(e.i);
  const p=(t-e.at)/e.dur,dx=e.type==='fish'?(e.x+Math.max(0,1-p)*(e.x<.5?.115:-.115)):0;
  node.position.set(e.type==='fish'?atX(dx):0,0,TOP_Z+(LINE_Z-TOP_Z)*p);
 }
 for(const [i,node] of meshes){if(!live.has(i)){bands.remove(node);meshes.delete(i);}}
}
const text=(s)=>{if(lastHint!==s){lastHint=s;K.hint(tr(s));}};
const clear=()=>{keys.clear();drags.clear();};
function xAt(event){
 const r=gl.getBoundingClientRect(),f=(event.clientX-r.left)/Math.max(1,r.width);
 return clamp(((2*f-1)*view.camera.right)/12+.5,BANK,1-BANK);
}
function install(){
 const on=(target,n,fn)=>target.addEventListener(n,fn,{signal:life.signal});
 on(gl,'pointerdown',e=>{
  if(!going||didEnd||!landscape())return;
  const want=xAt(e),taken=new Set([...drags.values()].map(d=>d.side));
  const allowed=net?[net.side]:alone?[0]:[0,1];
  const side=allowed.filter(i=>!taken.has(i)).sort((a,b)=>Math.abs(g.endpoints[a]-want)-Math.abs(g.endpoints[b]-want))[0];
  if(side===undefined)return;
  drags.set(e.pointerId,{side,x:want});move(g,side,want);
 });
 on(gl,'pointermove',e=>{const d=drags.get(e.pointerId);if(d&&landscape()){d.x=xAt(e);move(g,d.side,d.x);}});
 for(const n of ['pointerup','pointercancel','lostpointercapture'])on(gl,n,e=>drags.delete(e.pointerId));
 on(window,'keydown',e=>{
  const k=e.key.length===1?e.key.toLowerCase():e.key;
  if(going&&!didEnd&&landscape()&&['a','d','ArrowLeft','ArrowRight'].includes(k)){keys.add(k);e.preventDefault();}
 });
 on(window,'keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
 on(window,'blur',clear);on(document,'visibilitychange',()=>{clear();if(going)snapshot(landscape()&&!document.hidden);});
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
 if(net.side===0)G.net.send('fn',{type:'snap',ready,t:g.t,p:g.endpoints.slice(),s:g.fish,c:g.clears,f:g.feedback,flash:g.flash});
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
  net=vs?.coop?{side:vs.me?1:0,ready:false,x:.71}:null;
  alone=!!G.fishnetSolo;G.fishnetSolo=false;G.lastCo=null;going=false;didEnd=false;
  gl=document.getElementById('gl');life=new AbortController();keys=new Set();drags=new Map();sendTimer=0;displayT=0;lastHint='';wait=null;
  install();K.time(LENGTH);viewFrame(0,g.endpoints);
 },
 go(){going=true;},
 pointer(){}, // main canvas keeps its usual pointer capture; this game needs the original pointer IDs
 remote:receive,
 update(dt,playing){
  const ready=landscape()&&!document.hidden;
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
   if(playing&&g.t>=LENGTH){didEnd=true;K.over(tr('{0} of {1} walls cleared',g.clears,ROCKS));}
   if(!ready)text('Turn your phone sideways to play.');
   else if(net&&!net.ready)text('Waiting for your friend to turn their phone sideways.');
   else if(g.flash>.55)text(g.feedback);
   else{
    const e=eventsAt(g.t).find(x=>!x.scored);
    text(e?.type==='rock'?'Call the same gap!':e?.type==='fish'?(e.x<.5?'Shoal on the left':'Shoal on the right'):help);
   }
  }
  viewFrame(net?.side===1?displayT:g.t,g.endpoints);
 },
 stop(){if(life)life.abort();clear();going=false;net=null;for(const node of meshes.values())bands.remove(node);meshes.clear();}
};
})(typeof window!=='undefined'?(window.PN=window.PN||{}):module.exports);
