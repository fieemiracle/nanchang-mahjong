import { name } from './tiles.js';
import { callFor, createAnnouncer } from './voice.js';
import { secondary, sequences } from './rules.js';
import { createGame, discard, autoStep, ownActions, respond, recommend, ranks, readyTiles, isWild, labels, verbs, winds, seats, explain, lessons } from './game.js';
import { icon, symbols, avatar, scenery, frame } from './art.js';

const $=s=>document.querySelector(s);
const dialog=$('#modal');
const get=(k,fallback)=>{try{return JSON.parse(localStorage.getItem('nc-lesson-'+k))??fallback}catch{return fallback}};
const put=(k,v)=>{try{localStorage.setItem('nc-lesson-'+k,JSON.stringify(v))}catch{}};
const defaults={speed:1,sound:true,speech:true,volume:85,coach:true,ron:'all',sevenWild:false};
let prefs={...defaults,...get('settings',{})}, s=get('game-v1',null);
if(!s?.players||!s?.options) s=createGame({lesson:true,options:rules()});
s.course??=0;
let selected=-1,paused=false,timer,undoState=null,ctx,book=0,actions=[],pick=null,rows=[],ready=[];
function rules(){return {ron:prefs.ron,sevenWild:prefs.sevenWild}}
const myTurn=()=>s.phase==='discard' && s.turn===0;
const choosing=()=>s.phase==='claim';
const finished=()=>s.phase==='end';
const running=()=>!(myTurn()||choosing()||finished());
const active=()=>choosing()?0:s.turn;
const wind=id=>winds[(id-s.dealer+4)%4];
const isDraw=ev=>['supplement','draw'].includes(ev.kind);
const stored=()=>put('game-v1',s);
const button=(act,text,cls='',extra='')=>'<button type="button" data-act="'+act+'" class="'+cls+'" '+extra+'>'+text+'</button>';
const tool=(act,label,img,caption=false)=>button(act,icon(img)+(caption?'<span>'+label+'</span>':''),'tool','aria-label="'+label+'" title="'+label+'"');
function tile(t,extra='',mark=false){
 return '<span role="img" aria-label="'+name(t)+'" title="'+name(t)+'" class="tile '+extra+'"><svg aria-hidden="true" viewBox="0 0 60 80"><use href="#t'+t+'"/></svg>'+(mark&&isWild(s,t)?'<i>精</i>':'')+'</span>';
}
const strip=(a,mark=false)=>'<span class="strip">'+a.map(t=>tile(t,'',mark)).join('')+'</span>';
const group=(t,text)=>'<span class="example">'+strip(t)+'<small>'+text+'</small></span>';
let announcer;
const hasSpeech=()=>prefs.sound&&prefs.speech;
function speakerStatus(id){
 document.querySelectorAll('.voiceSample').forEach((el,i)=>el.classList.toggle('speaking',i===id));
 const status=$('#voiceStatus');
 if(status)status.textContent=id==='error'?'未能播放语音，请检查浏览器的声音权限。':
  !prefs.sound?'牌桌已静音，开启总开关后可试听。':!prefs.speech?'开启语音报牌后可试听。':'点头像试听同一张「八万」，听听谁在出牌。';
}
function enableAudio(){
 if(!prefs.sound)return;
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  if(!ctx||ctx.state==='closed'){
   ctx=new Audio();
   announcer=createAnnouncer(ctx,JSON.parse($('#voiceBank').textContent),speakerStatus);
  }
  announcer.volume(prefs.volume/100);
  if(ctx.state!=='running')ctx.resume().catch(()=>speakerStatus('error'));
 }catch{speakerStatus('error')}
}
function preview(call){
 if(!hasSpeech())return;
 if(!announcer){speakerStatus('error');return}
 announcer.stop();
 announcer.say(call);
}
function audioForChanges(previous){
 const changes=s.log.slice(previous);
 if(s.result?.id>=0)play('hu');
 else if(choosing()||changes.some(e=>verbs[e.kind]))play('claim');
 else if(changes.some(e=>e.kind==='discard'))play('drop');
 if(hasSpeech()){
  for(const e of changes)announcer?.say(callFor(e,s.result),prefs.speed<1);
 }
}
function play(kind){
 if(!prefs.sound||!ctx||ctx.state!=='running')return;
 const freq=kind==='hu'?[523,659,784,1047]:kind==='claim'?[530,720]:kind==='pick'?[570]:[290,185];
 freq.forEach((f,n)=>{
  const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+n*(kind==='hu'?.12:kind==='claim'?.085:.027);
  o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.76,t+.09);
  g.gain.setValueAtTime(hasSpeech()&&kind!=='pick'?.043:.11,t);g.gain.exponentialRampToValueAtTime(.0001,t+(kind==='hu'?.33:.11));
  o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.38);
 });
}
function initialize(){
 $('#app').innerHTML=symbols()+'<header><div class="brand"><b class="logo">'+tile(32)+tile(31)+'</b><h1>南昌麻将</h1><span>新手陪练</span></div><nav></nav></header>'+
 '<main><section class="board" aria-label="南昌麻将牌桌">'+scenery()+frame()+'<div id="table"></div><div id="controls"></div></section><aside></aside></main>';
 render();
 if(finished())show('end');
}
function opponent(id){
 const p=s.players[id],on=s.turn===id&&!choosing()&&!finished(),n=p.hand.length;
 const label='<div class="player '+(on?'active':'')+'">'+avatar(id)+'<div class="pname"><b>'+labels[id]+'</b><span>'+(id===s.dealer?'庄家':seats[id])+'</span></div></div>';
 const hand='<div class="hiddenHand">'+p.melds.map(m=>strip(m.tiles)).join('')+'<span class="backs">'+Array.from({length:n},(_,i)=>'<i class="'+(i===n-1&&n%3===2?'fresh':'')+'"></i>').join('')+'</span></div>';
 return '<div class="seat seat'+id+'">'+label+hand+'</div>';
}
function river(id){
 const r=s.players[id].river;
 return '<div class="river r'+id+' '+(r.length>18?'dense':'')+'" aria-label="'+labels[id]+'的出牌">'+r.map((t,i)=>tile(t,s.last?.id===id&&i===r.length-1&&!finished()?'last':'')).join('')+'</div>';
}
function table(){
 const jing='<div class="jing">'+[s.jing,secondary(s.jing)].map((t,i)=>button('jing',tile(t)+'<small>'+(i?'副精':'正精')+'</small>','','aria-label="'+(i?'副精':'正精')+name(t)+'，查看精牌用法"')).join('')+'</div>';
 const round='<div class="round"><span>'+(s.lesson?(s.course?lessons[s.course].title:'教学局'):'第 '+s.round+' 局')+'</span>'+button('pause',icon(paused?'play':'pause',16),'','aria-label="'+(paused?'继续':'暂停')+'"')+'</div>';
 const center='<div class="center"><div class="compass">'+[0,1,2,3].map(i=>'<span class="w'+i+(active()===i&&!finished()?' here':'')+'">'+wind(i)+'</span>').join('')+
 '<div><small>余牌</small><strong>'+s.wall.length+'</strong></div></div>'+[0,1,2,3].map(river).join('')+'</div>';
 $('#table').innerHTML=jing+round+'<div class="field">'+[1,2,3].map(opponent).join('')+center+'</div>';
}
function actionName(a){
 if(a.type==='hu')return a.mode==='点炮胡'?'胡':a.mode;
 return verbs[a.type];
}
function choices(){
 return actions.map((a,i)=>button('respond-'+i,'<b>'+actionName(a)+'</b>'+(a.tiles?strip(a.tiles):tile(a.tile))+(a===pick&&prefs.coach?'<small>推荐</small>':''),a.type==='hu'||(prefs.coach&&pick===a)?'gold choice':'choice')).join('')+
 (choosing()?button('pass',prefs.coach&&!pick?'过 · 推荐':'过',prefs.coach&&!pick?'pass bestPass':'pass'):'');
}
function controls(){
 const p=s.players[0],h=p.hand,sel=h[selected],has=sel!==undefined,can=myTurn(),hint=can&&prefs.coach&&(!pick||has);
 const idx=hint?h.indexOf(rows[0]?.tile):-1;
 const recommended=choosing()&&pick?.take?pick.take.slice():[];
 const hand=h.map((t,i)=>{
  const linked=recommended.indexOf(t);
  if(linked!==-1) recommended.splice(linked,1);
  const cls=['piece',i===selected?'selected':'',i===idx?'advised':'',can&&i===h.length-1&&s.drawn!==null?'drawn':'',linked!==-1&&prefs.coach?'linked':''].join(' ');
  return button('select-'+i,(idx===i?'<em>推荐</em>':'')+tile(t,'',true),cls,'aria-label="'+name(t)+(isWild(s,t)?'，精牌':'')+(idx===i?'，推荐':'')+'" aria-pressed="'+(selected===i)+'" '+(can?'':'disabled'));
 }).join('');
 const melds=p.melds.map(m=>'<div class="openSet">'+strip(m.tiles)+'<small>'+verbs[m.type]+'</small></div>').join('');
 const rack='<div class="rack" style="--count:'+h.length+';--sets:'+p.melds.length+'">'+melds+hand+'</div>';
 let left='<span class="me">我</span>'+(s.dealer===0?'<span class="dealer">庄</span>':'<span>'+wind(0)+'家</span>');
 if(ready.length)left+='<button class="listening" data-act="analysis">已听牌 '+icon('right',13)+'</button>';
 let mid='',right='',pop='';
 if(finished()){
  mid=s.result.id<0?'本局流局':labels[s.result.id]+'胡了';
  right=button('end','查看复盘','gold');
 }else if(choosing()||actions.length){
  mid=choosing()?labels[s.pending.from]+(s.pending.kong?'要补杠':'打出')+name(s.pending.t):'轮到你了';
  pop='<div class="choices">'+choices()+'</div>';
 }else if(can){
  mid='<b>轮到你出牌</b><span>'+(has?'再点一次这张牌即可打出':prefs.coach?'点一张手牌，看看怎么打':'选一张牌，再点一次打出')+'</span><small>'+(has?'再点一次打出':prefs.coach?'点牌看建议':'点牌选中')+'</small>';
 }else{
  const e=s.log.at(-1);
  mid='<span class="thinking"></span>'+labels[e.who]+eventText(e)+name(e.tile);
 }
 if(!finished()&&!choosing()){
  right=can?button('discard',has?'打出'+name(sel):'出牌','gold',has?'':'disabled'):button('pause',icon('pause',16)+'暂停','ghost');
 }
 if(undoState && !finished())left+=button('undo',icon('undo',16)+'<span>悔牌</span>','undo','aria-label="悔牌"');
 $('#controls').innerHTML=pop+rack+'<div class="bar"><div>'+left+'</div><div role="status">'+mid+'</div><div>'+right+'</div></div>'+
 (paused?'<div class="pauseScreen"><h2>牌局已暂停</h2>'+button('pause',icon('play')+'继续打牌','gold')+'</div>':'');
}
function eventText(e){
 return ({start:'坐庄',discard:'打出',draw:e.who===0?'摸到':'摸牌',supplement:e.who===0?'补摸':'补牌',hu:'胡了'})[e.kind] || verbs[e.kind]+'了';
}
function events(){
 return s.log.map((e,i)=>({...e,i})).filter(e=>!isDraw(e)||e.who===0||e.kind==='supplement').reverse();
}
function eventRow(e){
 return button('event-'+e.i,'<span class="logwho">'+(e.who?avatar(e.who):'<span class="mine">我</span>')+labels[e.who]+'</span><span class="logverb">'+eventText(e)+'</span>'+(e.tile!==undefined?tile(e.tile)+'<b>'+name(e.tile)+'</b>':'')+icon('right',15),'event');
}
function shortList(a,n=4){return a.slice(0,n).map(name).join('、')+(a.length>n?'等 '+a.length+' 种牌':'')}
function advice(){
 if(finished())return ['本局结束','看看胡牌的组合，再试试自己打一局。','end','查看复盘'];
 if(!prefs.coach)return ['自由练习','你可以独立做决定。重新打开提示，就能看到这手牌的建议。','book','查看玩法手册'];
 if(choosing() || (myTurn()&&pick&&selected<0)){
  const a=pick||actions[0],t=choosing()?s.pending.t:a.tile??a.tiles[0],who=choosing()?labels[s.pending.from]:'你';
  const title=pick?(a.type==='hu'?'可以胡了':'建议'+verbs[a.type]+'<strong>'+name(t)+'</strong>'):'建议先过';
  let info;
  if(!pick) info=who+'打了'+name(t)+'，你可以'+verbs[a.type]+'。不过先保留手里的组合更灵活，选「过」继续等。';
  else if(a.type==='hu') info=(a.from===0?'自己摸到了':who+(s.pending?.kong?'要补杠':'打出了'))+name(t)+'，正好凑成'+a.shape.type+'。选「'+actionName(a)+'」就能结束这局，再一起看胡牌的组合。';
  else if(a.type==='peng')info=who+'打出'+name(t)+'，你手里正好有两张。碰起来就能凑成三张相同的牌，这一组叫「刻子」。';
  else if(a.type==='chi')info='上家'+who+'打出'+name(t)+'，正好能和你的'+a.take.map(name).join('、')+'连成一组顺子。只有上家的牌可以吃。';
  else info=explain[a.type];
  if(!pick&&s.lesson&&s.course===2&&a.type==='peng'&&!s.players[0].melds.length&&rows.length===0&&s.players[0].hand.filter((x,i,h)=>h.indexOf(x)<i).length===6)info='碰牌会把两张相同的牌变成三张。小七对需要七个对子，不能碰牌。这次点「过」，保住这一对。';
  if(!pick&&s.lesson&&s.course===4&&a.type==='chi'&&t===33&&s.count<=16&&s.players[0].hand.includes(31)&&s.players[0].hand.includes(32))info='中发白可以吃成顺子。但做十三烂不能吃、碰、杠。这次点「过」，留下七种不同的字牌。';
  return [title,info,'actions','看看有哪些选择'];
 }
 if(myTurn()){
  const row=rows.find(r=>r.tile===s.players[0].hand[selected])||rows[0];
  const title=(row===rows[0]?'建议打出':'如果打出')+'<strong>'+name(row.tile)+'</strong>';
  let reason=row.reason;
  if(s.lesson&&s.count===12&&row===rows[0]){
   reason=[
    '手里有 14 张，先打掉一张。北风暂时配不上，留下三条和四条，再来二条或五条就能凑成顺子。',
    '先把孤单的北风打掉。两张二筒先留着，等别人打出二筒，就有机会碰成三张。',
    '已经有五对了！小七对需要七个对子，全程不能吃碰杠。九筒单独一张，可以先打掉。',
    '三张二万、三张七万和三张六条都能当刻子。再凑一组刻子和一对将，就能胡大七对。',
    '七星十三烂要留齐七种字牌，每种只要一张。先打掉多余的白板。同花色的数字至少要差三。',
   ][s.course]||reason;
  }
  if(s.lesson&&s.course<=1&&row===rows[0]&&row.tile===5&&s.log.at(-1).kind==='peng'&&[6,13,14,20,21].every(t=>s.players[0].hand.includes(t))){
   reason='碰完不用摸牌，直接打一张。六七万可等五万或八万，但桌上已有一张八万。留下五六筒和三四条，机会稍多。';
  }
  return [title,reason,'analysis',row.waits.length?'查看可以胡的牌':'分析我的手牌',row.tile];
 }
 const e=[...s.log].reverse().find(e=>!isDraw(e));
 if(e && e.kind!=='discard'&&e.kind!=='start')return [labels[e.who]+verbs[e.kind]+'了'+name(e.tile),e.detail,'event-'+s.log.indexOf(e),'看这一步'];
 if(ready.length)return ['你听牌了','再来'+shortList(ready)+'就能成牌。'+(s.options.ron==='self'?'本局只能等自己摸到。':'留心其他家的出牌。'),'analysis','查看可以胡的牌'];
 return [labels[e.who]+eventText(e)+name(e.tile),e.detail,'event-'+s.log.indexOf(e),'看这一步'];
}
function sidebar(){
 const [title,desc,act,more,t]=advice();
 const coach='<section class="coach"><div class="coachHead">'+avatar(0)+'<h2>小雀教练</h2>'+button('coach','提示<i></i>','switch '+(prefs.coach?'on':''),'role="switch" aria-checked="'+prefs.coach+'"')+'</div>'+
 '<div class="advice" aria-live="polite"><div class="adTitle">'+(t!==undefined?tile(t):icon('bulb',26))+'<h3>'+title+'</h3></div><p>'+desc+'</p>'+
 button(act,icon('hand',18)+more+icon('right',16),'more')+'</div></section>';
 $('aside').innerHTML=coach+'<section class="feed"><div class="feedHead"><h3>'+icon('history')+'牌局动态</h3>'+button('history','全部'+icon('right',14),'plain')+'</div><div class="events">'+events().slice(0,8).map(eventRow).join('')+'</div></section>'+
 button('book',icon('book',19)+'新手玩法手册'+icon('right',16),'manual');
}
function schedule(){
 clearTimeout(timer);
 if(paused||dialog.open||!running()||document.hidden)return;
 const e=s.log.at(-1);
 const delay=(e.kind==='discard'?1050:e.kind==='draw'?670:prefs.coach?3100:1500)*prefs.speed;
 timer=setTimeout(()=>{
  const length=s.log.length;
  autoStep(s);
  audioForChanges(length);
  stored();render();
  if(finished())show('end');
 },Math.max(delay,hasSpeech()?announcer?.remaining()||0:0));
}
function render(){
 $('nav').innerHTML=tool('book','玩法手册','book',true)+tool('sound',prefs.sound?'关闭所有声音':'打开所有声音',prefs.sound?'volume':'silent')+tool('settings','设置','settings')+button('new',icon('refresh',17)+'新一局','new');
 rows=myTurn()?ranks(s):[];
 ready=running()||choosing()?readyTiles(s):[];
 actions=choosing()?s.prompt.choices:myTurn()?ownActions(s):[];
 pick=actions.length?recommend(s,0,actions):null;
 table();controls();sidebar();schedule();
}
function heading(title,body){
 return '<section class="lesson"><h3>'+title+'</h3>'+body+'</section>';
}
const para=v=>'<p>'+v+'</p>';
const examples=(...parts)=>'<div class="examples">'+parts.join('')+'</div>';
function guide(){
 const chapters=['第一局','吃碰杠','精牌','怎么胡','本桌规则'];
 const tabs='<div class="tabs">'+chapters.map((title,i)=>button('chapter-'+i,title,book===i?'current':'')).join('')+'</div>';
 const content=[
  heading('先认牌',para('一副牌有 136 张，每种四张。万、筒、条各有一到九，另外还有七种字牌。一条画的是一只鸟，也叫幺鸡。')+
    examples(group([0,1,2],'万子'),group([9,10,11],'筒子'),group([18,19,20],'条子'))+examples(group([27,28,29,30],'风牌'),group([31,32,33],'三元牌')))+
  heading('轮到我，做什么？',para('你坐在下方。庄家先从 14 张中打出一张。接着按你 → 右边阿柴 → 对面团团 → 左边小橘 → 你的顺序轮流摸一张、打一张。你左边的是上家，右边的是下家。')+para('点一下手牌看建议，再点一次或点「打出」确认。有人打出可用的牌时，桌上会出现按钮。选「过」就放弃这次机会，不限思考时间。'))+
  heading('目标是拼好几组牌',para('最常见的胡法是四组牌加一对将。三张相连叫顺子，三张一样叫刻子，两张一样叫对子，用来胡牌的那一对叫将。')+examples(group([0,1,2],'顺子'),group([12,13,14],'顺子'),group([21,21,21],'刻子'),group([27,28,30],'风顺'),group([31,31],'将'))),
  heading('吃 · 只接上家',para('手里有三万、四万，上家打出二万或五万都可以吃。把三张亮在自己面前，再从手里打出一张。')+examples(group([1,2,3],'吃二万'),group([2,3,4],'吃五万'))+para('南昌麻将也能吃字牌。东南西北中任意三个不同的风，或中发白各一个，都能组成顺子。')+examples(group([27,29,30],'风顺'),group([31,32,33],'中发白')))+
  heading('碰 · 三张相同',para(explain.peng)+examples(group([10,10,10],'三个二筒')))+
  heading('杠 · 四张相同',para(explain.gang)+para(explain.anGang)+para(explain.buGang)+examples(group([25,25,25,25],'杠八条')))+
  heading('多人要同一张',para('先胡，再碰或杠，最后才是吃。多人能胡就按出牌顺序让最近的一家胡，叫截胡。过牌后仍可以接下一张。')),
  heading('本局的两种精',examples(group([s.jing],'正精 · '+name(s.jing)),group([secondary(s.jing)],'副精 · '+name(secondary(s.jing))))+para('发牌后翻出一张作为正精，这张留在牌墙里。顺着牌面往后一张是副精。可用的正精有三张，副精有四张。')+para('九回到一，北风回到东风，白板回到红中。万、筒、条、风牌和中发白各自循环。'))+
  heading('胡牌时可以补缺',para('比如有二万和四万，缺一张三万。手里有精时，可以让它当三万用。')+examples(group([1,s.jing,3],'正精补位'),group([1,2,3],'按二三四万算'))+para('吃、碰、杠时只能按牌面组合，不能拿精替别的牌。精也可以打出去，不过通常值得留着。'))+
  heading('德国和精吊',para('没有用精代替别的牌就胡了，叫德国。手里有精，但全按牌面使用，也算德国。')+para('如果已有四组牌或六对，单留一张精，下一张无论摸到什么都能配成一对。自摸这样胡牌叫精吊。')),
  heading('听牌和胡牌',para('只差最后一张就能胡，叫听牌。自己摸到这张叫自摸，接别人打的叫点炮胡。听牌时不用报听。'))+
  heading('平胡 · 四组加一对',examples(group([0,1,2],'顺子'),group([9,10,11],'顺子'),group([21,21,21],'刻子'),group([31,32,33],'中发白'),group([27,27],'将'))+para('吃、碰、杠亮出的牌也算一组。每副杠虽然有四张，仍然只算一组。'))+
  heading('大七对 · 碰碰胡',para('四组都是刻子或杠，再加一对将。可以碰和杠，不能有顺子。')+examples(group([4,4,4],'刻子'),group([13,13,13],'刻子'),group([25,25,25],'刻子'),group([32,32,32],'刻子'),group([28,28],'将')))+
  heading('小七对',para('手里的 14 张两两成对，没有吃碰杠。四张相同也能算两对。')+examples(...[1,4,11,15,18,24,31].map(t=>group([t,t],''))))+
  heading('十三烂和七星十三烂',para('不吃碰杠，字牌不重复，同花色的数字至少相差 3。下例还凑齐了七种字牌，叫七星十三烂。')+examples(group([0,3,6],'一四七万'),group([9,14],'一六筒'),group([19,26],'二九条'),group([27,28,29,30,31,32,33],'七星')))+
  heading('什么时候胡也有讲究',para('庄家起手直接胡叫天胡，闲家胡庄家打出的第一张叫地胡。杠后补牌自摸叫杠上开花，胡别人要补杠的那张叫抢杠胡。德国和精吊可在「精牌」里看例子。')),
  heading('南昌麻将 · 家庭练习',para('本桌用 136 张无花牌，留 17 墩海底，含翻出的正精。杠后从可摸牌的末端补一张。余牌摸完且无人胡就是流局。庄家起手不能杠。')+para('本局'+({all:'可以点炮胡。',special:'有精代替的普通平胡要自摸，抢杠、地胡除外。',self:'只能自摸胡，不能接炮或抢杠。'})[s.options.ron]+'七星十三烂'+(s.options.sevenWild?'可以用精补字牌。':'需要七张真实字牌。'))+
    para('教学局从固定的第四轮开始，随机局重新洗牌。随机局中庄家胡牌或流局则连庄，否则按顺序换庄。陪练按自己的手牌与桌上公开的牌决策。')+para('本桌练习组牌和胡牌，复盘标注胡法。不累计分数，不结算下翻、冲关、霸王精、抄庄等地方奖分。')+button('settings','调整规则','soft')),
 ];
 return tabs+content[book];
}
function breakdown(shape,player){
 const groups=player.melds.map(m=>group(m.tiles,verbs[m.type]));
 const swaps=[];
 shape.groups.forEach(({tiles,as})=>{
  tiles.forEach((t,i)=>{if(t!==as[i])swaps.push(name(t)+'当'+name(as[i]))});
  const desc=shape.type.includes('烂')?'相互不靠':shape.type==='小七对'?'对子':as.length===2?'将':as[0]===as[1]?'刻子':'顺子';
  groups.push(group(as,desc));
 });
 return (swaps.length?para('精牌补位后，'+swaps.join('，')+'。下方按替代后的牌面展示。'):'')+examples(...groups);
}
function review(){
 const r=s.result;
 if(r.id===-1)return para('可摸的牌已经用完，这一局没有人胡牌。')+heading('你最后的手牌',strip(s.players[0].hand,true));
 const p=s.players[r.id],a=r.shape;
 const mode=r.from===r.id?'自己摸到':labels[r.from]+(r.mode==='抢杠胡'?'想补杠':'打出');
 const story=({'平胡':'四组顺子、刻子或杠，再配一对将。','大七对':'四组刻子或杠，加一对将，也叫碰碰胡。','小七对':'没有吃碰杠，十四张刚好配成七对。','十三烂':'同花色的数字至少差三，字牌没有重复。','七星十三烂':'在十三烂的基础上，集齐东南西北中发白。'})[a.type];
 return '<div class="badges">'+[r.mode,a.type,...(a.german?['德国']:[]),...(r.diao?['精吊']:[])].map(t=>'<b>'+t+'</b>').join('')+'</div>'+
 para((r.mode==='天胡'?'庄家起手就是完整的胡牌。':mode+name(r.tile)+'，'+labels[r.id]+'胡了。')+story)+heading('胡牌拆解',breakdown(a,p))+
 (a.german?para('这手牌不需要用精代替任何牌，叫「德国」。'):'')+(r.diao?para('自摸之前单留了一张精，摸到什么都能成对，叫「精吊」。'):'')+
 (s.lesson&&r.id===0?heading('这一局你练到了',para([...new Set(p.melds.map(m=>verbs[m.type])),a.type,r.mode].join(' · '))):'');
}
function analyze(){
 const p=s.players[0],row=rows.find(r=>r.tile===p.hand[selected])||rows[0];
 const values=row?.waits||ready;
 const hand=p.hand.slice();
 if(row)hand.splice(hand.indexOf(row.tile),1);
 const seen=new Set(),sets=[],pairs=[];
 for(const t of hand){
   if(hand.filter(x=>x===t).length>=2&&!pairs.includes(t))pairs.push(t);
   for(const run of sequences(t))if(run.every(v=>hand.includes(v))&&!seen.has(String(run))){sets.push(run);seen.add(String(run))}
   if(hand.filter(x=>x===t).length>=3&&!seen.has('k'+t)){sets.push([t,t,t]);seen.add('k'+t)}
 }
 const wilds=hand.filter(t=>isWild(s,t));
 return (row?heading('打出'+name(row.tile)+'以后',para(row.reason)):'')+
 (values.length?heading('这些牌能补全你的手牌',examples(...values.map(t=>group([t],name(t))))+para('已排除桌面和手里能看见的四张都用完的牌。'+(s.options.ron==='self'?'本局只许自摸。':s.options.ron==='special'?'有精代替的普通平胡要等自摸。':''))):'')+
 (p.melds.length?heading('已经亮出的牌',examples(...p.melds.map(m=>group(m.tiles,verbs[m.type])))):'')+
 (sets.length||pairs.length?heading('手里可以怎样搭配',examples(...sets.map(a=>group(a,a[0]===a[1]?'刻子':'顺子')),...pairs.map(t=>group([t,t],'对子')))+para('这里列出按牌面能组成的不同组合。同一张牌可能出现在几种搭配里，胡牌时只能选其中一种。')):para('手里的牌比较散，先留相邻的同花色牌，或试试做十三烂。'))+
 (wilds.length?heading('可以灵活使用的精',strip(wilds,true)+para('胡牌时可以替代缺少的那张牌。')):'')+
 (rows.length?heading('比较几种出牌',rows.slice(0,4).map(r=>'<div class="compare">'+tile(r.tile)+'<b>打'+name(r.tile)+'</b><span>'+(r.waits.length?'听 '+r.waits.length+' 种牌':'摸到'+shortList(r.improves,2)+'有帮助')+'</span></div>').join('')):'');
}
function voiceSettings(){
 const descriptions=['温和女声','清亮男声','低沉男声','明快女声'];
 const keys=labels.map((label,id)=>button('sample-'+id,(id?avatar(id):'<span class="mine">我</span>')+
  '<b>'+label+'</b><small>'+descriptions[id]+'</small>'+icon('volume',13),'voiceSample',
  'aria-label="试听'+label+'的'+descriptions[id]+'"'+(hasSpeech()?'':' disabled'))).join('');
 return '<div id="samples"><label class="loudness">报牌音量<input type="range" min="5" max="100" step="5" value="'+prefs.volume+'" aria-label="报牌音量" '+(hasSpeech()?'':'disabled')+'><output>'+prefs.volume+'%</output></label><div class="voiceList">'+keys+'</div><small id="voiceStatus" role="status"></small></div>';
}
function settings(){
 const choice=(key,label,items)=>'<label class="option">'+label+'<select data-key="'+key+'">'+items.map(([v,text])=>'<option value="'+v+'" '+(String(prefs[key])===String(v)?'selected':'')+'>'+text+'</option>').join('')+'</select></label>';
 return heading('陪练方式',choice('speed','出牌速度',[[1.9,'慢慢学'],[1,'标准'],[.45,'快速']])+choice('coach','教练提示',[[true,'开启'],[false,'关闭']]))+
 heading('声音与报牌',choice('sound','声音总开关',[[true,'开启'],[false,'静音']])+choice('speech','语音报牌',[[true,'开启'],[false,'关闭']])+voiceSettings())+
 heading('新一局生效',choice('ron','接炮规则',[['all','允许点炮胡'],['special','用精的平胡需自摸'],['self','只许自摸']])+choice('sevenWild','七星十三烂',[[false,'七张真实字牌'],[true,'允许用精补字牌']])+para('只许自摸时也不允许抢杠胡。规则随新一局开始更新，不会改变当前牌局。'))+button('close','完成','confirm');
}
function show(key){
 clearTimeout(timer);
 if(key!=='end')announcer?.stop();
 let title='',html='',footer='';
 if(key==='book'){
  title='新手玩法手册';html=guide();
 }else if(key==='settings'){title='牌桌设置';html=settings()}
 else if(key==='new'){
  title='开始新一局';
  html=para('选择一项练习，或从洗牌开始打一局。开始后会替换当前牌局。')+
   lessons.map(({title,hint},i)=>button('course-'+i,'<b>'+(i+1)+'</b><span><strong>'+title+'</strong><small>'+hint+'</small></span>'+icon('right',17),'course')).join('');
  footer=button('random','随机开局','confirm');
 }else if(key==='end'){
  title=s.result.id===-1?'本局流局':labels[s.result.id]+'胡了！';
  html=review();
  footer=(s.lesson?button('course-'+s.course,'再练一次','soft'):'')+button('new','选练习','soft')+button('random','随机开局','confirm');
 }else if(key==='history'){title='牌局动态';html=para('点开任意一步，看看这张牌是怎么用的。')+events().map(eventRow).join('')}
 else if(key.startsWith('event-')){
  const e=s.log[+key.split('-')[1]];
  title=labels[e.who]+eventText(e)+name(e.tile);
  html=examples(...(e.tiles?[group(e.tiles,verbs[e.kind])]:e.tile!==undefined?[group([e.tile],name(e.tile))]:[]))+para(e.detail)+'<div class="listenRow">'+(hasSpeech()&&callFor(e,s.result)?button('listen-'+key.split('-')[1],icon('volume',17)+'再听一次','confirm'):'')+button('history','全部牌局动态','soft')+'</div>';
 }else if(key==='analysis'){title='我的手牌';html=analyze()}
 else if(key==='actions'){
  title='现在能做什么？';
  html=actions.map(a=>heading(actionName(a)+(pick===a?' · 教练推荐':''),strip(a.tiles||[a.tile])+para(explain[a.type])+(a.shape?breakdown(a.shape,s.players[0]):''))).join('')+
  (choosing()?heading('过',para('放弃这次接牌机会，等待下一张。')):'');
 }
 dialog.innerHTML='<div class="modalHead"><h2 id="modalTitle">'+title+'</h2>'+button('close',icon('close'),'plain','aria-label="关闭"')+'</div><div class="modalBody">'+html+'</div>'+(footer?'<div class="modalFoot">'+footer+'</div>':'');
 if(!dialog.open)dialog.showModal();
 if(key==='settings')speakerStatus(hasSpeech()&&!announcer?'error':null);
 dialog.querySelector('.modalBody').scrollTop=0;
}
function saveDecision(){
 undoState=JSON.stringify(s);
 selected=-1;
}
function move(t){
 saveDecision();
 const length=s.log.length;
 discard(s,t);
 audioForChanges(length);stored();render();
}
function start(lesson,course=0){
 announcer?.stop();
 const dealer=s.lesson||!finished()?0:s.result.id<0||s.result.id===s.dealer?s.dealer:(s.dealer+1)%4;
 s=createGame({lesson,course,dealer,round:lesson||s.lesson?1:s.round+1,options:rules()});
 selected=-1;paused=false;undoState=null;
 dialog.close();stored();render();
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-act]');
 if(!btn||btn.disabled)return;
 enableAudio();
 const a=btn.dataset.act;
 const i=Number(a.split('-')[1]);
 if(a==='close'){dialog.close();return}
 if(a.startsWith('sample-')){preview({who:i,word:'八万'});return}
 if(a.startsWith('listen-')){preview(callFor(s.log[i],s.result));return}
 if(a.startsWith('course-')||a==='random'){start(a!=='random',a==='random'?0:i);return}
 if(a==='sound'||a==='coach'){
  prefs[a]=!prefs[a];put('settings',prefs);if(a==='sound'){
   if(!prefs.sound)announcer?.stop();
   else{enableAudio();play('pick')}
  }
  render();return;
 }
 if(a==='pause'){paused=!paused;if(paused)announcer?.stop();table();controls();schedule();return}
 if(a==='undo'&&undoState){announcer?.stop();s=JSON.parse(undoState);undoState=null;selected=-1;stored();render();return}
 if(a.startsWith('select-')&&myTurn()){
  if(i===selected){move(s.players[0].hand[i]);return}
  selected=i;play('pick');controls();sidebar();
  document.querySelector('[data-act="select-'+i+'"]')?.focus({preventScroll:true});return;
 }
 if(a==='discard'&&selected>=0&&myTurn()){move(s.players[0].hand[selected]);return}
 if(a==='pass'||a.startsWith('respond-')){
  saveDecision();
  const length=s.log.length;
  respond(s,a==='pass'?-1:i);
  audioForChanges(length);stored();render();
  if(finished())show('end');return;
 }
 if(a==='book'||a.startsWith('chapter-')||a==='jing'){book=a==='jing'?2:a==='book'?0:i;show('book');return}
 show(a);
});
dialog.addEventListener('input',e=>{
 if(e.target.type!=='range')return;
 prefs.volume=Number(e.target.value);
 announcer?.volume(prefs.volume/100);
 $('#samples output').textContent=prefs.volume+'%';
 put('settings',prefs);
});
dialog.addEventListener('change',e=>{
 const key=e.target.dataset.key;
 if(!key)return;
 const val=e.target.value;
 prefs[key]=key==='speed'?Number(val):val==='true'?true:val==='false'?false:val;
 if(key==='speech'||key==='sound'){
  if(!hasSpeech())announcer?.stop();
  enableAudio();
  $('#samples').outerHTML=voiceSettings();
  speakerStatus(hasSpeech()&&!announcer?'error':null);
 }
 put('settings',prefs);render();
});
dialog.addEventListener('close',()=>{announcer?.stop();schedule()});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)announcer?.stop();
 schedule();
});
window.addEventListener('pagehide',()=>announcer?.stop());
document.addEventListener('keydown',e=>{
 if(dialog.open||e.repeat)return;
 if(e.key==='Escape'&&selected!==-1){selected=-1;controls();sidebar()}
 if(e.key===' '&&running()&&document.activeElement===document.body){e.preventDefault();paused=!paused;if(paused)announcer?.stop();table();controls();schedule()}
});
initialize();
