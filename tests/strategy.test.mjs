import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseClaim, rankDiscards } from '../strategy.js';
import { waits } from '../rules.js';

const runs = [0, 1, 2, 9, 10, 11, 18, 19, 20];
const hand = [...runs, 27, 27, 6, 7, 31];

test('先保留成组的牌，听两头和正副精', () => {
  const ranks = rankDiscards(Object.freeze(hand), [], 25, [25]);
  assert.deepEqual(ranks[0].waits, [5, 8, 25, 26]);
  assert.equal(ranks[0].tile, 31);
  assert.equal(ranks[0].outs, 15);
  assert.equal(ranks[0].distance, 1);
  assert.match(ranks[0].reason, /听牌.*六万.*九万.*精牌/);
  assert.equal(ranks.length, new Set(hand).size);
  assert.deepEqual(rankDiscards(hand.toReversed(), [], 25, [25]), ranks);
});

test('牌河、副露和翻开的正精都从可胡的牌中扣除，自己的副露只扣一次', () => {
  const melds = [{ type: 'chi', tiles: [3, 4, 5], from: 3 }];
  const seen = [25, 25, 25, 25, 3, 4, 5, 5, 5, 8, 8, 8, 8, 26, 26];
  const [best] = rankDiscards(hand.slice(3), melds, 25, seen);
  assert.deepEqual(best.waits, [5, 26]);
  assert.equal(best.outs, 3);
  const dead = rankDiscards(hand.slice(3), melds, 25, [...seen, 5, 26, 26]);
  const red = dead.find(r => r.tile === 31);
  assert.deepEqual(red.waits, []);
  assert.ok(red.distance > 1);
});

test('南昌的风牌与中发白都能成顺子', () => {
  const [wind] = rankDiscards([...runs, 22, 22, 27, 30, 33], [], 25);
  assert.deepEqual(wind.waits, [25, 26, 28, 29]);
  const [dragon] = rankDiscards([...runs, 22, 22, 31, 33, 27], [], 25);
  assert.deepEqual(dragon.waits, [25, 26, 32]);
});

test('做小七对和十三烂时，建议保留的牌不同', () => {
  const pairs = [0,0, 5,5, 9,9, 16,16, 18,18, 29,31,33,23];
  const [seven] = rankDiscards(pairs, [], 25);
  assert.ok([29,31,33,23].includes(seven.tile));
  assert.equal(seven.distance, 2);
  assert.match(seven.reason, /5对.*小七对/);
  const broken = [0,3,6, 9,13,17, 18,21,24, 27,28,29,31,27];
  const [sparse] = rankDiscards(broken, [], 25);
  assert.equal(sparse.tile, 27);
  assert.deepEqual(sparse.waits, [25, 26, 30, 32, 33]);
  assert.match(sparse.reason, /十三烂/);
});

test('精吊可以等任一未见牌，保留正精或副精并解释原因', () => {
  for (const wild of [25, 26]) {
    const rows = rankDiscards([...runs, 22, 22, 22, wild, 33], [], 25, [25]);
    assert.equal(rows[0].tile, 33);
    assert.equal(rows[0].waits.length, 34);
    assert.equal(rows[0].outs, 121);
    assert.match(rows[0].reason, /精吊/);
    assert.match(rows.find(row => row.tile === wild).reason, /任意/);
  }
});

test('吃碰能进入听牌时选择原动作，不为吃牌放弃十三烂或锁死精牌', () => {
  const chi = { type:'chi', tiles:[21,22,23], take:[21,23], from:3 };
  const peng = { type:'peng', tiles:[21,21,21], take:[21,21], from:1 };
  assert.equal(chooseClaim([...runs,21,23,27,33], [], 25, [25,22], [chi]), chi);
  assert.equal(chooseClaim([...runs,21,21,27,33], [], 25, [25,21], [peng]), peng);
  assert.equal(chooseClaim([...runs,21,21,27,33], [], 21, [21,21], [peng]), null);
  const winds = { type:'chi', tiles:[27,28,29], take:[27,28], from:3 };
  const scattered = [0,3,6, 9,13,17, 18,21,24, 27,28,29,31];
  assert.equal(chooseClaim(scattered, [], 25, [25,29], [winds]), null);
});

test('明杠、暗杠、补杠正确计算补牌前的手牌张数，不修改已有副露', () => {
  const kong = { type:'gang', take:[22,22,22], tiles:[22,22,22,22], from:3 };
  const closed = { ...kong, type:'anGang', take:kong.tiles, from:0 };
  const add = { ...kong, type:'buGang', take:[22] };
  const melds = Object.freeze([Object.freeze({ type:'peng', tiles:[22,22,22], from:3 })]);
  assert.equal(chooseClaim([...runs,22,22,22,33], [], 25, [25,22], [kong]), kong);
  assert.equal(chooseClaim([...runs,22,22,22,22,33], [], 25, [25], [closed]), closed);
  assert.equal(chooseClaim([...runs,22,33], melds, 25, [25,22,22,22], [add]), add);
});

test('随机牌局的所有出牌与逐张试胡的结果一致', () => {
  let seed = 353;
  for (let i = 0; i < 60; i++) {
    const wall = Array.from({ length: 136 }, (_, j) => j % 34);
    const take = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return wall.splice(seed % wall.length, 1)[0];
    };
    const jing = take();
    const held = Array.from({ length: 14 }, take);
    const visible = [jing, ...Array.from({ length: i }, take)];
    for (const row of rankDiscards(held, [], jing, visible)) {
      const rest = held.slice();
      rest.splice(rest.indexOf(row.tile), 1);
      const possible = waits(rest, [], jing).filter(t => wall.includes(t));
      assert.deepEqual(row.waits, possible);
      assert.equal(row.distance === 1, possible.length > 0);
      assert.ok(row.reason && row.reason.length <= 60);
    }
  }
});
