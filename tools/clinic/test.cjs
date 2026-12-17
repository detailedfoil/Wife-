/* node tools/clinic/test.cjs — state, prices, inheritance, save compatibility.
   Optional rig/texture checks use @napi-rs/canvas when available. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '../../norppa');
const data = new Map();
const ctx = vm.createContext({console, Date, Math, localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}, btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary')});
ctx.window=ctx;
const load = p => vm.runInContext(fs.readFileSync(path.join(root,p),'utf8'),ctx,{filename:p});
['js/data.js','js/appearance.js','js/sim.js'].forEach(load);
const {Appearance:A,Sim:S}=ctx.PN; const PN=ctx.PN;
const clone=v=>JSON.parse(JSON.stringify(v));
const now=1794900000000;
const state=S.newState(now); state.maxLevel=30; state.coins=50000; state.name='Pulla';
const natural=clone(state.birthAppearance), originalCoins=state.coins;
assert.deepEqual(clone(state.appearance),natural);
assert.notEqual(state.appearance,state.birthAppearance);
const pink={...state.appearance,coat:'pink',headSize:1.2,size:1.25};
const quote=A.quote(state,pink);
assert.equal(quote.lines[0].cost,10000);
assert.equal(state.coins,originalCoins,'preview cannot charge');
assert.ok(A.purchase(state,'main',pink,now).ok);
assert.equal(state.coins,originalCoins-quote.total);
assert.deepEqual(clone(state.birthAppearance),natural,'surgery cannot change inherited traits');
assert.equal(A.purchase(state,'main',pink,now).why,'unchanged','double submission does not charge');
let last=-1;
for(let v=natural.headSize;v<=1.2+0.001;v+=.01){const q=A.shapeCost({...natural,headSize:v},natural,['headSize'],4000);assert.ok(q>=last);last=q;}
assert.equal(A.shapeCost({...natural,headSize:1.2},natural,['headSize'],4000),8000);
let matches=0; const coats=new Set(), bodies=new Set();
for(let i=0;i<2000;i++){
 const born=A.natural(now+i*7919,state.birthAppearance);
 for(const k of ['coat','belly','marking','eye','nose']) assert.ok(!A.special(born[k]));
 assert.equal(born.size,1,'overall size is clinic-only'); assert.ok(born.headSize>=A.naturalRanges.headSize[0]&&born.headSize<=A.naturalRanges.headSize[1]);
 assert.equal(born.decal,'none'); assert.equal(born.finish,'none');
 if(born.coat===natural.coat) matches++;
 coats.add(born.coat);bodies.add(born.bodyWidth);
}
assert.equal(coats.size,7);assert.ok(bodies.size>3);assert.ok(matches>1200&&matches<1700,'offspring often resemble natural parent');
const pup=S.addPup(state,now+100,'Lumi');
assert.notEqual(pup.appearance.coat,'pink');
const pupBirth=clone(pup.birthAppearance);
assert.ok(A.purchase(state,pup.id,{...pup.appearance,coat:'mint'},now).ok);
pup.ready=true;
assert.ok(S.graduatePup(state,0,now).ok);
assert.deepEqual(clone(state.family[0].birthAppearance),pupBirth);
assert.equal(state.family[0].appearance.coat,'mint');
assert.equal(A.purchase(state,'family:0',pink,now).why,'away');
state.family[0].arriveAt=now-100;state.family[0].leaveAt=now+100000;
state.coins=50000;
assert.ok(A.purchase(state,'family:0',{...state.family[0].appearance,nose:'rose'},now).ok);
const before=state.coins;
const restoreQuote=A.quote(state,natural);
assert.ok(restoreQuote.total>0,'restoring a confirmed makeover is another paid procedure');
assert.ok(A.purchase(state,'main',natural,now).ok);
assert.equal(state.coins,before-restoreQuote.total,'restoration charges the itemised quote');
assert.deepEqual(clone(state.appearance),natural);
state.coins=1;
const unchanged=JSON.stringify(state);
assert.equal(A.purchase(state,'main',pink,now).why,'coins');
assert.equal(JSON.stringify(state),unchanged,'failed transaction is atomic');
const locked=S.newState(now);assert.equal(A.purchase(locked,'main',pink,now).why,'locked');
const old={createdAt:now,name:'Legacy',stats:{food:90},coins:346,pups:[{id:1,wear:{}}],family:[{name:'Old pup',wear:{},fate:'grown'}]};
S.migrate(old);
assert.deepEqual(clone(old.appearance),clone(A.defaults)); assert.equal(old.coins,346);
assert.equal(old.pups[0].appearance.coat,'original');
assert.equal(old.family[0].appearance.coat,'original');
assert.ok(S.save(state));assert.deepEqual(clone(S.load().birthAppearance),natural);
assert.deepEqual(clone(S.importCode(S.exportCode(state)).appearance),clone(state.appearance));
assert.equal(A.normalize({size:Infinity,headSize:100,coat:'bad'}).size,1);
assert.equal(A.normalize({headSize:100}).headSize,1.2);
// The creator: free, natural only, sets both layers, and the free choice is once.
const fresh=S.newState(now); fresh.coins=0;
assert.ok(A.canChooseFree(fresh));
const picked=A.create(fresh,{...fresh.birthAppearance,coat:'pink',decal:'hearts',size:1.2,headSize:1.2,pattern:'spots',coat2:'x'});
assert.equal(picked.coat,'original'===fresh.birthAppearance.coat?'original':fresh.birthAppearance.coat,'dream colours are not natural');
assert.equal(picked.decal,'none'); assert.equal(picked.size,1); assert.equal(picked.headSize,A.naturalRanges.headSize[1]); assert.equal(picked.pattern,'spots');
assert.deepEqual(clone(fresh.appearance),clone(fresh.birthAppearance)); assert.equal(fresh.coins,0); assert.ok(!A.canChooseFree(fresh));
// Clinic extras are priced, and never inherited.
const fancy={...clone(state.appearance),decal:'stars',decalLayout:'one',decalColor:'gold',gradient:'lavender',mask:'charcoal',flippers:'pink',tail:'teal',finish:'aurora',eyeRight:'ocean',eyeStar:'star',cheeks:'rosy',freckles:'cheeks',whiskerColor:'pink',whiskerLength:1.4};
const fq=A.quote(state,fancy), labels=fq.lines.map(l=>l.label);
for(const l of ['Special marking','Head to tail fade','Face mask','Flipper tips','Dipped tail','Coat finish','Odd eyes','Star sparkle','Rosy cheeks','Cheek freckles','Whiskers']) assert.ok(labels.includes(l),l);
assert.equal(fq.lines.find(l=>l.label==='Coat finish').cost,20000);
assert.equal(fq.lines.find(l=>l.label==='Special marking').cost,7500);
state.coins=200000; assert.ok(A.purchase(state,'main',fancy,now).ok);
assert.equal(A.quote(state,{...fancy,decalColor:'pink'}).lines[0].cost,2500,'tweaking an owned marking is cheaper');
for(let i=0;i<200;i++){const kid=A.natural(now+i,state.birthAppearance);for(const k of ['decal','gradient','mask','flippers','tail','finish','eyeRight','eyeStar','cheeks','freckles'])assert.equal(kid[k],A.defaults[k]);}
console.log('PASS: creator is free and natural-only, the free choice is once, clinic extras are priced and never inherited.');
console.log('PASS: atomic purchases, level/coin gates, monotonic prices, paid restoration, 2,000 natural births, inheritance, family transitions, legacy migration and save/import round trip.');
// Zamboni Run: every rink can be won within its tank (the full check is tools/clinic/zamboni_check.cjs).
require('./zamboni_check.cjs');
// Play stats: a developer's plays of unreleased games are recorded apart as 'dev-<id>'.
require('./track_dev_check.cjs');
// Claude games (developer mode): rules, bots and pay for each (full checks in tools/clinic/<game>_check.cjs).
require('./hop_check.cjs');
require('./sort_check.cjs');
require('./roundup_check.cjs');
// Pup levels and skill points: xp from everything the family does, a point per level up to 10, locked once spent, perks scaled by points, old saves.
{
 const J=(o)=>JSON.stringify(PN_KEYS.map(k=>o[k])), PN_KEYS=['water','sport','brain','care'];
 const T=S.T, mum=S.newState(now); mum.stage=2; mum.name='Emo'; mum.stats.joy=55; mum.stats.clean=100;
 ctx.PN.GAME_ORDER.forEach(g=>assert.ok(ctx.PN.skillOf(g),'every coin game belongs to a skill: '+g));
 const pup=S.addPup(mum,now,'Aino'); pup.xp=0; S.drain();
 assert.equal(J(pup.pts),J({water:0,sport:0,brain:0,care:0})); assert.equal(S.pupLevel(pup),0); assert.equal(S.spendPoint(mum,0,'water').ok,false,'no level, no point');
 S.pupXp(mum,T.pupXpStep-1); assert.equal(S.pupLevel(pup),0); S.pupXp(mum,1); assert.equal(S.pupLevel(pup),1);
 const ev=S.drain().find(e=>e.type==='pupLevel'); assert.ok(ev&&ev.name==='Aino'&&ev.level===1&&ev.free===1,'reaching a level is an event');
 pup.xp=0; S.drain(); S.gameReward(mum,'catch',10,{},null,40,now,1); assert.ok(pup.xp>0,'a game earns the pups at home xp');
 const sick=S.addPup(mum,now+1,'Kipee'); sick.xp=0; sick.sick=true; S.pupXp(mum,50); assert.equal(sick.xp,0,'a poorly pup earns nothing');
 mum.pups.splice(1,1);
 pup.xp=1e6; S.pupXp(mum,100); assert.equal(S.pupLevel(pup),T.pupMaxPoints,'capped at the most points'); assert.equal(pup.xp,T.pupMaxPoints*T.pupXpStep);
 for(let k=0;k<6;k++) assert.ok(S.spendPoint(mum,0,'water').ok); for(let k=0;k<4;k++) assert.ok(S.spendPoint(mum,0,'care').ok);
 assert.equal(S.pupFree(pup),0); assert.equal(S.spendPoint(mum,0,'sport').ok,false,'no points left'); assert.equal(S.spendPoint(mum,0,'nonsense').ok,false);
 assert.equal(S.pupSpec(pup),'water');
 pup.ready=true; const g=S.graduatePup(mum,0,now);
 assert.equal(g.spec,'water'); assert.equal(g.pts.water,6); assert.equal(g.pts.care,4); assert.equal(mum.family[0].pts.water,6); assert.equal(g.fam,T.famBonusEach);
 { const q=S.newState(now); q.stage=2; const pp=S.addPup(q,now,'K'); pp.xp=T.pupMaxPoints*T.pupXpStep; for(let n=0;n<T.pupSkillMax;n++) assert.ok(S.spendPoint(q,0,'water').ok); assert.equal(S.spendPoint(q,0,'water').ok,false,'no skill goes past the cap'); assert.ok(S.spendPoint(q,0,'sport').ok); assert.equal(pp.pts.water,T.pupSkillMax); }
 assert.equal(S.topSkills({water:5,sport:5,brain:0,care:0}).join(),'water,sport','two skills at the same level are both hers'); assert.equal(S.topSkills({water:0,sport:0,brain:0,care:0}).length,0); assert.equal(S.topSkills({water:2,sport:1,brain:0,care:0}).join(),'water');
 assert.equal(S.specOf({water:3,sport:3,brain:0,care:0}),'all','a tie is an all-rounder'); assert.equal(S.specOf({water:0,sport:0,brain:0,care:0}),'all'); assert.equal(S.specOf({water:3,sport:4,brain:0,care:0}),'sport');
 for(let k=0;k<20;k++) mum.family.push({name:'P'+k,fate:k%5?'grown':'lost',pts:{water:1,sport:0,brain:0,care:0}});
 assert.equal(S.familyBonus(mum),T.famBonusMax,'the family bonus is capped');
 mum.family=[{name:'Uimari',fate:'grown',spec:'water',pts:{water:7,sport:0,brain:0,care:0},arriveAt:now-1,leaveAt:now+3600e3},
   {name:'Hoiva',fate:'grown',spec:'care',pts:{water:0,sport:0,brain:0,care:5},arriveAt:now-1,leaveAt:now+3600e3},{name:'Kotona',fate:'grown',spec:'water',pts:{water:10,sport:0,brain:0,care:0}}];
 mum.stats.joy=55; mum.stats.clean=100;
 const fam=1+S.familyBonus(mum)/100;
 assert.ok(Math.abs(S.gameMult(mum,null,now)-fam)<1e-9,'no game, no helpers');
 assert.ok(Math.abs(S.gameMult(mum,'catch',now)-(fam+7*T.pointBonus/100))<1e-9,'a visiting pup gives a percent per point in her skill');
 assert.ok(Math.abs(S.gameMult(mum,'bj',now)-fam)<1e-9,'and nothing in games of other skills');
 { const run=(withPup)=>{ let coins=0,sulks=0; for(let n=0;n<600;n++){ const s=S.newState(now); s.stage=2; s.counters.dives=5; s.seed=n*7+1; s.stats.energy=100; if(withPup) s.family=[{name:'U',fate:'grown',pts:{water:10,sport:0,brain:0,care:0},arriveAt:now-1,leaveAt:now+3600e3}]; const l=S.diveResult(s,now); coins+=(l.coins||0); if(l.sulked) sulks++; if(withPup) assert.ok(l.kind==='none'||l.help.pct===10); } return {coins,sulks}; }; const a=run(false), b=run(true); assert.ok(b.coins>a.coins,'swimming points earn more on dives'); assert.ok(b.sulks<a.sulks,'and fewer angry dives'); }
 { const d=S.diveHelp(mum,now); assert.equal(d.pts,7,'only the visiting pup counts'); assert.equal(d.pct,7*T.pointBonus); assert.equal(d.sulkCut,7*T.diveSulkCut); assert.equal(d.names.join(),'Uimari'); }
 assert.equal(S.careSlow(mum),5*T.carePoint,'the best Care pup sets how much slower happiness drops');
 { const away=(fam)=>{ const s=S.newState(now); s.stage=2; s.stats.joy=90; s.stats.food=100; s.stats.clean=100; s.family=fam; S.advance(s,now+3*3600e3,{away:true}); return s.stats.joy; };
   const none=away([]), cared=away([{name:'H',fate:'grown',pts:{water:0,sport:0,brain:0,care:10},arriveAt:0,leaveAt:0}]);
   assert.ok(cared>none,'Care keeps her happier while the game is closed'); }
 mum.family[1].arriveAt=now-1;
 const r=S.gameReward(mum,'catch',10,{},null,40,now,1); assert.equal(r.help.map(h=>h.name).sort().join(),'Uimari','Care no longer shows in game results');
 // Old saves: pups at home start again from nothing, once; grown pups keep what they gave before.
 const old=clone(mum); delete old.pupsFresh; old.pups=[{id:9,name:'Vanha',bornAt:now,food:80,joy:80,sick:false,starveMs:0,grownMs:T.pupGrow,ready:true,lean:'sport',skill:{water:1,sport:5.5,brain:0,care:0.25}}];
 old.family=[{name:'A',fate:'grown',spec:'brain'},{name:'B',fate:'grown',spec:'care'},{name:'C',fate:'grown',spec:'all'},{name:'D',fate:'lost'}];
 const back=S.migrate(old), q=back.pups[0];
 assert.equal(S.pupLevel(q),0,'a pup at home starts again at level 0'); assert.equal(S.pupFree(q),0); assert.equal(q.skill,undefined); assert.equal(q.grownMs,0,'with a fresh two days'); assert.equal(q.ready,false);
 assert.equal(J(back.family[0].pts),J({water:0,sport:0,brain:5,care:0})); assert.equal(back.family[0].spec,'brain');
 assert.equal(J(back.family[1].pts),J({water:0,sport:0,brain:0,care:5})); assert.equal(J(back.family[2].pts),J({water:2,sport:2,brain:2,care:0})); assert.equal(back.family[2].spec,'all');
 assert.equal(back.family[3].pts,undefined,'lost pups have no points');
 q.xp=95; q.grownMs=1000; S.spendPoint(back,0,'water');
 const again=S.migrate(clone(back)); assert.equal(S.pupLevel(again.pups[0]),3,'it only happens once'); assert.equal(again.pups[0].grownMs,1000); assert.equal(J(again.family[0].pts),J(back.family[0].pts));
 // A pup already on the points version (without the one-time flag) is reset too.
 const early=clone(back); delete early.pupsFresh; assert.equal(S.pupLevel(S.migrate(early).pups[0]),0);
 // A brand new seal's first pup is never reset by a reload.
 const fresh=S.newState(now); fresh.stage=2; const f1=S.addPup(fresh,now,'Uusi'); f1.xp=T.pupXpStep*2; assert.equal(S.pupLevel(S.migrate(clone(fresh)).pups[0]),2);
}
console.log('PASS: pup xp and levels, skill points up to 10, locked once spent, grow-up skill, capped family bonus, visiting perks scaled by points and old saves.');
// Energy drinks at zero energy: a can wakes a napping seal once it leaves her a quarter full, a night's sleep holds, and the timer is honest.
{
 const mk=()=>{const x=S.newState(now); x.pantry={redseal:1,kraken:1}; x.stats.energy=3; S.advance(x,now+1000,now); return x;};
 const a=mk(); assert.ok(a.asleep&&a.sleepKind==='nap','she dozes off at zero energy');
 const left=S.sleepLeft(a); assert.ok(left>2*3600e3,'the nap is hours long');
 assert.equal(S.energyCans(a).map(c=>c.id).join(),'redseal,sealsius,kraken','cans, smallest first');
 assert.ok(S.feed(a,'redseal').ok); assert.ok(!a.asleep,'even the small can wakes her from a nap (3 + 22 energy)');
 const b=mk(); b.stats.energy=1; assert.ok(S.feed(b,'redseal').ok); assert.ok(b.asleep,'a can that leaves her below a quarter does not wake her'); assert.ok(S.sleepLeft(b)<S.sleepLeft(mk()));
 const n=mk(); n.sleepKind='night'; assert.ok(S.feed(n,'kraken').ok); assert.ok(n.asleep,'a night sleep is not broken by a can');
 assert.equal(S.sleepLeft(S.newState(now)),0,'awake: nothing to wait for');
}
console.log('PASS: energy drinks wake a napping seal, never a night sleep, and the sleep timer shrinks with each can.');
// "Add to Home Screen": which kind of device is it, and do update stamps sort by time? (Compared as text, 10 Dec comes before 18 Nov.)
load('js/install.js');
{
 const K=ctx.PN.Install.kind, ua={
  iphone:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  mac:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  android:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  win:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'};
 assert.equal(K(ua.iphone,'iPhone',5),'ios'); assert.equal(K(ua.mac,'MacIntel',5),'ios','an iPad asking for the desktop site');
 assert.equal(K(ua.mac,'MacIntel',0),'desktop'); assert.equal(K(ua.android,'Linux armv8l',5),'android');
 assert.equal(K(ua.win,'Win32',0),'desktop'); assert.equal(K('','',0),'desktop');
 const key=ctx.PN.stampKey, order=['18 Nov 2026, 10:04','18 Nov 2026, 10:30','19 Nov 2026, 09:00','1 Dec 2026, 09:00','10 Dec 2026, 09:00','18 Dec 2026, 09:00','2 Jan 2027, 09:00','12 Jan 2027, 09:00'];
 for(let i=1;i<order.length;i++) assert.ok(key(order[i])>key(order[i-1]),order[i]+' is later than '+order[i-1]);
 assert.equal(key('nonsense'),0); assert.ok(key(ctx.PN.UPDATED)>0,'the real stamp parses');
}
console.log('PASS: install button device detection and update stamps that sort by time.');
try{
 const {createCanvas}=require('@napi-rs/canvas');
 ctx.document={createElement:(name)=>{if(name!=='canvas')throw Error(name);const c=createCanvas(1,1);c.addEventListener=()=>{};return c;}};
 ['vendor/three.min.js','js/props.js','js/seal.js'].forEach(load);
 const Seal=ctx.PN.Seal;
 const one=new Seal({stage:2,appearance:state.appearance}),two=new Seal({stage:2,appearance:state.appearance});
 const oldMap=one.body.material.map;
 const baseColor=two.eyeMats[0].color.getHex();
 one.setAppearance(pink);one.update(.016,1,()=>0);
 assert.notEqual(one.body.material.map,oldMap);
 assert.notEqual(one.body.material,two.body.material,'per-seal materials');
 assert.equal(two.eyeMats[0].color.getHex(),baseColor);
 const texture=one.body.material.map;
 one.setAppearance({...pink,headSize:1.1});assert.equal(one.body.material.map,texture,'shape adjustments reuse textures');
 for(const stage of [0,1,2]) for(const headSize of [.85,1.2]) for(const bodyWidth of [.85,1.2]){
   one.setStage(stage);one.setAppearance({...pink,headSize,bodyWidth,bodyLength:1.2,eyeSize:1.2,noseSize:1.3});
   one.setWear('neck','scarf_blue');one.setWear('head','saunahattu');one.setWear('face','glasses');
   one.asleep=true;one.update(.016,1,()=>0);one.asleep=false;
   one.g.updateMatrixWorld(true);
   one.g.traverse(m=>{if(m.geometry){const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i))&&Number.isFinite(p.getY(i))&&Number.isFinite(p.getZ(i)));}});
 }
 // Repainting after backgrounding must not randomise a seal's markings.
 const bytes=one.body.material.map.image.toBuffer('image/png');
 ctx.PN.U.repaint();assert.deepEqual(one.body.material.map.image.toBuffer('image/png'),bytes);
 one.dispose();two.dispose();
 console.log('PASS: all age rigs, extreme sliders, outfit attachment, per-seal materials, texture reuse and deterministic context restoration.');
}catch(e){if(e.code==='MODULE_NOT_FOUND')console.log('SKIP optional canvas checks: install @napi-rs/canvas.');else throw e;}

/* British DLC: Dave has his own save slot and the seal's save is never touched. */
{
 const store=new Map([['pikkunorppa.theme','geezer'],['pikkunorppa.save.v1',JSON.stringify({...S.newState(now),dev:true,name:'Pulla',coins:777,settings:{...S.newState(now).settings,lang:'fi'}})]]);
 const c2=vm.createContext({console,Date,Math,localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
 c2.window=c2;
 for(const p of ['js/data.js','js/theme.js','js/appearance.js','js/sim.js']) vm.runInContext(fs.readFileSync(path.join(root,p),'utf8'),c2,{filename:p});
 const S2=c2.PN.Sim; assert.ok(c2.PN.Theme.geezer);
 const dave=S2.load(); assert.equal(dave.name,'Dave'); assert.equal(dave.theme,'geezer'); assert.ok(dave.dev); assert.equal(dave.settings.lang,'fi'); assert.equal(dave.coins,40);
 dave.coins=5; S2.save(dave); S2.wipe();
 assert.equal(JSON.parse(store.get('pikkunorppa.save.v1')).coins,777,'seal save untouched by Dave saving or starting over');
 assert.ok(!store.has('pikkunorppa.save.v1.geezer'));
 console.log('PASS: British DLC save slot is separate from the seal.');
}

/* British DLC needs developer mode (30 Nov): with the seal's developer mode off the theme switch is cleared, Dave's save waits, Dave codes do not open in the seal. */
{
 const mk=(devOn)=>{
  const store=new Map([['pikkunorppa.theme','geezer'],['pikkunorppa.save.v1',JSON.stringify({...S.newState(now),dev:devOn,name:'Pulla',coins:777})],['pikkunorppa.save.v1.geezer',JSON.stringify({...S.newState(now),theme:'geezer',dev:true,name:'Dave',coins:55})],['pikkunorppa.save.v1.beforedev',JSON.stringify({...S.newState(now),name:'Pulla',coins:1})]]);
  const c=vm.createContext({console,Date,Math,btoa,atob,unescape,escape,localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
  c.window=c;
  for(const p of ['js/data.js','js/theme.js','js/appearance.js','js/sim.js']) vm.runInContext(fs.readFileSync(path.join(root,p),'utf8'),c,{filename:p});
  return {c,store};
 };
 const off=mk(false);
 assert.ok(!off.c.PN.Theme.geezer,'dev mode off: no Dave');
 assert.ok(!off.store.has('pikkunorppa.theme'),'dev mode off: a leftover theme switch is cleared');
 assert.equal(off.c.PN.Sim.load().name,'Pulla','dev mode off: the seal loads');
 assert.equal(JSON.parse(off.store.get('pikkunorppa.save.v1.geezer')).coins,55,'dev mode off: Dave\'s save is kept');
 const on=mk(true);
 assert.ok(on.c.PN.Theme.geezer,'dev mode on: Dave can be on');
 const dave=on.c.PN.Sim.exportCode(on.c.PN.Sim.load());
 assert.equal(on.c.PN.Sim.importCode(dave).name,'Dave','Dave code opens while Dave is on');
 const seal=mk(true); seal.store.delete('pikkunorppa.theme');
 // a seal game (theme off) refuses a Dave code
 const c3=vm.createContext({console,Date,Math,btoa,atob,unescape,escape,localStorage:{getItem:k=>seal.store.has(k)?seal.store.get(k):null,setItem:(k,v)=>seal.store.set(k,v),removeItem:k=>seal.store.delete(k)}});
 c3.window=c3; for(const p of ['js/data.js','js/theme.js','js/appearance.js','js/sim.js']) vm.runInContext(fs.readFileSync(path.join(root,p),'utf8'),c3,{filename:p});
 assert.ok(!c3.PN.Theme.geezer); assert.equal(c3.PN.Sim.importCode(dave),null,'a Dave code does not open in the seal');
 // turning developer mode off while playing Dave
 assert.ok(on.c.PN.Sim.sealDevOff());
 assert.equal(JSON.parse(on.store.get('pikkunorppa.save.v1')).dev,false); assert.equal(JSON.parse(on.store.get('pikkunorppa.save.v1')).coins,777);
 assert.ok(!on.store.has('pikkunorppa.save.v1.beforedev')); assert.equal(JSON.parse(on.store.get('pikkunorppa.save.v1.geezer')).coins,55);
 console.log('PASS: the British DLC needs developer mode, and switching it off goes back to the seal safely.');
}

// A healthy night's sleep must not leave her starving, filthy or glum (a level 16 player's seal woke up angry after 7 hours).
{
 for(const [bed,hrs] of [[22,7],[21,10]]){
  const t0=new Date(2026,10,29,bed).getTime(), st=S.newState(t0); st.dev=true; st.lastSeen=t0; st.poops=[];
  Object.assign(st.stats,{food:75,joy:75,clean:75,energy:40}); st.asleep=true; st.sleepKind='night'; st.wakeAt=100;
  S.advance(st,t0+hrs*3600e3,{away:true});
  assert.ok(st.stats.food>40&&st.stats.joy>50&&st.stats.clean>40,`after ${hrs} h asleep from ${bed}:00 she is fine: ${JSON.stringify(st.stats)}`);
 }
 const n=S.newState(now); n.lastSeen=now; Object.assign(n.stats,{food:75,joy:75,clean:75,energy:3}); n.asleep=true; n.sleepKind='nap'; n.wakeAt=60;
 n.dev=true; S.advance(n,now+3600e3,{away:true}); assert.ok(n.stats.food<65,'a daytime nap keeps the usual hunger pace');
 console.log('PASS: a night\'s sleep slows hunger, dirt and lost happiness; naps do not.');
}

// Bedtime and wake-up from Settings (for everyone since 6 Dec 2026).
{
 const at=(h)=>new Date(2026,10,29,h).getTime();
 const off=S.newState(at(12)); S.syncSleep(off);
 assert.ok(S.isNight(at(22))&&!S.isNight(at(8)),'unless changed, the night is 21:30 to 7:00');
 const st=S.newState(at(12)); st.settings.bed=23; st.settings.wake=9; S.syncSleep(st);
 assert.ok(!S.isNight(at(22))&&S.isNight(at(23.5))&&S.isNight(at(8))&&!S.isNight(at(9.5)),'her night follows the chosen times');
 st.settings.bed=1; S.syncSleep(st); assert.ok(!S.isNight(at(0))&&S.isNight(at(2)),'a bedtime after midnight works');
 st.settings.bed=21.5; st.settings.wake=7; S.syncSleep(st);
 const plain=S.newState(now); plain.lastSeen=now; Object.assign(plain.stats,{food:75,joy:75,clean:75,energy:40}); plain.asleep=true; plain.sleepKind='night'; plain.wakeAt=100;
 S.advance(plain,now+3*3600e3,{away:true}); assert.ok(plain.stats.food>45,'a night sleep slows hunger for everyone');
 console.log('PASS: bedtime and wake-up times move her night, for everyone.');
}

// Try before you buy (developer mode UI): a game can be locked again for every coin back, within a day, once.
{
 const st=S.newState(now); st.coins=2000;
 assert.ok(S.unlockGame(st,'swim').ok); assert.equal(st.coins,2000-PN_GAMES_swim());
 function PN_GAMES_swim(){return ctx.PN.GAMES.swim.price;}
 assert.ok(S.canRelock(st,'swim')); assert.ok(S.relockGame(st,'swim').ok); assert.equal(st.coins,2000); assert.ok(!S.gameOwned(st,'swim'));
 assert.ok(S.unlockGame(st,'swim').ok); assert.ok(!S.canRelock(st,'swim'),'only once per game');
 const old=S.newState(now); old.coins=2000; S.unlockGame(old,'stack'); old.unlocks.stack.at-=25*3600e3; assert.ok(!S.canRelock(old,'stack'),'not after a day');
 old.owned.game_puff=true; assert.ok(!S.canRelock(old,'puff'),'games unlocked before this have no refund');
 console.log('PASS: a game can be locked again for a refund within a day, once.');
}

/* Seal birth control (Dec 2026, for everyone since 6 Dec): blocks new pups and holds a birth, until switched off. */
{
 const st=S.newState(now); st.stage=2; st.pupProg=S.xpFor(S.T.pupLevel); st.stats.food=90; st.stats.joy=90; st.nextPupAt=0; st.griefUntil=0;
 assert.ok(S.pupDue(st,now),'a pup is due as usual');
 st.settings.noPups=true; assert.ok(!S.pupDue(st,now),'birth control stops a new pup');
 st.pupMet='ready'; assert.equal(S.pupNews(st,now),null,'and a pup does not start');
 st.pupMet='waiting'; st.pupBirthAt=now-1; assert.ok(!S.pupBirthDue(st,now),'and a pup on the way waits');
 st.settings.noPups=false; assert.ok(S.pupBirthDue(st,now),'switched off, it comes');
 console.log('PASS: seal birth control blocks pups while it is on.');
}

/* Coffee can be given in her sleep (for everyone since 6 Dec 2026; it was the one thing she refused asleep). */
{
 const st=S.newState(now); const id='kahvi';
 {
  st.pantry[id]=2; st.asleep=true; st.sleepKind='night'; st.stats.food=20; st.stats.energy=10; st.stats.joy=30;
  assert.ok(S.feed(st,id).ok,'coffee in her sleep'); assert.equal(st.stats.food,100); assert.ok(st.asleep,'and she keeps sleeping');
  console.log('PASS: she can be fed coffee in her sleep.');
 }
}

/* Daily goals (developer mode, Dec 2026): goals fit what the player can do, rewards are a slower-falling bar boost, once each. */
{
 const day=864e5, T0=new Date(2026,11,6,12).getTime();
 const mk=()=>{ const st=S.newState(T0); st.dev=true; st.createdAt=T0-30*day; st.stage=2; Object.keys(PN.GAMES).forEach(id=>{ if(PN.GAMES[id].price>0) st.owned['game_'+id]=true; }); return st; };
 // a new player (nothing scored yet): play, feed, pet, all small
 let st=mk(); let d=S.dailyEnsure(st,T0);
 assert.equal(d.goals.length,3); assert.equal(d.goals.map(g=>g.t).sort().join(),'feed,pet,plays'); assert.ok(d.goals.find(g=>g.t==='plays').n<=2);
 // a player who cannot get far in Ice Cream Stack is never asked for 100
 st=mk(); st.hist={stack:[8,12,14,15,16], catch:[30,35,40]}; st.counters.bestCatch=44; st.lb={stack:18};
 for(let i=0;i<20;i++){ const x=S.dailyEnsure(Object.assign(S.newState(T0),{dev:true,createdAt:T0-i*day,counters:st.counters,hist:st.hist,lb:st.lb,owned:st.owned,stage:2}),T0+i*day);
   x.goals.filter(g=>g.t==='score').forEach(g=>{ const ab=S.dailyAbility(st,g.game); assert.ok(g.n>ab.base-1e-9||g.n>=1); assert.ok(g.n<=Math.ceil(ab.best*1.1)+1,g.game+' target '+g.n+' vs best '+ab.best); if(g.game==='stack') assert.ok(g.n<=21&&g.n>=14,'stack target '+g.n); }); }
 // only games the player owns, never dev games, low-is-better games or blackjack
 st=mk(); st.owned={}; Object.keys(PN.GAMES).forEach(id=>{ if(PN.GAMES[id].price===0) st.owned['game_'+id]=true; }); st.hist={stack:[10],bj:[100],puff:[50],stackco:[9]};
 d=S.dailyEnsure(st,T0); assert.ok(!d.goals.some(g=>g.t==='score'),'nothing owned or scored: no score goal (stack not owned, others skipped)');
 // progress, claim once, boost, all three and the streak
 st=mk(); st.hist={ball:[20],catch:[30]}; st.counters.bestBall=24; st.counters.bestCatch=36;
 d=S.dailyEnsure(st,T0); const sc=d.goals.filter(g=>g.t==='score'); assert.equal(sc.length,2); assert.notEqual(sc[0].game,sc[1].game);
 assert.equal(S.dailyClaim(st,0,T0).why,'notyet','a goal not done cannot be claimed');
 sc.forEach(g=>{ g.p=g.n; });
 const care=d.goals.find(g=>g.t!=='score'); if(care.t==='feed') st.counters.feeds+=2; else st.counters.pets+=5;
 const r0=S.dailyClaim(st,0,T0); assert.ok(r0.ok&&!r0.all&&r0.got===0,'one goal alone pays nothing'); assert.equal(S.dailyClaim(st,0,T0).why,'claimed','no second claim');
 S.dailyClaim(st,1,T0); const r2=S.dailyClaim(st,2,T0); assert.ok(r2.all&&r2.streak===1&&r2.got===1,'all three: one salmiakki'); assert.equal(st.pantry.salmiakki,1);
 assert.equal(S.dailyEnsure(st,T0+3600e3).goals[0].claimed,true,'the same goals all day, still claimed');
 const d2=S.dailyEnsure(st,T0+day); assert.equal(d2.goals.length,3); assert.ok(!d2.goals.some(g=>g.claimed),'new day, new goals'); assert.equal(S.dailyStreak(st,T0+day),1);
 assert.equal(S.dailyStreak(st,T0+3*day),0,'a missed day breaks the streak');
 // seventh day in a row: two; and the pantry stops at salmiMax
 const y=S.newState(T0); y.dev=true; y.stage=2; y.counters.bestStack=10;
 const finish=(now)=>{ const dd=S.dailyEnsure(y,now); dd.goals.forEach((g)=>{ if(g.t==='score')g.p=g.n; else if(g.t==='plays')y.counters.games+=g.n; else if(g.t==='feed')y.counters.feeds+=g.n; else y.counters.pets+=g.n; }); let r; dd.goals.forEach((g,i)=>{ r=S.dailyClaim(y,i,now); }); return r; };
 let last; for(let i=0;i<7;i++) last=finish(T0+i*day); assert.ok(last.streak===7&&last.got===2,'a seventh day in a row pays two'); assert.equal(y.pantry.salmiakki,8);
 y.pantry.salmiakki=S.T.salmiMax; assert.equal(finish(T0+7*day).got,0,'the pantry is full');
 // the goals can be built on any day for any save (a negative hash index once picked no game and threw)
 for(let c=0;c<40;c++){ const z=S.newState(T0+c*7919); z.dev=true; z.stage=2; z.createdAt=T0+c*123457; z.hist={stack:[15],swim:[12],piano:[300],toss:[8],shuffle:[900]}; Object.keys(PN.GAMES).forEach(id=>{ if(PN.GAMES[id].price>0) z.owned['game_'+id]=true; });
   for(let d=0;d<60;d++){ const dd=S.dailyEnsure(z,T0+d*day); assert.equal(dd.goals.length,3); dd.goals.forEach(g=>assert.ok(g.n>0&&isFinite(g.n),'every goal has a real target')); } }
 // the owner's case: swim history [15,16], an old best of 28 only in the leaderboard record (state.lb) must not lift the goal
 { const o=S.newState(T0); o.dev=true; o.stage=2; o.createdAt=T0-20*day; o.owned.game_swim=true; o.hist={swim:[15,16]}; o.lb={swim:28}; o.counters.bestCatch=0;
   const a=S.dailyAbility(o,'swim'); assert.equal(a.best,16); const t=S.dailyEnsure(o,T0).goals.find(g=>g.game==='swim'); assert.ok(!t||t.n<=18,'swim goal stays near the recent 15 to 16: '+(t&&t.n));
   // resetting scores: recent results go, unfinished score goals become care goals, claimed ones stay
   const r=S.newState(T0); r.dev=true; r.stage=2; r.createdAt=T0-20*day; r.owned.game_swim=true; r.owned.game_stack=true; r.hist={swim:[15,16],stack:[10,12]};
   const dd=S.dailyEnsure(r,T0); const sc=dd.goals.filter(g=>g.t==='score'); assert.ok(sc.length>=1); sc[0].claimed=true;
   S.dailyReset(r); const after=S.dailyEnsure(r,T0); assert.equal(after.goals.length,3); assert.equal(Object.keys(r.hist).length,0);
   assert.equal(after.goals.filter(g=>g.t==='score'&&!g.claimed).length,0,'no unfinished score goals after a reset'); assert.equal(after.goals.filter(g=>g.claimed).length,1,'a claimed goal stays claimed');
   assert.ok(after.goals.every(g=>g.t==='score'||g.n>0)); }
 // some days one goal is "unlock a new game", only while there is one to open and they can pay for it
 { const shop=()=>{ const q=S.newState(T0); q.stage=2; q.createdAt=T0-5*day; q.dev=false; q.hist={stack:[15]}; q.owned={game_stack:true}; return q; };
   const has=(q)=>{ let n=0; for(let d=0;d<40;d++){ q.daily=null; if(S.dailyEnsure(q,T0+d*day).goals.some(g=>g.t==='unlock')) n++; } return n; };
   const rich=shop(); rich.coins=100000; const broke=shop(); broke.coins=0; const all=shop(); all.coins=100000; Object.keys(PN.GAMES).forEach(id=>{ if(PN.GAMES[id].price>0) all.owned['game_'+id]=true; });
   const nr=has(rich); assert.ok(nr>5&&nr<35,'about half the days offer an unlock: '+nr); assert.equal(has(broke),0,'nothing they cannot afford'); assert.equal(has(all),0,'nothing when every game is open');
   rich.daily=null; let dd=S.dailyEnsure(rich,T0); for(let d=1;!dd.goals.some(g=>g.t==='unlock');d++){ rich.daily=null; dd=S.dailyEnsure(rich,T0+d*day); }
   const ug=dd.goals.find(g=>g.t==='unlock'); assert.equal(S.dailyProgress(rich,ug),0);
   const lock=Object.keys(PN.GAMES).find(id=>PN.GAMES[id].price>0&&!PN.GAMES[id].dev&&!PN.GAMES[id].coop&&!rich.owned['game_'+id]); rich.owned['game_'+lock]=true;
   assert.equal(S.dailyProgress(rich,ug),1,'opening a game completes it'); }
 // eating one holds tummy, happiness and cleanliness at 100 for 8 hours, only in developer mode, one at a time
 const eat=(dev)=>{ const x=S.newState(T0); x.dev=dev; x.stage=2; x.pantry.salmiakki=2; x.lastSeen=Date.now(); x.stats.food=40;x.stats.joy=40;x.stats.clean=40;x.stats.energy=90; return x; };
 const w=eat(true), rw=S.feed(w,'salmiakki'); assert.ok(rw.ok&&rw.super); assert.equal(w.stats.food,100); assert.equal(S.feed(w,'salmiakki').why,'active','a second one is kept for later'); assert.equal(w.pantry.salmiakki,1);
 const t1=w.salmiUntil-8*3600e3; w.lastSeen=t1; w.poops=[]; S.advance(w,t1+7*3600e3,{away:true});
 assert.ok(w.stats.food>99.9&&w.stats.joy>99.9&&w.stats.clean>99.9,'full after 7 hours'); assert.notEqual(w.stats.energy,90,'energy is not held (it falls by day and rises in the night sleep, which now runs for everyone)');
 S.advance(w,t1+9*3600e3,{away:true}); assert.ok(w.stats.food<100&&w.stats.food>70,'it wears off after 8 hours, then bars fall again');
 const nd=eat(false); assert.equal(S.feed(nd,'salmiakki').ok,false,'nothing outside developer mode');
 console.log('PASS: daily goals fit the player, pay a super salmiakki (kept, one at a time, 8 hours), keep a streak, and do nothing outside developer mode.');
}
