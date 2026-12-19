// Ordem dos quadros no atlas 3 × 2. O id fairy mantém os saves antigos.
const heroes=[
  ['fairy','Luma','Voo','Atravesse uma parede com a próxima direção.', '#83ffbb',784],
  ['tico','Tico','Escavar','Abra uma passagem permanente na próxima parede.', '#ffc258',294],
  ['nori','Nori','Bolha','Absorva ataques sem perder vida.', '#ff92cd',587],
  ['brasa','Brasa','Chama','Lance fogo pelos corredores e detone bombas do mapa.', '#ff8648',196],
  ['neve','Neve','Gelo','Imobilize os inimigos.', '#8fdaff',988],
  ['nox','Nox','Salto','Escolha uma direção para saltar paredes e ficar invisível por 5 s.', '#c28bff',392]
].map(([id,name,skill,req,color,pitch],slot)=>({id,name,skill,req,color,pitch,slot}));
function skillRank(h){return getShopLevel('skill_'+h.id);}
function skillStats(h,rank=skillRank(h)){
  const cooldown=12-(h.slot<2?2:1)*rank;
  const amount=[1,1,1+rank,5+rank,4+rank,3+rank][h.slot];
  const detail=['Passagem temporária','Passagem permanente',
    amount+(amount===1?' defesa':' defesas'),'Alcance de '+amount+' casas',
    'Gelo por '+amount+' s','Salto de até '+amount+' casas'][h.slot];
  return {cooldown,amount,summary:detail+' · recarga '+cooldown+' s'};
}
const atlas=new Image();
atlas.src='heroes.png';
const extras=new Image();
extras.src='extras.png';
function skinFor(id){return SKINS.find(s=>s.id===id)||heroes[0];}
function drawExtra(c,skin,x,y,size,phase=null){
  if(!extras.naturalWidth)return;
  const col=skin.extra%4,row=Math.floor(skin.extra/4);
  const sx=Math.round(col*extras.naturalWidth/4),sy=Math.round(row*extras.naturalHeight/2);
  const side=Math.floor(extras.naturalWidth/4);
  const floating=skin.id==='ghost';
  const walk=phase===null?0:Math.sin(phase*Math.PI);
  const lift=floating?size*(.06+.05*Math.sin(frame*.13)):walk*size*.04;
  c.save();
  c.translate(Math.round(x),Math.round(y-lift));
  if(phase!==null&&facing===W)c.scale(-1,1);
  const left=-Math.round(size/2),top=-Math.round(size/2);
  if(!walk||floating){
    c.drawImage(extras,sx,sy,side,side,left,top,size,size);
  }else{
    const cut=Math.floor(side*.8),ankle=Math.round(size*.8),half=Math.floor(size/2);
    c.drawImage(extras,sx,sy,side,cut,left,top,size,ankle);
    for(let i=0;i<2;i++){
      const bend=(i===0)===(lead===1)?Math.round(walk*size*.11):0;
      c.drawImage(extras,sx+i*side/2,sy+cut,side/2,side-cut,left+i*half,top+ankle,
        i?size-half:half,size-ankle-bend);
    }
  }
  c.restore();
}
const ability=document.getElementById('hero-ability');
let readyAt=0,hiddenUntil=0,wallSkill=null,bubble=false;
function currentHero(){return heroes.find(h=>h.id===activeSkin);}
function portrait(h){
  if(h.extra!==undefined)return `<span class="portrait extra" style="background-position:${h.extra%4*100/3}% ${h.extra>=4?100:0}%"></span>`;
  return '<span class="portrait" style="background-position:'+((h.slot%3)*50)+'% '+(h.slot>=3?100:0)+'%"></span>';
}
function syncHero(){
  const h=currentHero();
  const name=h?.name||SKINS.find(s=>s.id===activeSkin)?.name||'Luma';
  document.getElementById('hud-portrait').innerHTML=portrait(skinFor(activeSkin));
  document.getElementById('choose-hero').innerHTML=(portrait(skinFor(activeSkin)))+name+' · Trocar';
  document.getElementById('home-face').innerHTML=portrait(skinFor(activeSkin));
  document.getElementById('choose-hero').style.setProperty('--row',(h?.slot||0)*20+'%');
  document.getElementById('dialog-speaker').textContent=name;
  ability.hidden=!h;
  if(h)ability.dataset.rank=skillRank(h)+1;
  if(!h)return;
  ability.style.setProperty('--accent',h.color);
  ability.title=skillStats(h).summary+' (Espaço)';
  ability.innerHTML=portrait(h)+'<span id="skill-label"></span>';
  updateAbility();
}
function updateAbility(){
  const h=currentHero();
  if(!h)return;
  const seconds=Math.ceil((readyAt-frame)/60);
  const text=wallSkill?'Direção':bubble?'Bolha ×'+bubble:seconds>0?seconds+'s':h.skill;
  const label=document.getElementById('skill-label');
  if(label.textContent!==text)label.textContent=text;
  ability.disabled=seconds>0||!!bubble;
}
function resetHero(){
  fireballs=[];readyAt=hiddenUntil=0;
  wallSkill=null;bubble=false;stride=null;lead=1;facing=S;
  syncHero();
}
function castHero(){
  const h=currentHero();
  if(!h||gameState!=='playing'||frame<readyAt)return;
  closeDialog();
  if(h.slot<2||h.id==='nox'){
    wallSkill=wallSkill?null:h.id;
    showIG(wallSkill?(h.id==='nox'?'Escolha a direção do salto':'Escolha a direção de uma parede'):'Poder cancelado');
    updateAbility();
    return;
  }
  if(h.id==='nori'){
    if(bubble)return showIG('Bolha já ativa');
    bubble=skillStats(h).amount;
  }
  if(h.id==='brasa')fireCorridors();
  if(h.id==='neve'){
    freezeActive=true;
    freezeTimer=Math.max(freezeTimer,60*skillStats(h).amount);
  }
  spendSkill(h);
}
function spendSkill(h){
  readyAt=frame+60*skillStats(h).cooldown;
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
function shadowJump(dir){
  const h=currentHero();
  let target=null;
  for(let i=1;i<=skillStats(h).amount;i++){
    const x=player.x+i*DX[dir],y=player.y+i*DY[dir];
    if(x<0||x>=COLS||y<0||y>=ROWS)break;
    if((!run||run.id==="clock"||grid[idx(x,y)])&&!blocked(x,y)&&!traps.some(t=>!t.hit&&t.x===x&&t.y===y))target={x,y};
  }
  if(!target)return showIG('Sem espaço para pousar. Escolha outra direção.');
  wallSkill=null;stride=null;facing=dir;
  burst('magic',player.x,player.y);
  player=target;hiddenUntil=frame+300;
  spendSkill(h);
  afterMove();
}
let fireballs=[];
function fireCorridors(){
  const source={hitBoss:false};
  for(const dir of [N,S,E,W]){
    if(canMove(player.x,player.y,dir)){
      fireballs.push({...player,dir,source,left:skillStats(currentHero()).amount,due:frame+6});
    }
  }
}
function tickFireballs(){
  fireballs=fireballs.filter(ball=>{
    if(frame<ball.due)return true;
    ball.x+=DX[ball.dir];ball.y+=DY[ball.dir];ball.due+=6;
    return blastCell(ball.x,ball.y,ball.source)&&--ball.left>0&&canMove(ball.x,ball.y,ball.dir);
  });
}
function drawFireballs(){
  for(const {x,y,dir,due} of fireballs){
    const p=1-(due-frame)/6;
    ctx.save();
    ctx.translate((x+.5+p*DX[dir])*CELL,(y+.5+p*DY[dir])*CELL);
    ctx.rotate(Math.atan2(DY[dir],DX[dir]));
    ctx.scale(CELL/24,CELL/24);
    for(const [r,color] of [[5,'#c53516'],[4,'#ff8515'],[2,'#fff68b']]){
      ctx.fillStyle=color;
      ctx.fillRect(-r,-r,r*2,r*2);
      ctx.fillRect(-r*2,-r+2,r,r*2-3);
    }
    ctx.restore();
  }
}
function sprite(c,h,x,y,size){
  const side=Math.round(size);
  c.drawImage(atlas,h.slot%3*512,h.slot>=3?512:0,512,512,Math.round(x-side/2),Math.round(y-side/2),side,side);
}
// O deslocamento visual acompanha a célula lógica sem atrasar colisões.
const walkAtlas=new Image();
walkAtlas.src='steps.png';
let stride=null,lead=1,facing=null;
function stepFrames(){return (speedTimer>0?6:10)-talentRank(0)-Number(equipped(0));}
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
  if(!h){
    const skin=skinFor(activeSkin);
    if(skin.extra===undefined)return;
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y+CELL*.185));
    castFloorShadow(x,y);
    ctx.fillStyle='#0007';
    ctx.beginPath();ctx.ellipse(0,0,CELL*.22,CELL*.045,0,0,Math.PI*2);ctx.fill();
    const side=Math.round(CELL*(skin.id==='ghost'?.66:.73));
    drawExtra(ctx,skin,0,-side*.44,side,phase);
    ctx.restore();return;
  }
  if(!atlas.naturalWidth)return;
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
// O segundo dedo pode não gerar click enquanto o primeiro segura a direção.
// Preserva click sem ponteiro para teclado, acessibilidade e atalhos.
function bindAction(button,action){
  button.addEventListener('pointerdown',event=>{
    if(event.button!==0||button.disabled||gameState!=='playing')return;
    event.preventDefault();
    action();
  });
  button.addEventListener('click',event=>{
    if(event.detail===0&&!event.pointerType)action();
  });
}
bindAction(ability,castHero);
