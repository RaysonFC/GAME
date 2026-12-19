// O relógio de combate usa os mesmos passos de 60 Hz do labirinto.
const fuseFrames=90, blastRange=3;
const obstacles=new Map();
const attackButton=document.getElementById('attack-btn');
const attackLabel=document.getElementById('attack-label');
let bombs=[], waves=[], flames=[];
function blocked(x,y){return obstacles.has(idx(x,y));}
function canWalk(x,y,d){return canMove(x,y,d)&&!blocked(x+DX[d],y+DY[d]);}
function enemies(){
  return [monster,monster2Active&&monster2,crabActive&&crab,batActive&&bat,bossActive&&boss]
    .filter(e=>e&&e.x>=0);
}
function nearestEnemy(){
  const distance=e=>Math.abs(e.x-player.x)+Math.abs(e.y-player.y);
  return enemies().sort((a,b)=>distance(a)-distance(b))[0];
}
function initCombat(occupied){
  bombs=[];waves=[];flames=[];
  resetAttacks();
  syncBombButton();
  const reserved=new Set([...occupied,...enemies(),...secrets.flatMap(s=>[{x:s.ax,y:s.ay},{x:s.bx,y:s.by}])]
    .map(p=>idx(p.x,p.y)));
  // Deixa uma saída livre para o único adversário da fase.
  const target=nearestEnemy();
  if(target){
    const d=[N,S,E,W].find(dir=>canMove(target.x,target.y,dir));
    if(d)reserved.add(idx(target.x+DX[d],target.y+DY[d]));
  }
  const candidates=[];
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
    if(x+y>2&&!reserved.has(idx(x,y)))candidates.push({x,y});
  }
  const count=Math.min(candidates.length,6+Math.min(level,5));
  for(let i=0;i<count;i++){
    const pos=candidates.splice(Math.floor(Math.random()*candidates.length),1)[0];
    const stone=i%3===1;
    const loot=stone?null:['freeze','speed','magnet'][Math.floor(Math.random()*3)];
    obstacles.set(idx(pos.x,pos.y),{...pos,stone,loot});
  }
}
const elements=[
  {name:'Fogo',color:'#ff955d',hint:'Fogo · explosão em linha reta',palette:['#db3019','#ff9115','#fff6a1']},
  {name:'Gelo',color:'#87eeff',hint:'Gelo · congela inimigos por 3 s',palette:['#257cd6','#60ecff','#e0ffff']},
  {name:'Raio',color:'#ffeb65',hint:'Raio · percorre curvas e bifurcações',palette:['#9146ea','#ffd832','#ffffce']}
];
let element=0,remote=false;
const elementButton=document.getElementById('element');
const fuseButton=document.getElementById('fuse');
const trigger=document.getElementById('trigger');
elementButton.onclick=()=>{
  if(gameState!=='playing')return;
  element=(element+1)%elements.length;
  elementButton.style.setProperty('--element',elements[element].color);
  elementButton.textContent=elements[element].name;
  showIG(elements[element].hint);
};
fuseButton.onclick=()=>{
  if(gameState!=='playing')return;
  remote=!remote;
  fuseButton.textContent=remote?'Remota':'1,5 s';
  fuseButton.setAttribute('aria-pressed',remote);
  showIG(remote?'Plante e toque em Detonar':'Próxima bomba · 1,5 s');
};
trigger.onclick=()=>{
  if(gameState!=='playing')return;
  for(const b of bombs)b.due=frame;
  playNotes(330,220);
};

// A mesma regra de propagação é usada na previsão e em cada onda real.
function waveBranches(x,y,dir,left,source){
  if(left<=0)return [];
  return (source.element===2||!dir?[N,S,E,W]:[dir])
    .filter(d=>canMove(x,y,d)&&!source.visited.has(idx(x+DX[d],y+DY[d])))
    .map(d=>({x,y,dir:d,left,source,due:frame+4}));
}
function blastPreview(){
  const area=new Map(),queue=[...bombs],chained=new Set();
  for(const b of queue){
    const {x,y,range,element}=b;
    const source={element,visited:new Set([idx(x,y)])};
    area.set(idx(x,y),element);
    const frontier=waveBranches(x,y,0,range,source);
    for(const w of frontier){
      const nx=w.x+DX[w.dir],ny=w.y+DY[w.dir],tile=idx(nx,ny);
      if(source.visited.has(tile))continue;
      source.visited.add(tile);
      area.set(tile,element);
      const trap=traps.find(t=>!t.hit&&sameCell(t,{x:nx,y:ny}));
      if(trap){
        if(!chained.has(tile)){
          queue.push({...trap,range:blastRange,element:0});
          chained.add(tile);
        }
      }else if(!blocked(nx,ny))frontier.push(...waveBranches(nx,ny,w.dir,w.left-1,source));
    }
  }
  return area;
}
function drawPreview(){
  if(!bombs.length)return;
  ctx.save();
  for(const [tile,type] of blastPreview()){
    const x=tile%COLS*CELL,y=Math.floor(tile/COLS)*CELL;
    ctx.fillStyle=ctx.strokeStyle=elements[type].color;
    ctx.globalAlpha=.15+.06*Math.sin(frame*.18);
    ctx.fillRect(x+3,y+3,CELL-6,CELL-6);
    ctx.globalAlpha=.92;
    ctx.lineWidth=2;ctx.setLineDash([4,3]);
    ctx.strokeRect(x+4,y+4,CELL-8,CELL-8);
  }
  ctx.restore();
}
function syncBombButton(){
  trigger.disabled=!bombs.length;
  const capacity=1+talentRank(2),left=capacity-bombs.length;
  attackButton.disabled=left<=0;
  const seconds=bombs.length?Math.max(0,bombs[0].due-frame)/60:0;
  attackLabel.textContent=left<=0&&!Number.isFinite(seconds)?'Armada':left<=0?seconds.toFixed(1).replace('.',',')+' s':
    capacity===1?'Bomba':left+'/'+capacity;
}
function plantBomb(){
  if(gameState!=='playing'||bombs.length>=1+talentRank(2))return;
  if(bombs.some(b=>b.x===player.x&&b.y===player.y))return;
  closeDialog();
  bombs.push({x:player.x,y:player.y,element,due:remote?Infinity:frame+fuseFrames,range:blastRange+Number(equipped(2))});
  bombs.sort((a,b)=>a.due-b.due);
  syncBombButton();
  playNotes(330,440);
}
attackButton.addEventListener('click',plantBomb);
function spreadBlast(x,y,range=blastRange,type=0){
  soundEffect('bomb');
  if(type===1)playNotes(1047,1568);
  if(type===2)playNotes(880,247,988);
  const source={hitBoss:false,element:type,visited:new Set([idx(x,y)])};
  waves.push(...waveBranches(x,y,0,range,source));
  return source;
}
function blastCell(x,y,source){
  const planted=bombs.findIndex(b=>b.x===x&&b.y===y);
  if(planted>=0){
    const [b]=bombs.splice(planted,1);
    spreadBlast(x,y,b.range,b.element);
    syncBombButton();
  }
  // Consome a armadilha antes de propagar, inclusive em cadeias circulares.
  const trap=traps.find(t=>!t.hit&&t.x===x&&t.y===y);
  if(trap){
    trap.hit=true;
    spreadBlast(x,y);
    burst('fire',x,y);
  }
  const tile=idx(x,y);
  flames.push({x,y,start:frame,element:source.element||0});
  const block=obstacles.get(tile);
  if(block){
    obstacles.delete(tile);
    if(block.loot)inLevelItems.push({x,y,powId:block.loot,collected:false});
    burst(block.stone?'rock':'wood',x,y);
    return false;
  }
  for(const enemy of enemies()){
    if(enemy.x!==x||enemy.y!==y)continue;
    if(run?.id==='arena'){
      if(frame>=run.shield){
        run.hp--;run.shield=frame+72;
        burst('magic',x,y);playNotes(330,165);
        if(source.element===1){freezeActive=true;freezeTimer=180;}
        refreshMode();
      }
      continue;
    }
    if(source.element===1){
      freezeActive=true;freezeTimer=Math.max(freezeTimer,180);
      if(enemy!==boss)continue;
    }
    if(enemy===boss){
      if(!source.hitBoss)damageBoss(true);
      source.hitBoss=true;
      continue;
    }
    enemyDefeated(enemy);
    enemy.x=enemy.y=-99;
    if(enemy===monster2)monster2Active=false;
    if(enemy===crab)crabActive=false;
    if(enemy===bat)batActive=false;
    const pts=100*level*(passivePowers.has('doubleScore')?2:1);
    score+=pts;
    document.getElementById('score-val').textContent=score;
    spawnFloat('+'+pts,x,y);
    burst('magic',x,y);
    dangerDist=999;
    scheduleSave();
  }
  return !trap;
}
function tickCombat(){
  flames=flames.filter(f=>frame-f.start<18);
  if(bombs.length){
    while(bombs.length&&bombs[0].due<=frame){
      const {x,y,range,element}=bombs.shift();
      blastCell(x,y,spreadBlast(x,y,range,element));
      syncBombButton();
    }
    if(bombs.some(b=>[48,18].includes(b.due-frame)))playNotes(660);
    if(frame%6===0)syncBombButton();
  }
  if(!waves.length)return;
  // Novas explosões entram na próxima rodada, sem perder as ondas em curso.
  const current=waves;
  waves=[];
  for(const w of current){
    if(frame<w.due){waves.push(w);continue;}
    if(!canMove(w.x,w.y,w.dir))continue;
    w.x+=DX[w.dir];w.y+=DY[w.dir];w.due+=4;
    const tile=idx(w.x,w.y);
    if(w.source.visited.has(tile))continue;
    w.source.visited.add(tile);
    if(blastCell(w.x,w.y,w.source))waves.push(...waveBranches(w.x,w.y,w.dir,w.left-1,w.source));
  }
}

function drawBlock({x,y,stone}){
  ctx.save();
  ctx.translate((x+.5)*CELL,(y+.5)*CELL);
  ctx.scale(CELL/32,CELL/32);
  const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  box(-10,7,22,5,'#10111c80');
  if(stone){
    const rock=(x,y,w,h,top,face)=>{
      box(x+1,y-1,w-2,h+2,'#181829');box(x-1,y+1,w+2,h-2,'#181829');
      box(x,y+1,w,h-2,face);box(x+2,y,w-4,h-1,face);
      box(x+1,y+1,w-3,Math.floor(h*.45),top);
      box(x+2,y,w-5,2,'#e0e5e2');box(x+1,y+2,2,3,top);
    };
    rock(-8,-10,14,15,'#adbac4','#59607c');
    rock(0,-3,11,12,'#94a3bc','#45465d');
    rock(-11,-1,12,11,'#c6cfdb','#70778a');
  }else{
    box(-11,-11,22,22,'#391e1b');box(-10,-10,20,19,'#d78430');
    box(-10,-10,20,3,'#ffd375');box(-10,-6,20,1,'#6b301d');
    box(-8,-4,16,11,'#73311e');
    for(let i=-7;i<=5;i+=4)box(i,-4,3,11,'#ae5426');
    for(let i=0;i<13;i++){
      box(i-7,i-4,3,2,'#f7aa44');box(i-7,7-i,3,2,'#ffcc69');
    }
    for(const i of [-9,8])for(const j of [-5,7])box(i,j,2,2,'#472a24');
  }
  ctx.restore();
}
function drawCombat(){
  for(const block of obstacles.values())drawBlock(block);
  for(const {x,y,due,element} of bombs){
    drawObject(2,x,y,.78,{glow:elements[element].color});
    ctx.save();
    ctx.translate((x+.5)*CELL,(y+.5)*CELL);
    ctx.lineWidth=3;ctx.strokeStyle=elements[element].color;
    ctx.beginPath();ctx.arc(0,0,CELL*.414,-Math.PI/2,Math.PI*(Number.isFinite(due)?2*(due-frame)/fuseFrames-.5:1.5));ctx.stroke();
    ctx.restore();
  }
  for(const f of flames){
    const p=(frame-f.start)/18;
    ctx.save();
    ctx.translate((f.x+.5)*CELL,(f.y+.5)*CELL);
    ctx.globalAlpha=1-p*p;
    ctx.scale(CELL/32,CELL/32);
    // Três camadas de línguas de fogo em uma malha de 32 pixels.
    for(let layer=0;layer<3;layer++){
      ctx.fillStyle=elements[f.element||0].palette[layer];
      for(let i=layer-4;i<=4-layer;i++){
        const wave=Math.sin(i*7+Math.floor(frame/3)*2+f.x+f.y);
        const height=Math.max(1,Math.round((17+wave*5-Math.abs(i)*2-layer*4)*(1-p*.7)));
        const base=Math.round((9-layer*2-Math.abs(i))*(1-p));
        ctx.fillRect(i*3-1,base-height,3,height);
      }
    }
    ctx.fillStyle=elements[f.element||0].color;
    for(let j=0;j<6;j++)ctx.fillRect(Math.round(Math.sin(j*5+p)*13),-Math.floor((10+j*3)*p),2,2);
    ctx.restore();
  }
}
