// Ordem dos quadros no atlas 3 × 2. O id fairy mantém os saves antigos.
const heroes=[
  ['fairy','Luma','Voo','Atravesse uma parede com a próxima direção.', '#83ffbb',784],
  ['tico','Tico','Escavar','Abra uma passagem permanente na próxima parede.', '#ffc258',294],
  ['nori','Nori','Bolha','Bloqueie um ataque inimigo.', '#ff92cd',587],
  ['brasa','Brasa','Chama','Dispare pelos corredores, afastando inimigos e ferindo o chefe.', '#ff8648',196],
  ['neve','Neve','Gelo','Congele os inimigos por quatro segundos.', '#8fdaff',988],
  ['nox','Nox','Sombra','Atravesse inimigos sem sofrer dano por cinco segundos.', '#c28bff',392]
].map(([id,name,skill,req,color,pitch],slot)=>({id,name,skill,req,color,pitch,slot}));
const atlas=new Image();
atlas.src='heroes.png';
const ability=document.getElementById('hero-ability');
let readyAt=0,hiddenUntil=0,wallSkill=null,bubble=false;
function currentHero(){return heroes.find(h=>h.id===activeSkin);}
function portrait(h){
  return '<span class="portrait" style="background-position:'+((h.slot%3)*50)+'% '+(h.slot>=3?100:0)+'%"></span>';
}
function syncHero(){
  const h=currentHero();
  const name=h?.name||SKINS.find(s=>s.id===activeSkin)?.name||'Luma';
  document.getElementById('hud-portrait').innerHTML=h?portrait(h):getPlayerGlyph();
  document.getElementById('choose-hero').innerHTML=(h?portrait(h):getPlayerGlyph())+name+' · Trocar';
  document.getElementById('dialog-speaker').textContent=name;
  ability.hidden=!h;
  if(!h)return;
  ability.style.setProperty('--accent',h.color);
  ability.title=h.req+' (Espaço)';
  ability.innerHTML=portrait(h)+'<span id="skill-label"></span>';
  updateAbility();
}
function updateAbility(){
  const h=currentHero();
  if(!h)return;
  const seconds=Math.ceil((readyAt-frame)/60);
  const text=wallSkill?'Direção':seconds>0?seconds+'s':h.skill;
  const label=document.getElementById('skill-label');
  if(label.textContent!==text)label.textContent=text;
  ability.disabled=seconds>0;
}
function resetHero(){
  readyAt=hiddenUntil=0;
  wallSkill=null;bubble=false;stride=null;lead=1;facing=S;
  syncHero();
}
function castHero(){
  const h=currentHero();
  if(!h||gameState!=='playing'||frame<readyAt)return;
  closeDialog();
  if(h.slot<2){
    wallSkill=wallSkill?null:h.id;
    showIG(wallSkill?'Escolha a direção de uma parede':'Poder cancelado');
    updateAbility();
    return;
  }
  if(h.id==='nori'){
    if(bubble)return showIG('Bolha já ativa');
    bubble=true;
  }
  if(h.id==='brasa')fireCorridors();
  if(h.id==='neve'){
    freezeActive=true;
    freezeTimer=Math.max(freezeTimer,240);
  }
  if(h.id==='nox')hiddenUntil=frame+300;
  spendSkill(h);
}
function spendSkill(h){
  readyAt=frame+720;
  playNotes(h.pitch,h.pitch*1.5,h.pitch*2);
  burst('magic',player.x,player.y);
  showIG(h.name+' · '+h.skill);
  updateAbility();
}
function useWallSkill(dir){
  const {x,y}=player,nx=x+DX[dir],ny=y+DY[dir];
  if(nx<0||ny<0||nx>=COLS||ny>=ROWS||canMove(x,y,dir)){
    showIG('Aponte para uma parede interna');
    return false;
  }
  if(wallSkill==='tico'){
    grid[idx(x,y)]|=dir;
    grid[idx(nx,ny)]|=OPP[dir];
    terrainGrid=null;
    secrets=secrets.filter(s=>!(s.ax===x&&s.ay===y&&s.dir===dir || s.ax===nx&&s.ay===ny&&s.dir===OPP[dir]));
  }
  wallSkill=null;
  spendSkill(currentHero());
  return true;
}
function fireCorridors(){
  const enemies=[monster,monster2Active&&monster2,crabActive&&crab,batActive&&bat];
  const struck=new Set();
  for(const dir of [N,S,E,W]){
    let {x,y}=player;
    for(let i=0;i<5&&canWalk(x,y,dir);i++){
      x+=DX[dir];y+=DY[dir];
      burst('fire',x,y);
      if(bossActive&&boss.x===x&&boss.y===y)damageBoss();
      for(const enemy of enemies){
        if(enemy&&enemy.x===x&&enemy.y===y)struck.add(enemy);
      }
    }
  }
  for(const enemy of struck)Object.assign(enemy,placeRandom([player,exit,...keys]));
}
function sprite(c,h,x,y,size){
  const side=Math.round(size);
  c.drawImage(atlas,h.slot%3*512,h.slot>=3?512:0,512,512,Math.round(x-side/2),Math.round(y-side/2),side,side);
}
// O deslocamento visual acompanha a célula lógica sem atrasar colisões.
const walkAtlas=new Image();
walkAtlas.src='steps.png';
let stride=null,lead=1,facing=null;
function stepFrames(){return speedTimer>0?7:12;}
function beginStride(dir){
  facing=dir;lead=-lead;
  stride={x:player.x,y:player.y,dir,start:frame,duration:stepFrames()};
}
function heroPose(){
  const x=(player.x+.5)*CELL,y=(player.y+.5)*CELL;
  if(!stride)return {x,y,phase:null};
  const {dir,start,duration}=stride;
  const phase=(frame-start)/duration;
  if(player.x!==stride.x+DX[dir] || player.y!==stride.y+DY[dir] || phase>=1){
    stride=null;
    return {x,y,phase:null};
  }
  const remaining=CELL*(1-phase);
  return {x:x-DX[dir]*remaining,y:y-DY[dir]*remaining,phase};
}

// Altura da sola em cada quadro do atlas de caminhada (256 px).
// O ponto de apoio permanece no piso mesmo quando muda a margem da arte.
const soles=[
  [240,240,233,240], [240,240,236,236], [240,238,232,238],
  [238,238,235,234], [237,234,223,231], [235,238,230,230]
];
const idleSoles=[469,459,459,455,453,452];
// Uma linha por herói. Colunas: frente, costas, passada e joelho dobrado.
function drawWalkFrame(h,size,phase){
  const dir=facing;
  const horizontal=dir===E||dir===W;
  const extended=phase>=.24&&phase<.76;
  const column=horizontal?(extended?2:3):(dir===N?1:0);
  const flip=horizontal?dir===W:phase!==null&&lead<0;
  const lift=Math.round(CELL*.049*Math.sin(Math.PI*phase));
  ctx.scale(flip?-1:1,1);
  const offset=-Math.round(size/2);
  const top=-Math.round(size*soles[h.slot][column]/256)-lift;
  const sourceX=column*256,sourceY=h.slot*256;
  if(horizontal||phase===null){
    ctx.drawImage(walkAtlas,sourceX,sourceY,256,256,offset,top,size,size);
    return;
  }
  // Alterna o pé de apoio sem cortar a cabeça ou deslocar o tronco.
  const ankle=Math.round(size*.76),half=Math.floor(size/2);
  const bend=Math.round(Math.sin(phase*Math.PI)*CELL*.085);
  ctx.drawImage(walkAtlas,sourceX,sourceY,256,194,offset,top,size,ankle);
  for(let foot=0;foot<2;foot++){
    ctx.drawImage(walkAtlas,sourceX+foot*128,sourceY+194,128,62,
      offset+foot*half,top+ankle,foot?size-half:half,size-ankle-(foot?bend:0));
  }
}
function drawHero(x,y,phase){
  const h=currentHero();
  if(!h||!atlas.naturalWidth){
    // Trajes bônus usam os pictogramas do jogo e o mesmo ciclo de passos.
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y+CELL*.18));
    castFloorShadow(x,y);
    const lift=Math.round(Math.sin(Math.PI*phase)*CELL*.08);
    ctx.fillStyle='#ffbf51';
    for(const foot of [-1,1]){
      ctx.fillRect(Math.round(foot*CELL*.1)-2,foot===lead?-lift:0,5,3);
    }
    ctx.scale(facing===W?-1:1,1);
    ctx.fillStyle='#23112f';em(0,-CELL*.2-lift,CELL*.69,getPlayerGlyph());
    ctx.fillStyle=facing===N?'#b6a7fc':'#ffde80';
    em(0,-CELL*.24-lift,CELL*.65,getPlayerGlyph());
    ctx.restore();return;
  }
  const size=Math.round(CELL*.74);
  const floorY=Math.floor(y+CELL*.185);
  ctx.save();
  ctx.translate(Math.round(x),floorY);
  castFloorShadow(x,y);
  ctx.fillStyle='#0007';
  ctx.beginPath();ctx.ellipse(0,-CELL*.025,CELL*.23,CELL*.043,0,0,Math.PI*2);ctx.fill();
  if(bubble||wallSkill||hiddenUntil>frame){
    ctx.strokeStyle=bubble?'#75faff':h.color;
    ctx.fillStyle=bubble?'#64ffff44':'#ffffff22';
    ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,-CELL*.29,CELL*.39,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  if(hiddenUntil>frame)ctx.globalAlpha=.48;
  ctx.imageSmoothingEnabled=false;
  if((phase!==null||(facing&&facing!==S)) && walkAtlas.naturalWidth)drawWalkFrame(h,size,phase);
  else{
    const side=Math.round(CELL*.78);
    sprite(ctx,h,0,side*(.5-idleSoles[h.slot]/512),side);
  }
  ctx.restore();
}
ability.addEventListener('click',castHero);
