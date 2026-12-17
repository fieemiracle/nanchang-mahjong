// 0..8 万，9..17 筒，18..26 条，27..30 东南西北，31..33 中发白。
export function secondary(jing) {
  if (!Number.isInteger(jing) || jing < 0 || jing > 33) return -1;
  if (jing < 27) return jing % 9 === 8 ? jing - 8 : jing + 1;
  return jing === 30 ? 27 : jing === 33 ? 31 : jing + 1;
}

const runs = Array.from({ length: 34 }, () => []);
function register(triple) {
  for (const t of triple) runs[t].push(triple);
}
for (const start of [0, 9, 18]) {
  for (let i = start; i < start + 7; i++) register([i, i + 1, i + 2]);
}
for (let omit = 30; omit >= 27; omit--) {
  register([27, 28, 29, 30].filter(t => t !== omit));
}
register([31, 32, 33]);

export function sequences(tile) {
  return (runs[tile] || []).map(run => run.slice());
}

// 吃牌只能用牌面，不能用精代替缺的那一张。
export function chiOptions(hand, tile) {
  return sequences(tile)
    .map(run => run.filter(t => t !== tile))
    .filter(pair => pair.every(t => hand.includes(t)));
}

function validHand(hand, melds, jing, size) {
  if (hand.length !== size - 3 * melds.length || melds.length > 4) return false;
  const seen = new Uint8Array(34);
  function add(t) {
    return Number.isInteger(t) && t >= 0 && t < 34 && ++seen[t] <= (t === jing ? 3 : 4);
  }
  for (const meld of melds) {
    const { type, tiles } = meld;
    const kong = type === 'gang' || type === 'anGang' || type === 'buGang';
    if (tiles?.length !== (kong ? 4 : 3) || !tiles.every(add)) return false;
    if (type === 'chi') {
      if (!runs[tiles[0]].some(run => run.every(t => tiles.includes(t)))) return false;
    } else if ((!kong && type !== 'peng') || !tiles.every(t => t === tiles[0])) return false;
  }
  return hand.every(add);
}

function histogram(hand) {
  const counts = new Uint8Array(34);
  for (const t of hand) counts[t]++;
  return counts;
}

function takeWild(counts, jing) {
  const other = secondary(jing);
  if (other < 0) return 0;
  const wild = counts[jing] + counts[other];
  counts[jing] = counts[other] = 0;
  return wild;
}

// 每个奇数张的牌面需要一张精补成对子，余下的精两两配对。
function pairs(counts, wild, fallback) {
  const groups = [];
  for (let i = 0; i < 34; i++) {
    if (counts[i] % 2 && --wild < 0) return null;
    for (let n = counts[i]; n > 0; n -= 2) groups.push([i, i]);
  }
  for (; wild > 0; wild -= 2) groups.push([fallback, fallback]);
  return groups;
}

// 十三烂不要求固定的 147 / 258 / 369 组合，只要求同门相差至少 3。
function scattered(counts, wild, hand, sevenWild) {
  let previous = -3;
  for (let t = 0; t < 34; t++) {
    if (!counts[t]) continue;
    if (counts[t] > 1) return null;
    if (t < 27 && Math.floor(previous / 9) === Math.floor(t / 9) && t - previous < 3) return null;
    previous = t;
  }
  const filled = counts.slice();
  // 先补字牌，尽量形成七星。数牌按从小到大选最早能放的位置，
  // 这样给同门剩余数牌留下的空间最大。
  for (let t = 27; t < 34 && wild; t++) {
    if (!filled[t]) {
      filled[t] = 1;
      wild--;
    }
  }
  for (let t = 0; t < 27 && wild; t++) {
    const lo = t - t % 9;
    let legal = true;
    for (let k = Math.max(lo, t - 2); k <= Math.min(lo + 8, t + 2); k++) {
      if (filled[k]) legal = false;
    }
    if (legal) {
      filled[t] = 1;
      wild--;
    }
  }
  if (wild) return null;
  const groups = [[], [], [], []];
  for (let t = 0; t < 34; t++) if (filled[t]) groups[Math.floor(t / 9)].push(t);
  const seven = groups[3].length === 7 && (sevenWild || groups[3].every(t => hand.includes(t)));
  return { type: seven ? '七星十三烂' : '十三烂', groups: groups.filter(g => g.length) };
}

// 五类牌之间不能互组顺子。各类补到 3 的倍数至少需要若干张精。
// 若要留一对将，可把余 1 或余 2 的一类改作将，少补一张。
function enoughWild(counts, wild, needPair) {
  let missing = 0, n = 0;
  for (let t = 0; t < 34; t++) {
    n += counts[t];
    if (t === 8 || t === 17 || t === 26 || t === 30 || t === 33) {
      missing += (3 - n % 3) % 3;
      n = 0;
    }
  }
  if (needPair) missing = missing === 0 ? 2 : missing - 1;
  return missing <= wild;
}

// 每次消掉最小的一张实牌。含它的顺子需要全部枚举，例如八九万等精补七万。
// 同组里有实牌可用就先用，省下的精仍能代替这张实牌参加其他组。
function standard(counts, wild, fallback, needPair, tripletsOnly) {
  if (!enoughWild(counts, wild, needPair)) return null;
  const groups = [];
  function visit(start, left, pair) {
    let t = start;
    while (t < 34 && !counts[t]) t++;
    if (t === 34) {
      if (pair && left < 2) return false;
      if (pair) left -= 2;
      for (; left > 0; left -= 3) groups.push([fallback, fallback, fallback]);
      if (pair) groups.push([fallback, fallback]);
      return true;
    }

    if (pair && counts[t] + left >= 2) {
      const used = Math.min(2, counts[t]);
      counts[t] -= used;
      const ok = visit(t, left + used - 2, false);
      counts[t] += used;
      if (ok) {
        groups.push([t, t]);
        return true;
      }
    }
    if (counts[t] + left >= 3) {
      const used = Math.min(3, counts[t]);
      counts[t] -= used;
      const ok = visit(t, left + used - 3, pair);
      counts[t] += used;
      if (ok) {
        groups.push([t, t, t]);
        return true;
      }
    }
    if (tripletsOnly) return false;
    for (const run of runs[t]) {
      const [a, b, c] = run;
      const x = Math.min(1, counts[a]), y = Math.min(1, counts[b]), z = Math.min(1, counts[c]);
      const cost = 3 - x - y - z;
      if (cost > left) continue;
      counts[a] -= x;
      counts[b] -= y;
      counts[c] -= z;
      const ok = visit(t, left - cost, pair);
      counts[a] += x;
      counts[b] += y;
      counts[c] += z;
      if (ok) {
        groups.push(run.slice());
        return true;
      }
    }
    return false;
  }
  if (!visit(0, wild, needPair)) return null;
  return groups.sort((a, b) => b.length - a.length || a[0] - b[0]);
}

function classify(counts, wild, hand, melds, jing, options) {
  if (!melds.length) {
    const sparse = scattered(counts, wild, hand, options.sevenWild);
    if (sparse) return sparse;
    const seven = pairs(counts, wild, jing);
    if (seven) return { type: '小七对', groups: seven };
  }
  if (!melds.some(m => m.type === 'chi')) {
    const big = standard(counts, wild, jing, true, true);
    if (big) return { type: '大七对', groups: big };
  }
  const normal = standard(counts, wild, jing, true, false);
  return normal && { type: '平胡', groups: normal };
}

// 先按牌面试胡，判定德国。仅在不能自然成牌时把正副精一起拿出作万能牌。
function solve(hand, melds, jing, options) {
  const counts = histogram(hand);
  const natural = classify(counts, 0, hand, melds, jing, options);
  if (natural) return { ...natural, german: true };
  if (options.natural) return null;
  const wild = takeWild(counts, jing);
  if (!wild) return null;
  const shape = classify(counts, wild, hand, melds, jing, options);
  return shape && { ...shape, german: false };
}

// 给新手展示同一种胡法时，尽量多留精作本牌。例如七八九筒中八九筒都是精，
// 这副顺子仍可原样保留。只在实际拆牌时做这一步，听牌枚举不需要。
function simplify(shape, hand, melds, jing, options) {
  const counts = histogram(hand);
  const other = secondary(jing);
  const a = counts[jing], b = counts[other];
  for (let wild = 1; wild < a + b; wild++) {
    for (let used = Math.max(0, wild - b); used <= Math.min(wild, a); used++) {
      counts[jing] = a - used;
      counts[other] = b - (wild - used);
      const candidate = classify(counts, wild, hand, melds, jing, options);
      if (candidate?.type === shape.type) return candidate.groups;
    }
  }
  return shape.groups;
}

export function win(hand, melds, jing, options = {}) {
  if (!validHand(hand, melds, jing, 14)) return null;
  const result = solve(hand, melds, jing, options);
  if (!result) return null;
  if (!result.german) result.groups = simplify(result, hand, melds, jing, options);
  // 优先用同名牌还原各组，剩下的空位用没分配的精补上。
  const counts = histogram(hand);
  const groups = result.groups.map(as => ({
    as,
    tiles: as.map(t => {
      if (!counts[t]) return -1;
      counts[t]--;
      return t;
    }),
  }));
  for (const { tiles } of groups) {
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] !== -1) continue;
      const wild = counts[jing] ? jing : secondary(jing);
      counts[wild]--;
      tiles[i] = wild;
    }
  }
  return { ...result, groups };
}

// 只扣本人手牌、副露和翻出的正精。牌河与他家副露由牌桌另行统计。
export function waits(hand, melds, jing, options = {}) {
  if (!validHand(hand, melds, jing, 13)) return [];
  const seen = histogram(hand);
  for (const { tiles } of melds) for (const t of tiles) seen[t]++;
  const trial = [...hand, 0];
  const out = [];
  for (let t = 0; t < 34; t++) {
    if (seen[t] >= (t === jing ? 3 : 4)) continue;
    trial[hand.length] = t;
    if (solve(trial, melds, jing, options)) out.push(t);
  }
  return out;
}

export function isJingDiao(hand, melds, jing) {
  if (!validHand(hand, melds, jing, 13)) return false;
  const counts = histogram(hand);
  const wild = takeWild(counts, jing);
  if (!wild) return false;
  // 预留一张精作单吊，其他牌须能组成四副牌或六对。
  return Boolean((!melds.length && pairs(counts, wild - 1, jing))
    || standard(counts, wild - 1, jing, false, false));
}
