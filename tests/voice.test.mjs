import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { callFor, createAnnouncer } from '../voice.js';
import { name } from '../tiles.js';
import { autoStep, createGame, discard, ownActions, ranks, recommend, respond } from '../game.js';

const asset = file => readFileSync(new URL('../voices/' + file, import.meta.url));
const index = JSON.parse(asset('index.json'));
const tiles = Array.from({ length: 34 }, (_, tile) => name(tile));
const melds = { chi: '吃', peng: '碰', gang: '杠', anGang: '暗杠', buGang: '补杠' };
const wins = ['自摸', '杠上开花', '抢杠胡', '天胡', '地胡'];
const needed = [...tiles, ...Object.values(melds), '胡了', ...wins];

test('四个声部的 MP3 互不相同，均含全部牌名与动作，片段不重叠、不超出录音长度', () => {
  assert.equal(index.length, 4);
  const hashes = new Set();
  for (const [who, dictionary] of index.entries()) {
    const audio = asset(who + '.mp3');
    hashes.add(createHash('sha256').update(audio).digest('hex'));
    // 本项目的 MP3 是 MPEG-2 Layer III，24 kHz 单声道，每帧 576 个采样。
    // 用首帧 Info 里的帧数和音频字节数检查末尾截断，无需安装 ffmpeg。
    const info = audio.indexOf('Info');
    assert.ok(info >= 13);
    const header = info - 13;
    assert.equal(audio.readUInt16BE(header), 0xfff3);
    assert.equal((audio[header + 2] >> 2) & 3, 1);
    assert.equal(audio.readUInt32BE(info + 4) & 3, 3);
    const lengthMs = audio.readUInt32BE(info + 8) * 576 / 24;
    assert.ok(header + audio.readUInt32BE(info + 12) <= audio.length);
    for (const word of needed) assert.ok(dictionary[word], who + ' 缺少 ' + word);
    let end = 0;
    const clips = Object.entries(dictionary).sort((a, b) => a[1][0] - b[1][0]);
    for (const [word, [start, duration]] of clips) {
      const label = who + ' ' + word;
      assert.ok(Number.isInteger(start) && start >= end + 50, label + ' 前间隔过短');
      assert.ok(Number.isInteger(duration) && duration > 0, label + ' 缺少时长');
      end = start + duration;
      assert.ok(end <= lengthMs, label + ' 超出录音长度');
    }
  }
  assert.equal(hashes.size, 4);
});

test('每位玩家的 34 张出牌、吃碰杠及特殊胡法都按实际行动人播报', () => {
  for (let who = 0; who < 4; who++) {
    for (const [tile, word] of tiles.entries()) {
      assert.deepEqual(callFor({ who, kind: 'discard', tile }), { who, word });
    }
    for (const [kind, word] of Object.entries(melds)) {
      assert.deepEqual(callFor({ who, kind, tile: 0 }), { who, word });
    }
    const hu = { who, kind: 'hu', tile: 0 };
    assert.deepEqual(callFor(hu), { who, word: '胡了' });
    for (const mode of ['点炮胡', ...wins]) {
      const result = { id: who, mode, from: (who + 3) % 4 };
      assert.deepEqual(callFor(hu, result), { who, word: mode === '点炮胡' ? '胡了' : mode });
    }
  }
});

test('摸牌、补摸、过牌和非出牌记录一律静音，即便事件中有牌名', () => {
  for (let who = 0; who < 4; who++) {
    for (const kind of ['draw', 'supplement', 'start', 'pass', 'select', 'claim']) {
      for (const tile of [undefined, 0, 33]) {
        assert.equal(callFor({ who, kind, tile, detail: '隐蔽信息' }, null), null);
      }
    }
  }
});

test('五个教学局逐步核对四人报牌顺序，跳过开局历史和杠后补摸', () => {
  const traces = [
    '0北风 1七条 0碰 0六万 1白板 3碰 3四筒 0吃 0七万 1吃 1八万 2暗杠 2五筒 3五条 0胡了',
    '0北风 1碰 1白板 2白板 3二筒 0碰 0六万 1九条 2西风 3三筒 0七万 1八万 2东风 3二条 0吃 0八筒 1吃 1五筒 2吃 2二条 3七万 0六条 1西风 2一筒 3八筒 0补杠 0杠上开花',
    '0九筒 1红中 2九万 3六万 0红中 1四万 2九条 3八条 0自摸',
    '0九筒 1九条 2一条 3四筒 0碰 0白板 1二条 2一万 3红中 0自摸',
    '0白板 1红中 2一条 3白板 0四万 1二筒 2四万 3一筒 0自摸',
  ];
  for (const [course, expected] of traces.entries()) {
    const s = createGame({ lesson: true, course });
    const spoken = [];
    for (let i = 0; !s.result; i++) {
      assert.ok(i < 200);
      const previous = s.log.length;
      if (s.phase === 'claim' || (s.phase === 'discard' && s.turn === 0)) {
        const choices = s.phase === 'claim' ? s.prompt.choices : ownActions(s);
        const action = recommend(s, 0, choices);
        if (action || s.phase === 'claim') respond(s, choices.indexOf(action));
        else discard(s, ranks(s)[0].tile);
      } else autoStep(s);
      for (const event of s.log.slice(previous)) {
        const call = callFor(event, s.result);
        if (call) spoken.push(call.who + call.word);
      }
    }
    assert.equal(spoken.join(' '), expected);
  }
});

// 模拟浏览器异步解码，记录播放节点的实际排期，不依赖扬声器或系统语音库。
function audioFixture() {
  const clips = [0, 1, 2, 3].map(who => ({ 北风: [100, 500 + who * 50] }));
  const bank = { index: clips, mp3: clips.map((_, i) => btoa(String.fromCharCode(i))) };
  const nodes = [], pending = [];
  const ctx = {
    currentTime: 1,
    createGain: () => ({ gain: {}, connect() {} }),
    decodeAudioData(bytes, resolve) {
      const who = new Uint8Array(bytes)[0];
      pending.push(() => resolve({ who, duration: 0.74 + who * 0.05 }));
    },
    createBufferSource() {
      return {
        playbackRate: {}, connect() {}, disconnect() {},
        start(time, offset, length) { nodes.push({ node: this, time, offset, length }); },
        stop() { this.stopped = true; },
      };
    },
  };
  const audio = createAnnouncer(ctx, bank);
  return { audio, nodes, pending };
}

test('同一张牌按座次选择独立录音，快速模式连续报牌没有重叠', async () => {
  const { audio, nodes, pending } = audioFixture();
  const seats = [0, 3, 1, 2];
  const jobs = seats.map(who => audio.say({ who, word: '北风' }, true));
  for (const job of jobs) {
    await new Promise(resolve => setImmediate(resolve));
    pending.shift()();
    await job;
  }
  assert.deepEqual(nodes.map(x => x.node.buffer.who), seats);
  let end = 0;
  for (const { node, time, offset, length } of nodes) {
    assert.equal(offset, 0.1);
    assert.ok(time >= end);
    assert.ok(node.playbackRate.value > 1);
    end = time + length / node.playbackRate.value;
  }
  assert.ok(audio.remaining() > 0);
  audio.stop();
  assert.ok(nodes.every(x => x.node.stopped));
  assert.equal(audio.remaining(), 0);
});

test('悔牌或静音后才解码完成的旧播报不会混入新一轮', async () => {
  const { audio, nodes, pending } = audioFixture();
  const stale = audio.say({ who: 0, word: '北风' });
  await new Promise(resolve => setImmediate(resolve));
  audio.stop();
  const fresh = audio.say({ who: 1, word: '北风' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(pending.length, 2);
  pending[1]();
  await fresh;
  pending[0]();
  await stale;
  assert.deepEqual(nodes.map(x => x.node.buffer.who), [1]);
});
