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
// 4. pay: simulated players earn about 30 coins a minute (data.js pay, before the shared game boost; ok / good / great spread nets of 0.22 / 0.3 / 0.4 wide)
{ const pay = JSON.parse(fs.readFileSync(path.join(__dirname, '../../norppa/js/data.js'), 'utf8').match(/fishnet: \{[^}]*pay: (\[[^\]]*\])/)[1]);
  const rates = [['ok', .08, .6, .22], ['good', .05, .4, .3], ['great', .03, .25, .4]].map(([n, sg, rc, sp]) => { let sc = 0, tt = 0; for (let i = 0; i < 400; i++) { const r = run(sg, rc, i + 1, sp); sc += r.score; tt += r.t; } return pay[0] * Math.pow(sc / 400, pay[1]) * 400 / (tt / 60) ; });
  ok(rates[1] > 24 && rates[1] < 36 && rates[0] > 12 && rates[2] < 50, 'a typical simulated player earns about 30 coins a minute, weaker and stronger ones less and more', rates.map((x) => x.toFixed(1)).join(' / ') + ' coins a minute (ok / good / great)'); }
console.log(fails ? fails + ' FAILED' : 'all fine'); process.exit(fails ? 1 : 0);
