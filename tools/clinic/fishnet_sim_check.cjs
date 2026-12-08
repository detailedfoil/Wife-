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
  const things=[]; F.FISH.forEach(f=>things.push({at:f.at,type:'fish',x:f.x})); F.eventList.forEach(e=>things.push({at:e[0]+e[3],type:'rock',x:e[2],half:e[4]}));
  things.sort((a,b)=>a.at-b.at);
  while(true){
    if(hold<=0){
      hold=react>0?0.25:0;
      const next=things.filter(q=>q.at>g.t&&q.at<g.t+1.6);
      const rock=next.find(q=>q.type==='rock');
      if(rock&&rock.at<g.t+.35+react*.8){   // a quicker player leaves it later, a slower one pulls in early
        const side=rock.x<.5?1:-1, c=Math.max(.1,Math.min(.9,rock.x+side*(rock.half+.1)))+gauss(r)*sigma*.5;
        tgt=[c-.035,c+.035];
      } else {
        const fish=next.filter(q=>q.type==='fish').slice(0,4);
        if(fish.length){
          const xs=fish.map(f=>f.x+gauss(r)*sigma*.5); let lo=Math.min(...xs), hi=Math.max(...xs);
          if(hi-lo>span){ const m=(lo+hi)/2; lo=m-span/2; hi=m+span/2; }
          tgt=[lo-.01,hi+.01];
        }
      }
    } else hold-=dt;
    for(let s=0;s<2;s++){ const d=tgt[s]-g.endpoints[s]; F.move(g,s,g.endpoints[s]+Math.sign(d)*Math.min(Math.abs(d),2.2*dt)); }
    if(F.tick(g,dt)) break;
  }
  return {score:g.fish,t:g.t,crash:!!g.crash,clears:g.clears};
}
let fails = 0; const ok = (c, m, extra) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (extra ? ' (' + extra + ')' : '')); if (!c) fails++; };
// 1. perfect play: every fish, every wall, 12 clears and the full 45 seconds
const perfect = run(0, 0, 1, 1); ok(perfect.score >= F.MAX_FISH * 0.6 && perfect.clears === F.ROCKS && !perfect.crash && perfect.t >= 44.9, 'perfect play catches most fish and clears every rock', JSON.stringify(perfect));
// 2. a net spread across a rock ends the round; a rock beside the net does not
{ const e=F.eventList[0], x=e[2], h=e[4];
  ok(F.rockHits(x-.1,x+.1,x,h) && !F.rockHits(x+h+.06,x+h+.2,x,h), 'a rock under the net snags it, a rock beside it does not');
  const g = F.round(); F.move(g, 0, .05); F.move(g, 1, .95); let over = false; for (let i = 0; i < 900 && !over; i++) over = F.tick(g, 1 / 30); ok(g.crash === 'hit', 'a net spread across the whole river meets a rock and the round ends', g.crash); }
// 3. rocks are single, spread over the river, and always have time between them to steer round
{ const ev=F.eventList.map(e=>({at:e[0]+e[3],x:e[2]})).sort((p,q)=>p.at-q.at); const gaps=ev.slice(1).map((e,i)=>e.at-ev[i].at);
  const close=ev.slice(1).filter((e,i)=>e.at-ev[i].at<.89&&Math.abs(e.x-ev[i].x)<=.29).length;
  ok(Math.min(...gaps)>=.44 && close===0 && ev.length>=55, 'rocks and logs: 0.45 s apart at least, and a way round when under 0.9 s', ev.length+' obstacles ('+F.eventList.filter(e=>e[5]).length+' logs), closest '+Math.min(...gaps).toFixed(2)+' s');
  const left=ev.filter(e=>e.x<.4).length, right=ev.filter(e=>e.x>.6).length;
  ok(left>=5 && right>=5, 'rocks are spread across the river, not in a row', left+' left, '+right+' right'); }
// 3b. every round gets a new river from its seed: the same seed gives the same river, and every river keeps the spacing rules
{ let worst = 9, close = 0, nmin = 99, nmax = 0, fmin = 999, fmax = 0, lop = 99; const seen = new Set();
  for (let sd = 1; sd <= 500; sd++) { F.layout(Math.imul(sd, 2654435761) >>> 0);
    const ev = F.eventList.map(e => ({ at: e[0] + e[3], x: e[2] })).sort((p, q) => p.at - q.at);
    ev.slice(1).forEach((e, i) => { const d = e.at - ev[i].at; worst = Math.min(worst, d); if (d < .89 && Math.abs(e.x - ev[i].x) <= .29) close++; });
    nmin = Math.min(nmin, ev.length); nmax = Math.max(nmax, ev.length); fmin = Math.min(fmin, F.FISH.length); fmax = Math.max(fmax, F.FISH.length);
    lop = Math.min(lop, ev.filter(e => e.x < .4).length, ev.filter(e => e.x > .6).length); seen.add(ev.slice(0, 3).map(e => e.x.toFixed(3)).join()); }
  const a = JSON.stringify((F.layout(77), F.eventList)), b = JSON.stringify((F.layout(78), F.eventList)), a2 = JSON.stringify((F.layout(77), F.eventList));
  ok(a === a2 && a !== b && seen.size > 490, 'each seed makes its own river, and the same seed (shared online) makes the same one', seen.size + ' different starts in 500 rivers');
  ok(worst >= .44 && close === 0 && nmin >= 45 && lop >= 5 && fmin >= 100, 'all 500 random rivers keep the spacing rules and enough to do', 'obstacles ' + nmin + '-' + nmax + ', fish ' + fmin + '-' + fmax + ', closest ' + worst.toFixed(2) + ' s, at least ' + lop + ' rocks each side');
  F.layout(20261207); }
// 4. the solo partner plays its own end like a person: it stays wide, picks its own side of each rock, slips now and then, and is not the same every round
const S = require('./fishnet_partner_sim.cjs'), sim = S.simulate(300);
{ const sh = sim.sharp, ca = sim.casual, rd = sim.reader;
  ok(rd.partnerCrash > .02 && rd.partnerCrash < .2, 'the partner makes the odd mistake of its own, but not often', (100 * rd.partnerCrash).toFixed(0) + '% of rounds end on its slip with a player who always reads it right');
  ok(sh.crashRate < .5 && ca.crashRate < .6 && sh.secs.m > 30, 'a sharp or casual player who watches the partner usually lasts most of the round', 'crash ' + (100 * sh.crashRate).toFixed(0) + '% / ' + (100 * ca.crashRate).toFixed(0) + '%, ' + sh.secs.m.toFixed(1) + ' s on average');
  ok(sh.fullFish > 85, 'the partner spreads the net for the fish: a full round catches lots of fish', sh.fullFish.toFixed(1) + ' fish in a full round');
  const far = (k) => sim[k].runs.reduce((q, x) => q + x.farRight, 0) / sim[k].runs.length, sq = (k) => sim[k].runs.filter(x => x.squeezed).length / sim[k].runs.length;
  ok(far('sharp') < .15 && far('casual') < .15 && sq('sharp') < .02 && sq('casual') < .02, 'it does not park on the right bank or leave the pair squeezed against it (owner, 7 Dec)', 'past 0.9 ' + (100 * far('sharp')).toFixed(0) + '% / ' + (100 * far('casual')).toFixed(0) + '% of the time, squeezed crashes ' + (100 * sq('sharp')).toFixed(0) + '% / ' + (100 * sq('casual')).toFixed(0) + '%');
  ok(sim.predict.moreFish > .9, 'it goes to the side of a rock with more fish (owner, 7 Dec: 3 one side and 1 the other, it goes for the 3)', (100 * sim.predict.moreFish).toFixed(0) + '% when one side has 2 or more extra');
  ok(sh.fish.sd > 10 && sim.predict.entropy > .3 && sim.predict.flipRate > .03, 'it is not predictable: rounds vary, and many rocks can go either way', 'fish sd ' + sh.fish.sd.toFixed(1) + ', ' + sim.predict.entropy.toFixed(2) + ' bits a rock, changes its mind on ' + (100 * sim.predict.flipRate).toFixed(1) + '%');
  const a = F.partner(7), b = F.partner(8), g1 = F.round(), g2 = F.round(); let diff = 0;
  F.move(g1, 0, .04); F.move(g2, 0, .04);   // the player sits still on the left bank; time runs on without the rocks ending it
  for (let i = 0; i < 1800; i++) { F.swim(g1, 1, a.target(g1), 1/60); F.swim(g2, 1, b.target(g2), 1/60); g1.t += 1/60; g2.t += 1/60; diff = Math.max(diff, Math.abs(g1.endpoints[1] - g2.endpoints[1])); }
  ok(diff > .1, 'two partners with different seeds play the same river differently', 'up to ' + diff.toFixed(2) + ' apart'); }
// 5. pay (over random rivers, as in the game): about 30 coins a minute for a player with the solo partner (data.js pay, before the shared game boost)
ok(sim.sharp.coinsPerMin > 24 && sim.sharp.coinsPerMin < 36 && sim.casual.coinsPerMin > 22 && sim.reader.coinsPerMin < 45, 'a typical player earns about 30 coins a minute with the partner', ['reader', 'sharp', 'casual'].map(k => sim[k].coinsPerMin.toFixed(1)).join(' / ') + ' coins a minute (reads it perfectly / sharp / casual)');
console.log(fails ? fails + ' FAILED' : 'all fine'); process.exit(fails ? 1 : 0);
