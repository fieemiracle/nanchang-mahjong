import { win, chiOptions, secondary, isJingDiao, waits } from './rules.js';
import { rankDiscards, chooseClaim } from './strategy.js';
import { name } from './tiles.js';

export const labels = ['你','阿柴','团团','小橘'];
export const verbs = {chi:'吃',peng:'碰',gang:'明杠',anGang:'暗杠',buGang:'补杠',hu:'胡',pass:'过'};
export const winds = '东南西北';
export const seats = ['自己','下家','对家','上家'];
export const explain = {
  chi:'吃只能接上家打的牌。用手里的两张和它凑成顺子，亮出这一组，再打出一张。',
  peng:'碰可以接任何一家打的牌。用手里相同的两张，和它凑成三张一样的刻子，再打一张。',
  gang:'手里已有三张相同的牌，接别人打出的第四张就是明杠。杠后补摸一张。',
  anGang:'自己摸齐四张相同的牌就能暗杠。本桌杠牌要亮出，杠后补摸一张。',
  buGang:'碰过以后又摸到了第四张，能加在原来那组上补杠。别人可以抢杠胡。',
  hu:'凑齐符合规则的组合就能胡牌。这一局到这里结束，接着可以看每一组是怎样凑出来的。',
};
const sorted = a => a.sort((a,b)=>a-b);
const amount = (a,t) => a.filter(v=>v===t).length;
const repeat = (t,n) => Array(n).fill(t);
const next = i => (i+1)%4;
const remove = (a,t) => {
  const k=a.indexOf(t);
  if(k===-1) throw new Error('牌不在手中');
  return a.splice(k,1)[0];
};
export const visible = s => [s.jing,...s.players.flatMap(p=>[...p.river,...p.melds.flatMap(m=>m.tiles)])];
export const isWild = (s,t) => t===s.jing || t===secondary(s.jing);
export function readyTiles(s,id=0){
  const p=s.players[id], seen=[...visible(s),...p.hand];
  return waits(p.hand,p.melds,s.jing,s.options).filter(t=>amount(seen,t)<4);
}
function record(s,who,kind,tile,detail,tiles) {
  s.log.push({who,kind,tile,detail,tiles});
}
export function rng(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
function shuffle(a,random){
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
const intro=[0,1,2,5,6,10,10,13,14,20,21,24,30,24];
export const lessons=[
  {title:'吃、碰与胡牌',hint:'从打出一张牌开始，认识顺子、刻子和将。',seed:9807,jing:31,hand:intro},
  {title:'补杠与精牌',hint:'试试碰完再杠，看看精是怎样补缺的。',seed:22443,jing:31,hand:intro},
  {title:'小七对',hint:'练习留住对子，判断什么时候该放弃碰牌。',hand:[1,1,6,6,9,9,14,14,21,21,25,27,31,17],jing:11,seed:57},
  {title:'大七对',hint:'也叫碰碰胡，练习把相同的牌凑成三张。',hand:[1,1,1,6,6,6,12,12,17,23,23,23,30,33],jing:20,seed:876},
  {title:'七星十三烂',hint:'试着把牌留得分散，凑齐七种不同的字牌。',hand:[0,3,10,13,20,27,28,29,30,31,32,33,33,3],jing:4,seed:5},
];
export function createGame({lesson=false,course=0,dealer=0,round=1,options={},random=lesson?rng(lessons[course].seed):Math.random}={}){
  const deck=Array.from({length:136},(_,i)=>Math.floor(i/4));
  const players=Array.from({length:4},()=>({hand:[],melds:[],river:[]}));
  const s={players,round,lesson,course,options:{ron:'all',sevenWild:false,...options},dealer:lesson?0:dealer,
    phase:'discard',log:[],count:0,afterKong:false,last:null,drawn:null,prompt:null,result:null};
  // A fixed, legal mid-round position. No further intervention once play starts.
  if(lesson){
    s.jing=remove(deck,lessons[course].jing);
    players[0].hand=lessons[course].hand.map(t=>remove(deck,t));
    const rivers=[[8,27,17],[33,18,7],[29,9,26],[28,11,3]];
    rivers.forEach((r,id)=>{players[id].river=r.map(t=>remove(deck,t))});
    s.count=12;
    s.log.push({who:0,kind:'start',detail:'这局从第 4 轮开始。你是庄家，手里有 14 张牌。先打出一张，留下 13 张。'});
    for(let i=1;i<4;i++) record(s,i,'discard',rivers[i][2],discardDetail(s,i,rivers[i][2]));
  }
  shuffle(deck,random);
  if(!lesson) s.jing=deck.pop();
  for(const p of players) if(!p.hand.length) p.hand=sorted(deck.splice(0,13));
  s.turn=s.dealer;
  if(!lesson) players[s.dealer].hand.push(deck.pop());
  s.drawn=players[s.dealer].hand.at(-1);
  s.reserve=deck.splice(0,33); // 17 墩海底中已翻开正精一张
  s.wall=deck;
  if(!lesson) record(s,s.dealer,'start',undefined,labels[s.dealer]+'坐庄，起手 14 张，先打一张。其他三家各 13 张。');
  record(s,s.turn,'draw',s.turn===0?s.drawn:undefined,lesson?'最右边是你刚摸的牌。选一张用处小的打出，尽量保留顺子和对子。':'庄家起手多一张，所以不用摸牌就可以先打。');
  return s;
}
function selfWin(s,id){
  if(s.drawn===null) return null;
  const p=s.players[id], shape=win(p.hand,p.melds,s.jing,s.options);
  if(!shape) return null;
  const mode=!s.count?'天胡':s.afterKong?'杠上开花':'自摸';
  const diao=!!s.count && isJingDiao(p.hand.slice(0,-1),p.melds,s.jing);
  return {type:'hu',shape,mode,diao,from:id,tile:s.drawn};
}
function ronWin(s,id,t,from,robbing){
  if(s.options.ron==='self') return null;
  const p=s.players[id], shape=win([...p.hand,t],p.melds,s.jing,s.options);
  if(!shape) return null;
  if(s.options.ron==='special' && shape.type==='平胡' && !shape.german && !robbing && s.count>1) return null;
  return {type:'hu',shape,from,tile:t,mode:robbing?'抢杠胡':s.count===1?'地胡':'点炮胡'};
}
function calls(s,id,from,t,robbing){
  const p=s.players[id], choices=[];
  const h=ronWin(s,id,t,from,robbing);
  if(h) choices.push(h);
  if(robbing) return choices;
  const n=amount(p.hand,t);
  if(n===3 && s.wall.length) choices.push({type:'gang',from,tiles:repeat(t,4),take:repeat(t,3)});
  if(n>=2) choices.push({type:'peng',from,tiles:repeat(t,3),take:[t,t]});
  if(next(from)===id) for(const take of chiOptions(p.hand,t)){
    choices.push({type:'chi',from,take,tiles:sorted([...take,t])});
  }
  return choices;
}
export function ownActions(s){
  if(s.phase!=='discard') return [];
  const id=s.turn,p=s.players[id],actions=[];
  const h=selfWin(s,id);
  if(h) actions.push(h);
  if(!s.count||!s.wall.length||s.drawn===null) return actions;
  for(const t of new Set(p.hand)){
    if(amount(p.hand,t)===4) actions.push({type:'anGang',from:id,tiles:repeat(t,4),take:repeat(t,4)});
    if(p.melds.some(m=>m.type==='peng'&&m.tiles[0]===t)) actions.push({type:'buGang',from:id,tiles:repeat(t,4),take:[t]});
  }
  return actions;
}
export function recommend(s,id,choices){
  const p=s.players[id];
  return choices.find(c=>c.type==='hu') || chooseClaim(p.hand,p.melds,s.jing,visible(s),choices,s.options);
}
export function ranks(s,id=0){
  const p=s.players[id];
  return rankDiscards(p.hand,p.melds,s.jing,visible(s),s.options);
}
function finish(s,id,action){
  if(action.mode==='抢杠胡') remove(s.players[action.from].hand,action.tile);
  if(action.from!==id){
    if(action.mode!=='抢杠胡') s.players[action.from].river.pop();
    s.players[id].hand.push(action.tile);
  }
  s.phase='end';
  s.last=null;
  s.prompt=null;
  s.result={...action,id};
  record(s,id,'hu',action.tile,labels[id]+action.mode+'，胡了'+action.shape.type+'。');
}
function draw(s,id,kong=false){
  if(!s.wall.length){
    s.phase='end';
    s.result={id:-1,mode:'流局'};
    return;
  }
  const p=s.players[id];
  s.drawn=kong?s.wall.shift():s.wall.pop();
  s.afterKong=kong;
  s.phase='discard';
  s.turn=id;
  sorted(p.hand).push(s.drawn);
  record(s,id,kong?'supplement':'draw',id===0?s.drawn:undefined,kong?'杠牌多用了一张，因此要补摸一张。':'摸进一张后，再打出一张。如果摸进的牌刚好凑成胡牌，就叫自摸。');
}
function use(s,id,a){
  if(a.type==='hu') return finish(s,id,a);
  const p=s.players[id],t=a.tiles[0];
  for(const v of a.take) remove(p.hand,v);
  sorted(p.hand);
  let take=t;
  if(id!==a.from) {take=s.players[a.from].river.pop();s.last=null}
  if(a.type==='buGang') {
    const m=p.melds.find(m=>m.type==='peng'&&m.tiles[0]===t);
    m.type='buGang';
    m.tiles=a.tiles;
  }else p.melds.push({type:a.type,tiles:a.tiles,from:a.from});
  const source=id===a.from?'':labels[a.from]+'打出'+name(take)+'，'+labels[id]+verbs[a.type]+'成了'+a.tiles.map(name).join('、')+'。';
  record(s,id,a.type,take,source+explain[a.type],a.tiles);
  s.turn=id;
  s.drawn=null;
  s.phase='discard';
  if(a.type!=='chi' && a.type!=='peng') draw(s,id,true);
}
const priority = {hu:3,gang:2,peng:2,chi:1};
function proceed(s,chosen){
  const {from,kong}=s.pending;
  s.pending=null;
  s.prompt=null;
  if(chosen) use(s,chosen.id,chosen.action);
  else if(kong) use(s,from,kong);
  else draw(s,next(from));
}
function resolve(s,from,t,kong=null){
  s.pending={from,t,kong};
  const score=(id,a)=>4*priority[a.type]-(id-from+4)%4;
  let best=null, choices=[];
  for(let j=1;j<=3;j++){
    const id=(from+j)%4, list=calls(s,id,from,t,!!kong);
    if(!id) { choices=list;continue }
    const action=list.length?recommend(s,id,list):null;
    if(action && (!best||score(id,action)>best.value)) best={id,action,value:score(id,action)};
  }
  const legal=choices.filter(a=>!best||score(0,a)>best.value);
  if(legal.length){
    s.phase='claim';
    s.prompt={choices:legal,alternative:best};
    return;
  }
  proceed(s,best);
}
function discardDetail(s,id,t){
  if(isWild(s,t)) return name(t)+'是精，能在胡牌时补缺。打出来后，吃、碰、杠都按牌面算。';
  if(t>=27 && t<=30) return '南昌麻将里，东南西北中任意三张不同的风牌都能组成顺子。';
  if(t>30) return '红中、发财、白板各一张能组成一副顺子，这也是南昌麻将的特点。';
  if(id===3) return '小橘在你的左边，是上家。只有上家打的牌你才能吃。碰牌可以接任何一家打出的牌。';
  if(id===1) return '阿柴是你的下家。你打完通常轮到它摸牌，你不能吃它打的牌。';
  if(id===2) return '对家打出的牌不能吃。如果你有两张'+name(t)+'，就有机会碰成三张。';
  return '出牌后先看其他家能否胡、碰或杠。没有人接牌，通常就由下家摸一张。';
}
// Each transition only accepts an action derived from the current state.
export function discard(s,t){
  if(s.phase!=='discard') throw new Error('当前不能出牌');
  const id=s.turn,p=s.players[id];
  remove(p.hand,t);
  sorted(p.hand);
  p.river.push(t);
  s.last={id,t};
  s.count++;
  s.drawn=null;
  record(s,id,'discard',t,discardDetail(s,id,t));
  s.phase='resolve';
}
export function respond(s,index){
  if(s.phase==='claim'){
    const action=s.prompt.choices[index];
    if(index===-1) proceed(s,s.prompt.alternative);
    else if(action) proceed(s,{id:0,action});
    return;
  }
  const action=ownActions(s)[index];
  if(!action) return;
  if(action.type==='buGang') resolve(s,s.turn,action.tiles[0],action);
  else use(s,s.turn,action);
}
export function autoStep(s){
  if(s.phase==='resolve') resolve(s,s.turn,s.last.t);
  else if(s.phase==='discard' && s.turn!==0){
    const choices=ownActions(s),a=choices.length?recommend(s,s.turn,choices):null;
    if(a) respond(s,choices.indexOf(a));
    else discard(s,ranks(s,s.turn)[0].tile);
  }
}
