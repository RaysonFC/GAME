// Cada partitura usa semitons relativos à tônica. Pausas são representadas por null.
const scores={
  menu:{bpm:96,root:196,wave:'sine',bass:[0,5,9,7,0,5,2,7],
    tune:[12,16,19,null,26,24,19,16,17,null,21,24,28,null,24,21,
      21,19,16,12,9,null,12,16,14,19,23,null,26,null,23,19,
      24,null,19,16,12,14,16,19,21,17,12,null,17,21,24,null,
      26,21,17,14,21,null,17,14,19,23,26,19,14,null,11,null]},
  forest:{bpm:108,root:196,wave:'triangle',bass:[0,5,9,7],tune:[12,16,19,null,21,19,16,14,12,null,9,12,14,16,14,null]},
  cave:{bpm:76,root:146.83,wave:'sine',bass:[0,-2,-5,-2],tune:[12,null,19,null,15,14,null,7,10,null,17,15,null,14,12,null]},
  ocean:{bpm:88,root:174.61,wave:'sine',bass:[0,7,9,5],tune:[7,12,16,19,21,null,19,16,14,17,21,24,19,null,16,12]},
  volcano:{bpm:138,root:164.81,wave:'triangle',bass:[0,0,3,-2],tune:[12,7,12,15,14,7,10,7,15,12,19,17,15,14,10,11]},
  ice:{bpm:94,root:220,wave:'sine',bass:[0,-4,-7,-2],tune:[24,null,19,16,21,null,16,12,14,19,null,23,21,16,14,null]},
  night:{bpm:72,root:185,wave:'triangle',bass:[0,3,-5,-2],tune:[12,15,null,19,22,19,null,15,17,14,10,null,7,10,12,null]}
};
function voice(out,time,hz,length,volume,wave='sine',endHz=hz){
  const osc=audioContext.createOscillator(),env=audioContext.createGain();
  osc.type=wave;
  osc.frequency.setValueAtTime(hz,time);
  osc.frequency.exponentialRampToValueAtTime(endHz,time+length);
  env.gain.setValueAtTime(0,time);
  env.gain.linearRampToValueAtTime(volume,time+.006);
  env.gain.exponentialRampToValueAtTime(.0001,time+length);
  osc.connect(env).connect(out);
  osc.start(time);
  osc.stop(time+length);
}
let musicBus,track,beat=0,nextBeat=0;
function syncMusic(){
  const selection=gameState==='intro'?'menu':gameState==='playing'?scene.style:null;
  const theme=cfg.music&&!document.hidden&&audioContext?.state==='running'?selection:null;
  if(!theme && !musicBus)return;
  const now=audioContext.currentTime;
  if(track!==theme){
    if(musicBus){
      musicBus.gain.setTargetAtTime(0,now,.012);
      const old=musicBus;
      setTimeout(()=>old.disconnect(),120);
      musicBus=null;
    }
    track=theme;
    if(!theme)return;
    musicBus=audioContext.createGain();
    musicBus.connect(audioContext.destination);
    beat=0;
    nextBeat=now;
  }
  const {root,bpm,tune,bass,wave}=scores[theme];
  const step=30/bpm;
  nextBeat=Math.max(now,nextBeat);
  while(nextBeat<now+.15){
    const bar=Math.floor(beat/8)%bass.length;
    const pitch=n=>root*2**(n/12);
    if(beat%4===0){
      const low=pitch(bass[bar]-12);
      voice(musicBus,nextBeat,low,step*5,.067,'triangle');
      voice(musicBus,nextBeat,low*3,step*4,.023);
    }
    if(theme==='menu'&&beat%2===0){
      const chord=[0,7,12,7];
      voice(musicBus,nextBeat,pitch(bass[bar]+chord[(beat/2)%4]),step*2,.026,'triangle');
    }
    const note=tune[beat%tune.length];
    if(note!==null){
      const hz=pitch(note+(theme!=='menu' && beat%32>=16 && beat%4===2?5:0));
      voice(musicBus,nextBeat,hz,step*2.5,.047,wave);
      voice(musicBus,nextBeat+step*1.5,hz,step*2,.011);
      if(theme==='ice')voice(musicBus,nextBeat,hz*3,step,.012);
    }
    if(theme==='volcano' && beat%2===0)voice(musicBus,nextBeat,165,.16,.095,'sine',42);
    beat++;
    nextBeat+=step;
  }
}
document.addEventListener('visibilitychange',syncMusic);

function soundEffect(kind){
  if(!cfg.sfx || audioContext?.state!=='running')return;
  const ac=audioContext,now=ac.currentTime;
  if(kind==='coin'){
    // Dois impactos metálicos, com parciais inarmônicos.
    for(const [offset,freq] of [[0,1175],[.074,1760]]){
      voice(ac.destination,now+offset,freq,.36,.095);
      voice(ac.destination,now+offset,freq*2.41,.18,.038);
      voice(ac.destination,now+offset,freq*3.73,.09,.018);
    }
  }else if(kind==='bomb'){
    voice(ac.destination,now,165,.52,.34,'sine',32);
    const noise=ac.createBuffer(1,Math.floor(ac.sampleRate*.83),ac.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),env=ac.createGain();
    src.buffer=noise;
    filter.type='lowpass';
    filter.frequency.setValueAtTime(6500,now);
    filter.frequency.exponentialRampToValueAtTime(110,now+.64);
    env.gain.setValueAtTime(.58,now);
    env.gain.exponentialRampToValueAtTime(.001,now+.82);
    src.connect(filter).connect(env).connect(ac.destination);
    src.start(now);
  }
}
const bursts=[];
function burst(kind,x,y){
  soundEffect(kind);
  bursts.push({kind,x,y,start:frame});
}
function drawBursts(){
  for(let i=bursts.length-1;i>=0;i--){
    const {kind,x,y,start}=bursts[i],bomb=kind==='bomb'||kind==='fire';
    const p=(frame-start)/(bomb?40:27);
    if(p>=1){bursts.splice(i,1);continue;}
    ctx.save();
    ctx.translate((x+.5)*CELL,(y+.5)*CELL);
    ctx.scale(CELL,CELL);
    ctx.globalAlpha=1-p;
    if(kind==='wood'||kind==='rock'){
      const colors=kind==='wood'?['#6c301a','#e28437','#ffcd70']:['#41455c','#788399','#cedbee'];
      for(let j=0;j<14;j++){
        const x=Math.round(Math.cos(j*2.4)*p*34)/32;
        const y=Math.round((Math.sin(j*2.4)*22-32)*p+54*p*p)/32;
        ctx.fillStyle=colors[0];ctx.fillRect(x,y,.18,.15);
        ctx.fillStyle=colors[1+j%2];ctx.fillRect(x,y,kind==='wood'?.16:.12,.09);
      }
      ctx.restore();continue;
    }
    const radius=(bomb?1.7:.78)*Math.sqrt(p+.01);
    if(bomb){
      const fire=ctx.createRadialGradient(0,0,0,0,0,radius);
      fire.addColorStop(0,'#fff6c5');fire.addColorStop(.4,'#ff9b20');
      fire.addColorStop(1,'#d5230000');
      ctx.fillStyle=fire;ctx.fillRect(-radius,-radius,radius*2,radius*2);
    }
    ctx.strokeStyle=bomb?'#ffc75e':'#fff6b1';ctx.lineWidth=.045;
    ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
    for(let j=0;j<(bomb?22:10);j++){
      const a=j*2.4,r=radius*(.65+(j%5)*.17);
      ctx.save();
      ctx.translate(Math.cos(a)*r,Math.sin(a)*r+p*p*(bomb?.75:-.55));
      ctx.rotate(a+p);
      ctx.fillStyle=j%2?'#fffcd6':bomb?'#ff6620':'#ffcc21';
      ctx.fillRect(-.09,-.035,.18,.07);
      ctx.restore();
    }
    ctx.restore();
  }
}
