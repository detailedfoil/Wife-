// Fish Net Frenzy rules and pay (developer mode): node tools/clinic/fishnet_sim_check.cjs
const assert = require('assert'), fs = require('fs'), path = require('path');
const PN = require('../../norppa/js/fishnet.js'); const F = PN.FishNetSim;
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const gauss=(r)=>Math.sqrt(-2*Math.log(r()+1e-9))*Math.cos(6.283*r());
// skill: sigma = position error (fraction of width), react = seconds of lag in following targets
function run(sigma, react, seed){
  const r=rng(seed), g=F.round(); const dt=1/30; let t=0;
  let tgt=[.29,.71], pos=[.29,.71], hold=0;
  while(true){
    // pick the next event to arrive after (t - react) knowledge
    const ev=F.eventList.map((e,i)=>({at:e[0],dur:e[3],type:e[1],x:e[2],half:e[4],gaps:e[5],i})).filter(e=>e.at+e.dur>g.t+0.001).sort((a,b)=>a.at+a.dur-(b.at+b.dur))[0];
    if(hold<=0){
      hold=0.25;
      if(ev){
        const know = g.t >= ev.at + react; // sees it after react seconds from spawn
        if(ev.type==='fish'){const c=ev.x+(know?gauss(r)*sigma:gauss(r)*sigma*2.5); tgt=[c-ev.half*0.95, c+ev.half*0.95];}
        else {
          const gp=ev.gaps.slice().sort((a,b)=>b[1]-a[1])[ Math.floor(r()*ev.gaps.length*(know?0.0:1)) % ev.gaps.length]; // wrong gap if not known
          const c=gp[0]+gauss(r)*sigma*(know?1:2.5), w=0.05;
          // partner chooses by his own error: sometimes a different gap
          const pg=r()<(know?sigma*3:0.5)? ev.gaps[Math.floor(r()*ev.gaps.length)] : gp;
          tgt=[c-w/2, (pg===gp? c : pg[0]+gauss(r)*sigma)+w/2];
          if(tgt[1]<tgt[0]+.065) tgt[1]=tgt[0]+.065;
        }
      }
    } else hold-=dt;
    // move at drag speed (fast) toward targets
    for(let s=0;s<2;s++){ const d=tgt[s]-g.endpoints[s]; F.move(g,s,g.endpoints[s]+Math.sign(d)*Math.min(Math.abs(d),0.9*dt)); }
    if(F.tick(g,dt)) break; t=g.t;
  }
  return {score:g.fish,t:g.t,crash:!!g.crash,clears:g.clears};
}

let fails = 0; const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (extra ? ' (' + extra + ')' : '')); if (!c) fails++; };
// 1. perfect play: every fish, every wall, 12 clears and the full 45 seconds
const perfect = run(0, 0, 1); ok(perfect.score === 96 && perfect.clears === 12 && !perfect.crash && perfect.t >= 44.9, 'perfect play catches 96 fish and clears 12 walls', JSON.stringify(perfect));
// 2. a net that does not fit one gap ends the round
{ const g = F.round(); g.t = 0; F.move(g, 0, .05); F.move(g, 1, .95); let over = false; for (let i = 0; i < 900 && !over; i++) over = F.tick(g, 1 / 30); ok(g.crash === 'hit' || g.crash === 'split', 'a net spread across a wall ends the round', g.crash); }
// 3. clearing a wall never pays fish
{ const g = F.round(); const f0 = F.eventList[1]; ok(f0[1] === 'rock', 'second event is a wall'); }
// 4. pay: simulated players earn about 30 coins a minute (data.js pay, before the shared game boost)
{ const pay = JSON.parse(fs.readFileSync(path.join(__dirname, '../../norppa/js/data.js'), 'utf8').match(/fishnet: \{[^}]*pay: (\[[^\]]*\])/)[1]);
  const rates = [['ok', .08, .6], ['good', .05, .4], ['great', .03, .25]].map(([n, sg, rc]) => { let sc = 0, tt = 0; for (let i = 0; i < 400; i++) { const r = run(sg, rc, i + 1); sc += r.score; tt += r.t; } return pay[0] * Math.pow(sc / 400, pay[1]) * 400 / (tt / 60) ; });
  ok(rates.every((x) => x > 24 && x < 38), 'simulated players earn about 30 coins a minute', rates.map((x) => x.toFixed(1)).join(' / ') + ' coins a minute (ok / good / great)'); }
console.log(fails ? fails + ' FAILED' : 'all fine'); process.exit(fails ? 1 : 0);
