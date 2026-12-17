import test from 'node:test';
import assert from 'node:assert/strict';
import { secondary, sequences, chiOptions, win, waits, isJingDiao } from '../rules.js';

const sorted = arr => [...arr].sort((a, b) => a - b);
const meld = (type, ...tiles) => ({ type, tiles, from: 1 });
const normal = [0, 1, 2, 9, 10, 11, 27, 28, 30, 31, 32, 33, 7, 7];

test('副精在各门内循环，风牌与三元牌分开', () => {
  assert.deepEqual([0, 8, 17, 26, 27, 30, 31, 33].map(secondary), [1, 0, 9, 18, 28, 27, 32, 31]);
});

test('吃牌按本牌，吃法不重复，不跨门，风任三，箭须齐', () => {
  assert.deepEqual(chiOptions([1, 2, 2, 4, 5, 7], 3), [[1, 2], [2, 4], [4, 5]]);
  assert.deepEqual(chiOptions([7, 9], 8), []);
  assert.deepEqual(chiOptions([27, 28, 30, 31], 29), [[27, 28], [27, 30], [28, 30]]);
  assert.deepEqual(chiOptions([29, 30, 32], 31), []);
  assert.deepEqual(sequences(32), [[31, 32, 33]]);
});

test('普通胡含字牌顺子，正、副精都作本牌也算德国', () => {
  const result = win(normal, [], 0);
  assert.equal(result.type, '平胡');
  assert.equal(result.german, true);
  assert.equal(result.groups.length, 5);
  assert.deepEqual(result.groups.at(-1).as, [7, 7]);
  assert.ok(result.groups.every(g => g.as.every((t, i) => t === g.tiles[i])));
  assert.deepEqual(result, win(normal, [], 0, { natural: true }));
});

test('精可在顺子前补牌，拆组保留真实手牌', () => {
  for (const wild of [21, 22]) {
    const hand = [7, 8, 9, 10, 11, 27, 28, 30, 31, 32, 33, 4, 4, wild];
    const result = win(hand, [], 21);
    assert.equal(result.german, false);
    assert.deepEqual(result.groups[0], { as: [6, 7, 8], tiles: [wild, 7, 8] });
    assert.deepEqual(sorted(result.groups.flatMap(g => g.tiles)), sorted(hand));
    assert.equal(win(hand, [], 21, { natural: true }), null);
    assert.deepEqual(waits(hand.slice(0, -1), [], 21), [6, 21, 22]);
    assert.deepEqual(waits(hand.slice(0, -1), [], 21, { natural: true }), [6]);
  }
});

test('教学拆组优先保留能按本牌使用的精', () => {
  const hand = [20, 20, 20, 7, 7, 7, 15, 16, 17, 16, 11, 12, 32, 32];
  const { groups } = win(hand, [], 16);
  const changes = groups.flatMap(g => g.tiles.filter((t, i) => t !== g.as[i]));
  assert.deepEqual(changes, [16]);
  assert.ok(groups.some(g => g.tiles.join(',') === '15,16,17'));
});

test('小七对门清，大七对允许碰杠但不能吃', () => {
  const pairs = [0, 0, 12, 12, 21, 21, 27, 27, 33, 33, 8, 8];
  assert.equal(win([...pairs, 30, 18], [], 18).type, '小七对');
  assert.equal(win([...pairs, 30, 30], [], 18).german, true);
  const hand = [0, 0, 0, 12, 12, 12, 21, 21];
  const kong = meld('anGang', 27, 27, 27, 27);
  const pung = meld('peng', 33, 33, 33);
  assert.equal(win(hand, [kong, pung], 1).type, '大七对');
  assert.equal(win(hand, [kong, meld('chi', 33, 31, 32)], 1).type, '平胡');
  assert.equal(win([0, 0, 12, 12, 21, 21, 8, 8], [kong, pung], 1), null);
});

test('十三烂同门相差至少 3，七星默认要求七张真实字牌', () => {
  const base = [0, 3, 7, 9, 12, 16, 20, 27, 28, 29, 31, 32, 33];
  assert.equal(win([...base, 23], [], 4).type, '十三烂');
  assert.equal(win([...base, 22], [], 4), null);
  assert.equal(win([...base, 32], [], 4), null);
  assert.equal(win([...base, 30], [], 31).type, '七星十三烂');
  assert.equal(win([...base, 4], [], 4).type, '十三烂');
  const wild = win([...base, 4], [], 4, { sevenWild: true });
  assert.equal(wild.type, '七星十三烂');
  assert.equal(wild.german, false);
  assert.equal(wild.groups.at(-1).tiles[3], 4);
  assert.equal(wild.groups.at(-1).as[3], 30);
});

test('精吊要能留一张精，余下四组或六对均成立', () => {
  const before = [...normal.slice(0, -2), 21];
  assert.equal(isJingDiao(before, [], 21), true);
  assert.equal(waits(before, [], 21).length, 34);
  assert.equal(isJingDiao(before, [], 7), false);
  assert.equal(isJingDiao([0, 0, 12, 12, 21, 21, 27, 27, 33, 33, 8, 8, 19], [], 18), true);
  assert.equal(isJingDiao([7, 8, 9, 10, 11, 27, 28, 30, 31, 32, 33, 4, 21], [], 21), false);
});

test('余牌排除本人用尽的正精、普通牌和副露，不篡改手牌', () => {
  const hand = Object.freeze([0, 1, 2, 9, 10, 11, 21]);
  const open = [meld('gang', 7, 7, 7, 7), meld('peng', 20, 20, 20)];
  const waiting = waits(hand, open, 20);
  assert.equal(waiting.length, 32);
  assert.ok(!waiting.includes(7) && !waiting.includes(20));
  assert.equal(win([...hand, 20], open, 20), null);
  assert.equal(win([...hand, 7], open, 20), null);
  assert.equal(win(hand, open, 20), null);
  assert.deepEqual(waits(normal, [], 1), []);
});

test('非法副露、牌值、长度不判胡', () => {
  assert.equal(win(normal.slice(3), [meld('chi', 1, 1, 1)], 24), null);
  assert.equal(win(normal.slice(3), [meld('peng', 0, 1, 2)], 24), null);
  assert.equal(win([...normal.slice(1), 34], [], 24), null);
  assert.equal(win([...normal.slice(1), -1], [], 24), null);
  assert.equal(win(normal.slice(1), [], 24), null);
  assert.equal(win([1, 1], [], 24), null);
});

test('从已知胡牌替换精，拆组后仍为同一副实牌', () => {
  let seed = 17;
  function random(n) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor(seed / 2 ** 32 * n);
  }
  for (let i = 0; i < 500; i++) {
    const jing = random(34), other = secondary(jing), pair = random(34);
    const hand = [pair, pair];
    for (let n = 0; n < 4; n++) {
      const t = random(34), runs = sequences(t);
      hand.push(...(random(2) ? [t, t, t] : runs[random(runs.length)]));
    }
    for (let n = random(8); n > 0; n--) hand[random(14)] = random(2) ? jing : other;
    if (hand.some(t => hand.filter(u => u === t).length > (t === jing ? 3 : 4))) continue;
    const result = win(hand, [], jing);
    assert.ok(result);
    assert.deepEqual(sorted(result.groups.flatMap(g => g.tiles)), sorted(hand));
    for (const { tiles, as } of result.groups) {
      assert.ok(tiles.every((t, i) => t === as[i] || (!result.german && (t === jing || t === other))));
      if (!result.type.includes('烂')) {
        assert.ok(as.every(t => t === as[0]) || sequences(as[0]).some(run => run.every((t, i) => t === as[i])));
      }
    }
  }
});
