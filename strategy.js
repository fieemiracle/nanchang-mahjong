// 只使用自己的手牌与公开信息。所有评估都以「这张打出以后」为准。
import { secondary, sequences, waits, isJingDiao } from './rules.js';
import { name } from './tiles.js';

const faces = Array.from({ length: 34 }, (_, i) => i);
const runs = faces.map(sequences);
const neighbors = runs.map(list => [...new Set(list.flat())]);
const zones = [[0, 9], [9, 18], [18, 27], [27, 31], [31, 34]];
const cache = new Map();
const empty = new Uint8Array(10);

function countsOf(tiles) {
  const counts = new Uint8Array(34);
  for (const t of tiles) counts[t]++;
  return counts;
}

// 每副牌和将都先用一张单牌占位。多保留一个搭子或一对将多得 1，
// 一整副多得 2。表中 [2*k + p] 允许占用 k 个副位和 p 个将位。
// 同花色状态用五进制编码，万筒条可复用同一张表。
function profile(c, start, end) {
  let key = end - start, t = start;
  for (let i = start; i < end; i++) key = key * 5 + c[i];
  const known = cache.get(key);
  if (known) return known;
  while (t < end && !c[t]) t++;
  if (t === end) return empty;
  c[t]--;
  const best = profile(c, start, end).slice(); // 不把这张牌放入组合
  function take(gain, canPair = false) {
    const rest = profile(c, start, end);
    for (let i = 2; i < 10; i++) best[i] = Math.max(best[i], rest[i - 2] + gain);
    if (canPair) {
      for (let i = 1; i < 10; i += 2) best[i] = Math.max(best[i], rest[i - 1] + 1);
    }
  }
  if (c[t]) {
    c[t]--;
    take(1, true);
    if (c[t]) {
      c[t]--;
      take(2);
      c[t]++;
    }
    c[t]++;
  }
  for (const u of neighbors[t]) {
    if (u <= t || !c[u]) continue;
    c[u]--;
    take(1);
    c[u]++;
  }
  for (const [a, b, d] of runs[t]) {
    if (a !== t || !c[b] || !c[d]) continue;
    c[b]--;
    c[d]--;
    take(2);
    c[b]++;
    c[d]++;
  }
  c[t]++;
  if (cache.size >= 30000) cache.clear();
  cache.set(key, best);
  return best;
}

function combine(a, b, limit) {
  if (a === empty) return b;
  if (b === empty) return a;
  const out = new Uint8Array(10);
  for (let i = 0; i <= 2 * limit; i += 2) {
    for (let j = 0; j <= i; j += 2) {
      out[i] = Math.max(out[i], a[j] + b[i - j]);
      out[i + 1] = Math.max(out[i + 1], a[j + 1] + b[i - j], a[j] + b[i - j + 1]);
    }
  }
  return out;
}

// 十三烂需至少一门有三张。先按从小到大贪心保留互不靠的牌，
// 再检查是否有一门能在不丢牌的情况下凑足三张。
const sparse = Array.from({ length: 512 }, (_, mask) => {
  let keep = 0, triple = 0;
  for (let i = 0; i < 9; i++) {
    if (mask & (1 << i)) { keep++; i += 2; }
  }
  for (let a = 0; a < 3; a++) {
    for (let b = a + 3; b < 6; b++) {
      for (let d = b + 3; d < 9; d++) {
        const hit = i => (mask >> i) & 1;
        triple = Math.max(triple, hit(a) + hit(b) + hit(d));
      }
    }
  }
  return { keep, loss: keep - triple };
});

function shape(c, n, wild, open) {
  const slots = 4 - open;
  let score = empty, pairs = 0, scattered = 0, loss = 1;
  for (const [start, end] of zones) {
    score = combine(score, profile(c, start, end), slots);
    if (open) continue;
    let mask = 0;
    for (let i = start; i < end; i++) {
      if (!c[i]) continue;
      pairs += c[i] >> 1;
      if (i >= 27) scattered++;
      else mask |= 1 << (i - start);
    }
    if (start < 27) {
      scattered += sparse[mask].keep;
      loss = Math.min(loss, sparse[mask].loss);
    }
  }
  const basic = slots + 1 + score[2 * slots + 1];
  const seven = open ? 0 : 7 + pairs;
  const broken = scattered - loss;
  const best = Math.max(basic, seven, broken);
  return {
    distance: 3 * slots + 2 - Math.min(n, best + wild),
    route: broken === best && broken > basic ? '十三烂'
      : seven === best && pairs >= 4 ? '小七对' : '平胡',
    pairs,
  };
}

function knowledge(hand, melds, jing, visible, options) {
  const seen = countsOf(visible);
  const own = countsOf(melds.flatMap(m => m.tiles));
  if (secondary(jing) >= 0) own[jing]++; // 翻出的正精已不在墙里
  const held = countsOf(hand);
  const left = faces.map(t => Math.max(0, 4 - held[t] - Math.max(own[t], seen[t])));
  const isWild = t => !options.natural && t >= 0 && (t === jing || t === secondary(jing));
  return { jing, options, left, isWild };
}

function evaluate(hand, melds, ctx) {
  const { jing, options, left, isWild } = ctx;
  const c = countsOf(hand);
  let wild = 0;
  for (const t of [jing, secondary(jing)]) {
    if (!isWild(t)) continue;
    wild += c[t];
    c[t] = 0;
  }
  const base = shape(c, hand.length, wild, melds.length);
  const ready = base.distance === 1
    ? waits(hand, melds, jing, options).filter(t => left[t]) : [];
  const improves = base.distance === 1 ? ready : faces.filter(t => {
    if (!left[t]) return false;
    if (isWild(t)) return true;
    c[t]++;
    const next = shape(c, hand.length + 1, wild, melds.length);
    c[t]--;
    return next.distance < base.distance;
  });
  const outs = improves.reduce((n, t) => n + left[t], 0);
  // 所有能胡的牌都已明示，至少要换一张再等。
  return { ...base, distance: outs ? base.distance : base.distance + 1,
    waits: ready, improves, outs, wild };
}

function remove(hand, take) {
  const rest = hand.slice();
  for (const tile of take) {
    const i = rest.indexOf(tile);
    if (i < 0) return null;
    rest.splice(i, 1);
  }
  return rest;
}

function compare(a, b) {
  return a.distance - b.distance || b.outs - a.outs || b.wild - a.wild
    || b.improves.length - a.improves.length || a.links - b.links || a.tile - b.tile;
}

function ranked(hand, melds, ctx) {
  const counts = countsOf(hand);
  return [...new Set(hand)].map(tile => {
    const rest = remove(hand, [tile]);
    const links = neighbors[tile].reduce((n, i) => n + ctx.left[i] + counts[i] * 4, 0);
    return { tile, links, ...evaluate(rest, melds, ctx) };
  }).sort(compare);
}

function list(tiles) {
  const first = tiles.slice(0, 3).map(name).join('、');
  return tiles.length > 3 ? first + '等' + tiles.length + '种牌' : first;
}

// 给出具体的一组牌，避免把精当作固定搭子。
function example(c, improves) {
  let two = '', pair = '', group = '';
  for (const t of faces) {
    if (!c[t]) continue;
    if (c[t] === 2) pair = '两张' + name(t) + '可以留作将，也就是胡牌需要的一对。';
    if (c[t] >= 3) group = '三张' + name(t) + '已经凑成一组，叫做刻子。';
    for (const seq of runs[t]) {
      if (seq[0] === t && seq.every(i => c[i])) {
        group = list(seq) + '已经是一组顺子。';
      }
    }
    for (const u of neighbors[t]) {
      if (u <= t || !c[u] || runs[t].some(s => s.includes(u) && s.every(i => c[i]))) continue;
      const needs = runs[t].filter(s => s.includes(u))
        .map(s => s.find(i => i !== t && i !== u)).filter(i => !c[i] && improves.includes(i));
      if (!needs.length || (two && needs.length < 2)) continue;
      two = '留住' + name(t) + '和' + name(u) + '，再来' + needs.map(name).join('或') + '就能成顺子。';
    }
  }
  return two || group || pair;
}

function explain(hand, melds, row, best, ctx) {
  const { tile, route, pairs, improves } = row;
  const after = remove(hand, [tile]);
  const c = countsOf(after);
  for (const t of [ctx.jing, secondary(ctx.jing)]) if (ctx.isWild(t)) c[t] = 0;
  const face = name(tile);
  if (ctx.isWild(tile) && row !== best) {
    return face + '是' + (tile === ctx.jing ? '正精' : '副精') + '，可以代替任意一张牌。留着它补缺，先打' + name(best.tile) + '。';
  }
  if (row.waits.length) {
    if (row.wild && isJingDiao(after, melds, ctx.jing)) {
      return '把' + name(after.find(ctx.isWild)) + '留作万能牌，下一张摸到什么都能和它凑成一对胡牌，这叫精吊。';
    }
    const intro = route === '十三烂' ? '同门数字至少相差三，字牌不重复，可以听十三烂了。'
      : route === '小七对' ? '保留对子，可以听小七对了。' : '打出后就听牌了，意思是只差最后一张。';
    const natural = row.waits.filter(t => !ctx.isWild(t));
    const wild = row.waits.filter(ctx.isWild);
    const choices = [list(natural), wild.length ? '精牌' + list(wild) : ''].filter(Boolean);
    return intro + '再来' + choices.join('或') + (row.waits.length > 1 ? '都' : '') + '能胡。';
  }
  if (best.waits.length) {
    return '打掉' + face + '会错过听牌。先打' + name(best.tile) + '，再来' + list(best.waits) + '就能胡。';
  }
  const run = runs[tile].find(s => s.every(i => i === tile || c[i]));
  if (row !== best && row.distance > best.distance) {
    if (run && !c[tile] && (!run.includes(best.tile) || c[best.tile] > 1)) {
      return '这会拆开' + list(run) + '这组顺子。先打' + name(best.tile) + '，能保留这组牌。';
    }
    if (c[tile] && c[tile] < 3) return '这会拆开手里的' + face + (c[tile] > 1 ? '刻子。' : '对子。') + '先打' + name(best.tile) + '，能保留这组牌。';
    const near = neighbors[tile].find(i => c[i] && i !== best.tile);
    if (near !== undefined && best.route === '平胡') {
      return face + '和' + name(near) + '再配一张就可能凑成顺子。先打' + name(best.tile) + '，这两张可以一起留着。';
    }
    return '这张先留着。改打' + name(best.tile) + '，再来' + list(best.improves) + '就能更接近胡牌。';
  }
  if (row !== best && best.outs > row.outs) {
    return '打' + face + '以后，能让手牌更接近胡牌的选择变少了。先打' + name(best.tile) + '，可以等' + list(best.improves) + '。';
  }
  if (route === '十三烂') {
    if (c[tile]) return '十三烂不能有重复牌。' + face + '有多张，可以先打掉一张。同一花色的数字至少要相差三。';
    const conflict = neighbors[tile].find(i => i < 27 && c[i]);
    if (conflict !== undefined) return face + '和' + name(conflict) + '靠得太近。做十三烂时，同一花色数字至少相差三，字牌不能重复。';
  }
  if (route === '小七对' && !c[tile]) {
    return '已有' + pairs + '对牌，' + face + '还是单张。先保留对子，不吃不碰，凑齐七对就能胡小七对。';
  }
  if (run && c[tile]) return '打掉多出的一张' + face + '，还能保留' + list(run) + '这组顺子。';
  const keep = example(c, improves);
  const isolated = !neighbors[tile].some(i => c[i]);
  if (isolated && keep) return face + '暂时配不上别的牌。' + keep;
  if (keep) return '出掉' + face + '后，看看留下的牌。' + keep;
  return improves.length ? '打出' + face + '后，摸到' + list(improves) + '能更接近胡牌。'
    : '需要换一换手牌，留意桌上哪些牌已经打完了。';
}

export function rankDiscards(hand, melds, jing, visible = [], options = {}) {
  const ctx = knowledge(hand, melds, jing, visible, options);
  const rows = ranked(hand, melds, ctx);
  for (const row of rows) row.reason = explain(hand, melds, row, rows[0], ctx);
  return rows;
}

export function chooseClaim(hand, melds, jing, visible, choices, options = {}) {
  if (!choices.length) return null;
  const ctx = knowledge(hand, melds, jing, visible, options);
  const ownTurn = hand.length % 3 === 2;
  const pass = ownTurn ? ranked(hand, melds, ctx)[0] : evaluate(hand, melds, ctx);
  let pick = null, benefit = 0;
  for (const action of choices) {
    const { type, take, tiles } = action;
    if (take.some(ctx.isWild)) continue;
    const rest = remove(hand, take);
    if (!rest) continue;
    const open = melds.slice();
    if (type === 'buGang') {
      const index = open.findIndex(m => m.type === 'peng' && m.tiles[0] === tiles[0]);
      if (index < 0) continue;
      open[index] = action;
    } else open.push(action);
    const kong = type !== 'chi' && type !== 'peng';
    // 杠后马上补一张。吃碰必须先出一张，并且放弃小七对和十三烂。
    const after = kong ? evaluate(rest, open, ctx) : ranked(rest, open, ctx)[0];
    const value = (pass.distance - after.distance) * 150 + after.outs - pass.outs
      + (kong ? 3 : -3);
    if (value > benefit) { pick = action; benefit = value; }
  }
  return pick;
}
