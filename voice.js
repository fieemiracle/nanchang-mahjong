import { name } from './tiles.js';

const actions={chi:'吃',peng:'碰',gang:'杠',anGang:'暗杠',buGang:'补杠'};

// Only announce public actions. Reading a log entry does not reveal a concealed draw.
export function callFor(e,result){
  if(!Number.isInteger(e?.who)||e.who<0||e.who>3) return null;
  let word;
  if(e.kind==='discard') word=name(e.tile);
  else if(e.kind==='hu') word=result?.mode&&result.mode!=='点炮胡'?result.mode:'胡了';
  else if(Object.hasOwn(actions,e.kind)) word=actions[e.kind];
  return word?{who:e.who,word}:null;
}

// Each seat has one compact MP3 with a short gap between phrases.
// Decode on demand. The order of completion of decodeAudioData is not guaranteed.
export function createAnnouncer(ctx,bank,notify=()=>{}){
  const buffers=new Map(),playing=new Set();
  const bus=ctx.createGain();
  bus.connect(ctx.destination);
  let epoch=0, next=0, estimate=0, queue=Promise.resolve();

  function decode(id){
    if(!buffers.has(id)){
      const raw=atob(bank.mp3[id]);
      const bytes=Uint8Array.from(raw,x=>x.charCodeAt(0));
      const promise=new Promise((ok,fail)=>ctx.decodeAudioData(bytes.buffer,ok,fail));
      buffers.set(id,promise);
    }
    return buffers.get(id);
  }
  function stop(){
    epoch++;
    next=estimate=0;
    queue=Promise.resolve();
    for(const source of playing){
      source.onended=null;
      try{source.stop()}catch{}
      source.disconnect();
    }
    playing.clear();
    notify(null);
  }
  function say(call,fast=false){
    if(!call)return;
    const {who,word}=call,clip=bank.index[who]?.[word];
    if(!clip)return;
    const generation=epoch, rate=fast?1.10:1;
    const [ms,duration]=clip;
    const span=duration/(1000*rate);
    estimate=Math.max(ctx.currentTime,estimate)+span+.05;
    queue=queue.then(async()=>{
      if(generation!==epoch)return;
      const buffer=await decode(who);
      if(generation!==epoch)return;
      const node=ctx.createBufferSource();
      node.buffer=buffer;
      node.playbackRate.value=rate;
      node.connect(bus);
      const start=Math.max(next,ctx.currentTime+.012);
      // Some MP3 decoders keep the encoder's leading padding.
      const last=Object.values(bank.index[who]).at(-1);
      const extra=buffer.duration-(last[0]+last[1]+140)/1000;
      const offset=ms/1000+(extra>.035?.046:0);
      node.onended=()=>{
        playing.delete(node);
        node.disconnect();
        if(!playing.size&&generation===epoch)notify(null);
      };
      node.start(start,offset,duration/1000);
      next=start+span+.05;
      playing.add(node);
      notify(who);
    }).catch(()=>{
      if(generation!==epoch)return;
      buffers.delete(who);
      estimate=next;
      notify('error');
    });
    return queue;
  }
  return {
    say,stop,
    volume(value){bus.gain.value=Math.max(0,Math.min(1,value))},
    remaining(){return Math.max(0,(Math.max(next,estimate)-ctx.currentTime)*1000)}
  };
}
