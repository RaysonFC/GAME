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
let readyAt=0,hiddenUntil=0,wallSkill=null,bubble=false,facing=1;
function currentHero(){return heroes.find(h=>h.id===activeSkin);}
function portrait(h){
  return '<span class="portrait" style="background-position:'+((h.slot%3)*50)+'% '+(h.slot>=3?100:0)+'%"></span>';
}
function syncHero(){
  const h=currentHero();
  const name=h?.name||SKINS.find(s=>s.id===activeSkin)?.name||'Luma';
  document.getElementById('choose-hero').innerHTML=(h?portrait(h):getPlayerEmoji())+name+' · Trocar';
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
  wallSkill=null;bubble=false;facing=1;stride=null;lead=1;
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
    for(let i=0;i<5&&canMove(x,y,dir);i++){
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
let stride=null,lead=1;
function beginStride(dir){
  lead=-lead;
  stride={x:player.x,y:player.y,dir,start:frame,duration:speedTimer>0?5:9};
  if(dir===E||dir===W)facing=dir===W?-1:1;
}
function heroPose(){
  const x=(player.x+.5)*CELL,y=(player.y+.5)*CELL;
  if(!stride)return {x,y,swing:0};
  const {dir,start,duration}=stride;
  const phase=(frame-start)/duration;
  // Portais e renascimentos nunca atravessam o mapa a pé.
  if(phase>=1 || player.x!==stride.x+DX[dir] || player.y!==stride.y+DY[dir]){
    stride=null;
    return {x,y,swing:0};
  }
  const remaining=CELL*(1-phase);
  return {x:x-DX[dir]*remaining,y:y-DY[dir]*remaining,swing:Math.sin(Math.PI*phase)*lead};
}

// Posição dos tornozelos no quadro de 512 px e cores das botas ou patas.
const feet=[
  [408,189,361,273,54,'#a64b31','#ffae57'],
  [393,134,392,264,56,'#a55730','#ffd08a'],
  [392,136,357,257,48,'#ff91ba','#ffe1ed'],
  [385,196,412,311,61,'#563453','#ffe59a'],
  [389,128,373,249,53,'#d5c5ef','#ffffff'],
  [403,141,335,239,49,'#e28021','#ffe67c']
];
function walkSprite(h,size,swing){
  const [ankle,left,right,center,spread,base,tip]=feet[h.slot];
  ctx.save();
  ctx.scale(size/512,size/512);
  ctx.translate(-256,-256);
  // Patas alternadas com apoio, elevação e avanço.
  for(const side of [-1,1]){
    const step=side*swing;
    const lift=Math.max(0,step)*48;
    const advance=step*29;
    const hip=center+side*spread;
    const toe=hip+advance;
    const sole=ankle+58-lift+Math.max(0,-step)*10;
    ctx.lineCap='round';
    for(const [width,color] of [[68,'#190e24'],[42,base]]){
      ctx.lineWidth=width;ctx.strokeStyle=color;
      ctx.beginPath();ctx.moveTo(hip,ankle-16);
      ctx.lineTo(hip+advance*.65,ankle+6-lift*.55);
      ctx.lineTo(toe,sole-28);ctx.stroke();
    }
    ctx.fillStyle='#190e24';ctx.fillRect(toe-36,sole-43,76,48);
    ctx.fillStyle=base;ctx.fillRect(toe-25,sole-37,55,31);
    ctx.fillStyle=tip;ctx.fillRect(toe-14,sole-33,43,12);
  }
  // Mantém cauda, asas e acessórios fora do recorte das pernas.
  ctx.beginPath();
  ctx.rect(0,0,512,512);
  ctx.rect(left,ankle,right-left,512-ankle);
  ctx.clip('evenodd');
  sprite(ctx,h,256,256,512);
  ctx.restore();
}
function drawHero(x,y,swing){
  const h=currentHero();
  if(!h||!atlas.naturalWidth)return em(x,y,CELL*.74,getPlayerEmoji());
  const size=CELL*(h.slot===2?.96:.90);
  ctx.save();
  ctx.translate(Math.round(x),Math.round(y));
  ctx.fillStyle='#0007';
  ctx.beginPath();ctx.ellipse(0,CELL*.29,CELL*.26,CELL*.08,0,0,Math.PI*2);ctx.fill();
  if(bubble||wallSkill||hiddenUntil>frame){
    ctx.strokeStyle=bubble?'#75faff':h.color;
    ctx.fillStyle=bubble?'#64ffff44':'#ffffff22';
    ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,CELL*.44,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  if(hiddenUntil>frame)ctx.globalAlpha=.48;
  ctx.scale(facing,1);
  ctx.imageSmoothingQuality='high';
  if(swing){
    ctx.translate(0,-Math.abs(swing)*CELL*.045);
    walkSprite(h,size,swing);
  }else sprite(ctx,h,0,0,size);
  ctx.restore();
}
ability.addEventListener('click',castHero);
