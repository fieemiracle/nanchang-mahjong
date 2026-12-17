import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, discard, autoStep, ownActions, respond, recommend, ranks,
  rng, visible, readyTiles,
} from '../game.js';
import { win } from '../rules.js';

function checkTable(s) {
  const counts = new Array(34).fill(0);
  const physical = [...s.wall, ...s.reserve, ...visible(s), ...s.players.flatMap(p => p.hand)];
  assert.equal(physical.length, 136);
  for (const t of physical) counts[t]++;
  assert.deepEqual(counts, new Array(34).fill(4));
  assert.equal(s.reserve.length, 33);
  for (const [id, p] of s.players.entries()) {
    const extra = (s.phase === 'discard' && s.turn === id)
      || (s.phase === 'claim' && s.pending.kong && s.pending.from === id)
      || s.result?.id === id;
    assert.equal(p.hand.length + p.melds.length * 3, extra ? 14 : 13);
  }
  if (s.phase === 'discard' && s.drawn !== null) {
    assert.equal(s.players[s.turn].hand.at(-1), s.drawn);
  }
}

const runs = [0, 1, 2, 9, 10, 11, 18, 19, 20];
const waiting = [...runs, 21, 23, 27, 27]; // 等五条（22）嵌张，亦能吃
const chowing = [...runs, 21, 23, 27, 33];
const punging = [...runs, 22, 22, 27, 33];
const quiet = [3, 4, 6, 8, 12, 14, 16, 17, 28, 29, 30, 31, 32];

// 指定几手牌，剩下的牌从整副中扣出，避免用不可能出现的第五张牌做测试。
function position({ hands = {}, turn = 3, extra = 22, first = false, upgrade = false,
  front = 7, empty = false, ron = 'all' } = {}) {
  const s = createGame({ dealer: turn, random: rng(19), options: { ron } });
  s.jing = 25;
  s.drawn = extra;
  s.players.forEach((p, id) => { p.hand = [...(hands[id] ?? quiet)]; });
  const active = s.players[turn];
  active.hand.push(extra);
  if (upgrade) active.melds.push({ type: 'peng', tiles: [22, 22, 22], from: (turn + 1) % 4 });
  if (!first) s.players[(turn + 3) % 4].river.push(5);
  const rest = Array.from({ length: 136 }, (_, i) => i % 34);
  for (const t of [...visible(s), ...s.players.flatMap(p => p.hand), front]) {
    const index = rest.indexOf(t);
    assert.notEqual(index, -1, '测试牌局中有多余的牌 ' + t);
    rest.splice(index, 1);
  }
  s.reserve = rest.splice(0, 33);
  s.wall = [front, ...rest];
  if (empty) {
    s.wall.splice(0).forEach((t, i) => s.players[i % 4].river.push(t));
  }
  s.count = s.players.reduce((n, p) => n + p.river.length + p.melds.length, 0);
  checkTable(s);
  return s;
}

function offer(s, tile = 22) {
  discard(s, tile);
  assert.equal(s.phase, 'resolve');
  checkTable(s);
  autoStep(s);
  checkTable(s);
  return s;
}

function take(s, type) {
  const actions = s.phase === 'claim' ? s.prompt.choices : ownActions(s);
  const index = actions.findIndex(a => a.type === type);
  assert.notEqual(index, -1, '应可执行 ' + type);
  respond(s, index);
  checkTable(s);
}

test('随机开局和教学局发牌、海底、牌墙正确，电脑摸牌不公开', () => {
  for (let dealer = 0; dealer < 4; dealer++) {
    const s = createGame({ dealer, random: rng(99) });
    checkTable(s);
    assert.equal(s.turn, dealer);
    assert.equal(s.wall.length, 49);
    assert.equal(visible(s).length, 1);
    assert.equal(s.log.at(-1).tile, dealer ? undefined : s.drawn);
  }
  const lesson = createGame({ lesson: true });
  checkTable(lesson);
  assert.equal(lesson.count, 12);
  assert.equal(lesson.wall.length, 37);
  assert.deepEqual(lesson, createGame({ lesson: true }));
});

test('非法出牌不改变牌局，正常出牌后下家从墙尾摸牌', () => {
  const s = position({ turn: 0 });
  const before = structuredClone(s);
  assert.throws(() => discard(s, 33));
  assert.deepEqual(s, before);
  const expected = s.wall.at(-1);
  discard(s, 22);
  assert.deepEqual(s.last, { id: 0, t: 22 });
  assert.deepEqual(s.players[0].river, [22]);
  assert.throws(() => discard(s, 3));
  autoStep(s);
  checkTable(s);
  assert.equal(s.turn, 1);
  assert.equal(s.drawn, expected);
  assert.equal(s.wall.length, before.wall.length - 1);
  assert.equal(s.log.at(-1).tile, undefined);
});

test('只吃上家，可以碰对家，吃碰之后不摸牌也不能直接自摸', () => {
  const other = offer(position({ hands: { 0: chowing }, turn: 2 }));
  assert.equal(other.phase, 'discard');
  assert.equal(other.turn, 3);
  for (const [turn, hand, type] of [[3, chowing, 'chi'], [2, punging, 'peng']]) {
    const s = offer(position({ hands: { 0: hand }, turn }));
    const n = s.wall.length;
    assert.equal(s.phase, 'claim');
    assert.throws(() => discard(s, 27));
    take(s, type);
    assert.equal(s.turn, 0);
    assert.equal(s.drawn, null);
    assert.equal(s.wall.length, n);
    assert.equal(s.players[turn].river.length, 0);
    assert.equal(s.players[0].melds[0].type, type);
    assert.deepEqual(ownActions(s), []);
  }
});

test('胡优先于碰，碰优先于吃，放弃胡时继续执行电脑的碰', () => {
  const hands = { 0: waiting, 1: punging };
  const s = offer(position({ hands }));
  assert.deepEqual(s.prompt.choices.map(c => c.type), ['hu']);
  assert.equal(s.prompt.alternative.action.type, 'peng');
  take(s, 'hu');
  assert.equal(s.result.id, 0);
  assert.equal(s.result.mode, '点炮胡');
  assert.equal(s.players[3].river.length, 0);

  const pass = offer(position({ hands }));
  respond(pass, -1);
  checkTable(pass);
  assert.equal(pass.turn, 1);
  assert.equal(pass.players[1].melds[0].type, 'peng');

  const low = offer(position({ hands: { 0: chowing, 1: punging } }));
  assert.equal(low.phase, 'discard');
  assert.equal(low.turn, 1);
  assert.equal(low.players[1].melds[0].type, 'peng');
});

test('两家同时能胡按出牌顺序截胡，首张点炮算地胡', () => {
  const hands = { 0: waiting, 1: waiting };
  const near = offer(position({ hands, first: true }));
  assert.equal(near.prompt.choices[0].mode, '地胡');
  respond(near, -1);
  checkTable(near);
  assert.equal(near.result.id, 1);
  assert.equal(near.result.mode, '地胡');
  const distant = offer(position({ hands: { 0: waiting, 3: waiting }, turn: 2 }));
  assert.equal(distant.result.id, 3);
});

test('自摸与特殊点炮选项会限制接炮，不影响吃牌', () => {
  const withJing = [...waiting.slice(0, -1), 25];
  for (const [ron, hand, canWin] of [
    ['all', withJing, true], ['special', withJing, false],
    ['special', waiting, true], ['self', waiting, false],
  ]) {
    const s = offer(position({ hands: { 0: hand }, ron }));
    assert.equal(s.prompt.choices.some(c => c.type === 'hu'), canWin);
    assert.ok(s.prompt.choices.some(c => c.type === 'chi'));
    const expected = s.wall.at(-1);
    respond(s, -1);
    assert.equal(s.turn, 0);
    assert.equal(s.drawn, expected);
    checkTable(s);
  }
});

test('庄家起手能天胡，不能暗杠。后续明杠或暗杠均从墙头补摸，能杠上开花', () => {
  const sky = position({ hands: { 0: waiting }, turn: 0, first: true });
  take(sky, 'hu');
  assert.equal(sky.result.mode, '天胡');
  const three = [...runs, 22, 22, 22, 27];
  const start = position({ hands: { 0: three }, turn: 0, first: true });
  assert.ok(!ownActions(start).some(a => a.type === 'anGang'));
  for (const turn of [0, 3]) {
    const s = position({ hands: { 0: three }, turn, front: 27 });
    const n = s.wall.length;
    if (turn) offer(s);
    take(s, turn ? 'gang' : 'anGang');
    assert.equal(s.wall.length, n - 1);
    assert.equal(s.drawn, 27);
    assert.equal(s.afterKong, true);
    assert.equal(s.players[0].melds[0].tiles.length, 4);
    take(s, 'hu');
    assert.equal(s.result.mode, '杠上开花');
  }
});

test('可抢补杠且只能胡，抢杠后原碰保留，放弃后再完成杠并补摸', () => {
  for (const pass of [false, true]) {
    const s = position({ hands: { 0: waiting, 3: quiet.slice(0, 10) }, upgrade: true });
    const n = s.wall.length;
    take(s, 'buGang');
    assert.equal(s.phase, 'claim');
    assert.deepEqual(s.prompt.choices.map(c => c.type), ['hu']);
    assert.equal(s.wall.length, n);
    assert.equal(s.players[3].melds[0].type, 'peng');
    if (!pass) {
      take(s, 'hu');
      assert.equal(s.result.mode, '抢杠胡');
      assert.equal(s.result.from, 3);
      assert.equal(s.players[3].melds[0].type, 'peng');
      assert.equal(s.wall.length, n);
    } else {
      respond(s, -1);
      checkTable(s);
      assert.equal(s.players[3].melds[0].type, 'buGang');
      assert.equal(s.wall.length, n - 1);
      assert.equal(s.turn, 3);
      assert.equal(s.drawn, 7);
    }
  }
});

test('墙空不允许杠牌，最后出牌仍能接炮，无响应则流局', () => {
  const three = [...runs, 22, 22, 22, 27];
  const last = position({ hands: { 0: three }, turn: 0, empty: true });
  assert.ok(!ownActions(last).some(a => a.type === 'anGang'));
  const offered = offer(position({ hands: { 0: three }, empty: true }));
  assert.ok(!offered.prompt.choices.some(a => a.type === 'gang'));
  assert.ok(offered.prompt.choices.some(a => a.type === 'peng'));
  const ron = offer(position({ hands: { 0: waiting }, empty: true }));
  take(ron, 'hu');
  assert.equal(ron.result.id, 0);
  const drawn = offer(position({ empty: true }));
  assert.equal(drawn.phase, 'end');
  assert.equal(drawn.result.mode, '流局');
  assert.equal(drawn.result.id, -1);
  const frozen = structuredClone(drawn);
  autoStep(drawn);
  respond(drawn, 0);
  assert.deepEqual(drawn, frozen);
});

test('听牌只扣公开牌和本家手牌，不偷看其他三家或海底', () => {
  const s = position({ hands: { 0: waiting } });
  assert.deepEqual(readyTiles(s), [22, 25, 26]);
  for (let i = 0; i < s.reserve.length; i++) {
    if (s.reserve[i] !== 25) continue;
    const j = s.wall.findIndex(t => t !== 25);
    [s.reserve[i], s.wall[j]] = [s.wall[j], s.reserve[i]];
  }
  while (s.wall.includes(25)) {
    s.players[2].river.push(...s.wall.splice(s.wall.indexOf(25), 1));
    s.count++;
  }
  checkTable(s);
  assert.deepEqual(readyTiles(s), [22, 26]);
});

test('20 局固定种子完整对局，每次动作后四家牌数与 136 张实牌守恒', () => {
  for (let i = 0; i < 20; i++) {
    const s = createGame({ dealer: i % 4, random: rng(i + 1),
      options: { ron: ['all', 'self', 'special'][i % 3], sevenWild: i % 2 === 0 } });
    checkTable(s);
    for (let n = 0; s.phase !== 'end'; n++) {
      assert.ok(n < 300, '牌局未结束，种子 ' + (i + 1));
      if (s.phase === 'claim' || (s.phase === 'discard' && s.turn === 0)) {
        const choices = s.phase === 'claim' ? s.prompt.choices : ownActions(s);
        const a = choices.length ? recommend(s, 0, choices) : null;
        if (a || s.phase === 'claim') respond(s, choices.indexOf(a));
        else discard(s, ranks(s)[0].tile);
      } else autoStep(s);
      checkTable(s);
    }
    if (s.result.id === -1) {
      assert.equal(s.wall.length, 0);
      continue;
    }
    const p = s.players[s.result.id];
    assert.deepEqual(win(p.hand, p.melds, s.jing, s.options), s.result.shape);
    if (s.options.ron === 'self') assert.equal(s.result.from, s.result.id);
  }
});

test('跟随五个练习的提示能亲手完成对应牌型，中途保存恢复也能正确响应', ()=>{
 const routes=[
  [30,'peng',5,'chi',6,'hu'],
  [30,'peng',5,6,'chi',16,23,'buGang','hu'],
  [17,31,'pass','hu'],
  [17,'peng',33,'hu'],
  [33,'pass',3,'hu'],
 ];
 for(let course=0;course<routes.length;course++){
  let s=createGame({lesson:true,course}),trace=[];
  for(let i=0;!s.result;i++){
   assert.ok(i<200);
   s=JSON.parse(JSON.stringify(s));
   if(s.phase==='claim'||(s.phase==='discard'&&!s.turn)){
    const choices=s.phase==='claim'?s.prompt.choices:ownActions(s);
    const a=recommend(s,0,choices);
    if(a||s.phase==='claim'){
     trace.push(a?.type??'pass');
     respond(s,choices.indexOf(a));
    }else{
     const tile=ranks(s)[0].tile;
     trace.push(tile);
     discard(s,tile);
    }
   }else autoStep(s);
   checkTable(s);
  }
  assert.deepEqual(trace,routes[course]);
  assert.equal(s.result.id,0);
  assert.equal(s.result.shape.type,['平胡','平胡','小七对','大七对','七星十三烂'][course]);
  if(course===1)assert.equal(s.result.mode,'杠上开花');
 }
});
