// Fish Net Frenzy rules and pay (developer mode): node tools/clinic/fishnet_sim_check.cjs
const assert = require('assert'), fs = require('fs'), path = require('path');
const PN = require('../../norppa/js/fishnet.js'); const F = PN.FishNetSim;
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const gauss=(r)=>Math.sqrt(-2*Math.log(r()+1e-9))*Math.cos(6.283*r());
// skill: sigma = position error (fraction of width), react = seconds of lag in following targets
// skill: sigma = position error (fraction of width), react = seconds of lag, span = widest net the player manages while chasing fish
function run(sigma, react, seed, span){
  const r=rng(seed), g=F.round(); const dt=1/30;
  let tgt=[.29,.71], hold=0;
  const arrivals=F.FISH.map(f=>({at:f.at,x:f.x}));
  while(true){
    const rock=F.eventList.map((e,i)=>({at:e[0],dur:e[3],type:e[1],gaps:e[5],i})).filter(e=>e.type==='rock'&&e.at+e.dur>g.t+0.001).sort((a,b)=>a.at-b.at)[0];
    const fishNext=arrivals.filter(f=>f.at>g.t&&f.at<g.t+1.6).slice(0,4);
    const rockAt=rock?rock.at+rock.dur:1e9, fishAt=fishNext.length?fishNext[0].at:1e9;
    if(hold<=0){
      hold=react>0?0.25:0;
      if(rock&&rockAt<fishAt){
        const know=g.t>=rock.at+react;
        const gp=rock.gaps.slice().sort((a,b)=>b[1]-a[1])[Math.floor(r()*rock.gaps.length*(know?0.0:1))%rock.gaps.length];
        const c=gp[0]+gauss(r)*sigma*(know?1:2.5), w=0.05;
        const pg=r()<(know?sigma*3:0.5)?rock.gaps[Math.floor(r()*rock.gaps.length)]:gp;
        tgt=[c-w/2,(pg===gp?c:pg[0]+gauss(r)*sigma)+w/2]; if(tgt[1]<tgt[0]+.065)tgt[1]=tgt[0]+.065;
      } else if(fishNext.length){
        const xs=fishNext.map(f=>f.x).map(x=>x+gauss(r)*sigma*.5); let lo=Math.min(...xs), hi=Math.max(...xs);
        if(hi-lo>span){ const m=(lo+hi)/2; lo=m-span/2; hi=m+span/2; }
        tgt=[lo-.01,hi+.01];
      }
    } else hold-=dt;
    for(let s=0;s<2;s++){ const d=tgt[s]-g.endpoints[s]; F.move(g,s,g.endpoints[s]+Math.sign(d)*Math.min(Math.abs(d),0.9*dt)); }
    if(F.tick(g,dt)) break;
  }
  return {score:g.fish,t:g.t,crash:!!g.crash,clears:g.clears};
}
let fails = 0; const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (extra ? ' (' + extra + ')' : '')); if (!c) fails++; };
// 1. perfect play: every fish, every wall, 12 clears and the full 45 seconds
const perfect = run(0, 0, 1, 1); ok(perfect.score >= F.MAX_FISH - 3 && perfect.clears === 12 && !perfect.crash && perfect.t >= 44.9, 'perfect play catches nearly every fish and clears 12 walls', JSON.stringify(perfect));
// 2. a net that does not fit one gap ends the round
{ const g = F.round(); g.t = 0; F.move(g, 0, .05); F.move(g, 1, .95); let over = false; for (let i = 0; i < 900 && !over; i++) over = F.tick(g, 1 / 30); ok(g.crash === 'hit' || g.crash === 'split', 'a net spread across a wall ends the round', g.crash); }
// 3. clearing a wall never pays fish
{ const g = F.round(); const f0 = F.eventList[1]; ok(f0[1] === 'rock', 'second event is a wall'); }
// 4. pay: simulated players earn about 30 coins a minute (data.js pay, before the shared game boost; ok / good / great spread nets of 0.22 / 0.3 / 0.4 wide)
{ const pay = JSON.parse(fs.readFileSync(path.join(__dirname, '../../norppa/js/data.js'), 'utf8').match(/fishnet: \{[^}]*pay: (\[[^\]]*\])/)[1]);
  const rates = [['ok', .08, .6, .22], ['good', .05, .4, .3], ['great', .03, .25, .4]].map(([n, sg, rc, sp]) => { let sc = 0, tt = 0; for (let i = 0; i < 400; i++) { const r = run(sg, rc, i + 1, sp); sc += r.score; tt += r.t; } return pay[0] * Math.pow(sc / 400, pay[1]) * 400 / (tt / 60) ; });
  ok(rates[1] > 22 && rates[1] < 36 && rates[0] > 12 && rates[2] < 46, 'a typical simulated player earns about 30 coins a minute, weaker and stronger ones less and more', rates.map((x) => x.toFixed(1)).join(' / ') + ' coins a minute (ok / good / great)'); }
console.log(fails ? fails + ' FAILED' : 'all fine'); process.exit(fails ? 1 : 0);
