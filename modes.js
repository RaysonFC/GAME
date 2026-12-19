// Partidas independentes usam o mundo e o herói atuais.
const challenges={
  survival:['Sobrevivência','Elimine ondas cada vez mais rápidas. Você tem três vidas.',2],
  clock:['Contra o tempo','Colete três chaves e escape em até 90 segundos.',1],
  arena:['Arena','Acerte o rival três vezes. Desvie das bombas vermelhas dele.',12]
};
let run=null;
const modes=document.getElementById('modes');
const modeStatus=document.getElementById('mode-status');
function recordFor(id){
  try{return Number(localStorage.getItem('lm_best_'+id))||0;}catch{return 0;}
}
function formatResult(id,value){
  return id==='survival'?value+' ondas':(value/60).toFixed(2).replace('.',',')+' s';
}
function showModes(){
  modes.innerHTML='<button id="close-modes" aria-label="Fechar">✕</button><h2>Escolha o modo</h2>';
  const adventure=document.createElement('button');
  adventure.dataset.modeId='adventure';
  adventure.innerHTML=artIcon(9)+'<span><strong>Aventura</strong>Escolha uma fase no mapa.'+
    '<small>'+worlds[worldOf(campaign.unlocked)]+' · Fase '+campaign.unlocked+'</small></span>';
  adventure.onclick=()=>openMap();
  modes.appendChild(adventure);
  for(const [id,[name,description,icon]] of Object.entries(challenges)){
    const button=document.createElement('button'),best=recordFor(id);
    button.dataset.modeId=id;
    button.innerHTML=artIcon(icon)+'<span><strong>'+name+'</strong>'+description+
      '<small>'+(best?'Recorde · '+formatResult(id,best):'Sem recorde')+'</small></span>';
    button.onclick=()=>startChallenge(id);
    modes.appendChild(button);
  }
  document.getElementById('close-modes').onclick=()=>modes.close();
  modes.showModal();
}

modes.addEventListener('keydown',e=>e.stopPropagation());
function startChallenge(id){
  modes.close();
  if(run)leaveChallenge();
  secretRun=false;
  run={id,level,score,lives,started:frame,waves:0,hp:3,nextBomb:frame+120,shield:0};
  document.body.dataset.challenge=id;
  homeScreen.classList.remove('show');
  document.getElementById('daily-banner').classList.remove('visible');
  level=worldOf(campaign.unlocked)*10+2;
  lives=3;score=0;
  initLevel();
  coins=[];secrets=[];fogActive=false;
  if(id!=='clock'){
    keys=[];totalKeys=0;portals=[];traps=[];obstacles.clear();
    // Pilares e corredores abertos para manobrar em todas as direções.
    grid.fill(0);
    const pillar=(x,y)=>x%2&&y%2&&y<ROWS-1;
    for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
      if(pillar(x,y))continue;
      for(const d of [N,E,S,W]){
        const a=x+DX[d],b=y+DY[d];
        if(a>=0&&b>=0&&a<COLS&&b<ROWS&&!pillar(a,b))grid[idx(x,y)]|=d;
      }
    }
    terrainGrid=null;
    inLevelItems=inLevelItems.filter(p=>!pillar(p.x,p.y));
    spawnWave();
  }
  document.getElementById('lvl-val').textContent=sceneIdx+1;
  closeDialog();
  refreshMode();
}
function spawnWave(){
  monster2Active=batActive=crabActive=false;
  const corners=[{x:COLS-1,y:ROWS-1},{x:0,y:ROWS-1},{x:COLS-1,y:0},{x:0,y:0}];
  corners.sort((a,b)=>Math.abs(b.x-player.x)+Math.abs(b.y-player.y)-Math.abs(a.x-player.x)-Math.abs(a.y-player.y));
  monster=corners[0];
  monsterSpeed=run.id==='arena'?28:Math.max(23,58-run.waves*4);
  if(run.waves>=2){monster2=corners[1];monster2Active=true;monster2Speed=monsterSpeed+8;}
  if(run.waves>=4){bat=corners[2];batActive=true;}
  warning=null;nextAttack=frame+95;
}
function leaveChallenge(){
  if(!run)return;
  ({level,score,lives}=run);
  run=null;delete document.body.dataset.challenge;
  modeStatus.textContent='';
}
function endChallenge(won){
  const {id,waves,started}=run;
  const value=id==='survival'?waves:won?Math.max(1,frame-started):0;
  const old=recordFor(id);
  const best=value>0&&(!old||(id==='survival'?value>old:value<old));
  if(best)try{localStorage.setItem('lm_best_'+id,value);}catch{}
  stopControls();closeDialog();gameState='result';
  if(won)playNotes(523,659,784,1047);
  modes.innerHTML='<h2>'+challenges[id][0]+'</h2><p>'+(won?'Vitória!':id==='clock'&&lives?'Tempo esgotado':'Fim da partida')+
    '</p><h3>'+(value?formatResult(id,value):'')+'</h3><p>'+(best?'Novo recorde!':old?'Recorde · '+formatResult(id,old):'')+
    '</p><button id="retry-mode">Jogar de novo</button><button id="exit-mode">Menu inicial</button>';
  document.getElementById('retry-mode').onclick=()=>startChallenge(id);
  document.getElementById('exit-mode').onclick=()=>{modes.close();quitToMenu();};
  modes.showModal();
}
modes.oncancel=e=>{if(gameState==='result'){e.preventDefault();document.getElementById('exit-mode').click();}};
function refreshMode(){
  const time=frame-run.started;
  const text=run.id==='clock'?'Contra o tempo · '+Math.ceil((5400-time)/60)+' s':
    run.id==='arena'?'Arena · Rival '+run.hp+'/3 · '+Math.floor(time/60)+' s':
    'Sobrevivência · Onda '+(run.waves+1);
  if(modeStatus.textContent!==text)modeStatus.textContent=text;
}
function tickChallenge(){
  if(run.id==='clock'&&frame-run.started>=5400)return endChallenge(false);
  if(run.id==='survival'&&!enemies().length){
    run.waves++;spawnWave();playNotes(523,784);
  }
  if(run.id==='arena'){
    if(run.hp<=0)return endChallenge(true);
    if(run.mine&&frame>=run.mine.due){
      const {x,y,cells}=run.mine;
      run.mine=null;
      soundEffect('bomb');
      for(const p of cells)impacts.push({...p,color:'#ff392e',start:frame});
      burst('fire',x,y);
      if(cells.some(p=>sameCell(p,player)))hitPlayer();
    }
    if(!run.mine&&!freezeActive&&frame>=run.nextBomb){
      const {x,y}=monster;
      const cells=[{x,y},...cross(monster,4)];
      if(cells.some(p=>sameCell(p,player))){
        run.mine={x,y,cells,due:frame+72};run.nextBomb=frame+156;
        playNotes(220,165);
      }
    }
  }
  refreshMode();
}
function drawChallenge(){
  if(run.id==='arena'){
    if(run.mine){
      for(const p of run.mine.cells){
        ctx.fillStyle=frame%24<12?'#ff24338a':'#ff26304a';
        ctx.fillRect(p.x*CELL+2,p.y*CELL+2,CELL-4,CELL-4);
      }
      drawObject(2,run.mine.x,run.mine.y,.84,{glow:'#ff2010'});
    }
    ctx.save();
    if(frame<run.shield)ctx.globalAlpha=.55;
    drawExtra(ctx,skinFor(activeSkin==='ninja'?'robot':'ninja'),(monster.x+.5)*CELL,(monster.y+.44)*CELL,Math.round(CELL*.8));
    ctx.restore();
  }else for(const e of enemies()){
    drawCreature(e===monster2?13:e===bat?15:residents[scene.style].icon,e,.81,scene.glow);
  }
}
