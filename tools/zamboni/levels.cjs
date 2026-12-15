/* Makes the Zamboni Run rinks (norppa/js/zamboni.js, TIERS) and writes them into that file.
   For every tier it deals random rinks (posts and benches in random places, the machine parked on the bottom edge), keeps only those
   with a perfect route (every square once), and of those prefers the trickiest: the ones with the fewest perfect routes. Run: node tools/zamboni/levels.cjs [seed]  */
const fs = require('fs'), path = require('path'), vm = require('vm');
const file = path.join(__dirname, '../../norppa/js/zamboni.js');
const ctx = { globalThis: {} }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);
const Z = ctx.PN.Zamboni;
let seed = +(process.argv[2] || 20261215);
const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// [width, height, posts, rinks kept]: portrait shape (taller than wide); the board turns sideways on a landscape screen
const TIERS = [[4, 5, 2, 8], [5, 5, 3, 8], [5, 6, 4, 8], [6, 6, 4, 8], [6, 7, 5, 8], [6, 8, 6, 8], [7, 8, 7, 8], [7, 9, 8, 10]];
/* How hard a rink is: how many perfect routes it has (fewer is harder), counted with the same dead-end checks as Z.solve, up to a cap. */
function tricky(r) {
  const n = r.w * r.h, seen = new Uint8Array(n), nb = []; let left = r.rough, routes = 0, steps = 0; const CAP = 4000, STEPS = 4e6;
  for (let i = 0; i < n; i++) nb.push(r.open[i] ? Z.next(r, i) : []);
  const mark = new Uint8Array(n), stack = new Int32Array(n);
  function fine(at) {
    if (!left) return true;
    let first = -1, ends = 0;
    for (const j of nb[at]) if (!seen[j]) { first = j; break; }
    if (first < 0) return false;
    mark.fill(0); let sp = 0, got = 0; stack[sp++] = first; mark[first] = 1;
    while (sp) {
      const i = stack[--sp]; got++; let free = 0;
      for (const j of nb[i]) { if (!seen[j]) { free++; if (!mark[j]) { mark[j] = 1; stack[sp++] = j; } } else if (j === at) free++; }
      if (free <= 1 && ++ends > 1) return false;
    }
    return got === left;
  }
  seen[r.start] = 1;
  (function go(at) {
    if (!left) { routes++; return; }
    if (routes >= CAP || ++steps > STEPS) return;
    for (const j of nb[at]) {
      if (seen[j]) continue;
      seen[j] = 1; left--; if (fine(j)) go(j); seen[j] = 0; left++;
      if (routes >= CAP || steps > STEPS) return;
    }
  })(r.start);
  return routes;
}
const out = [];
for (const [w, h, posts, keep] of TIERS) {
  const found = [], have = new Set();
  for (let t = 0; t < 4000 && found.length < keep * 4; t++) {
    const g = Array.from({ length: h }, () => Array(w).fill('.'));
    const sx = Math.floor(rnd() * w); g[h - 1][sx] = 'S';
    let p = 0;
    while (p < posts) { const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h); if (g[y][x] !== '.' || (y >= h - 2 && Math.abs(x - sx) <= 1)) continue; g[y][x] = '#'; p++; }
    const rows = g.map((r) => r.join('')), key = rows.join('/');
    if (have.has(key)) continue;
    const r = Z.parse(rows), s = Z.solve(r, 3e6);
    if (!s.ok) continue;
    have.add(key);
    found.push({ rows, hard: tricky(r) });
  }
  found.sort((a, b) => a.hard - b.hard);
  const kept = found.slice(0, keep).map((f) => f.rows.join('/'));
  console.error(w + 'x' + h + ': ' + found.length + ' solvable, kept ' + kept.length + ', perfect routes ' + found.slice(0, keep).map((f) => f.hard).join(' '));
  out.push(kept);
}
const src = fs.readFileSync(file, 'utf8').replace(/\/\*LEVELS\*\/[\s\S]*?\/\*END\*\//, '/*LEVELS*/' + JSON.stringify(out).replace(/\],\[/g, '],\n    [') + '/*END*/');
fs.writeFileSync(file, src);
console.error('written to ' + file);
