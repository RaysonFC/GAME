// Os chefes seguem a mesma ordem dos cenários em SCENES.
const bossAtlas=new Image();
bossAtlas.src='bosses.png';
const guardians=[
  ['Tronco Ancestral','Raízes','#a4ee54'],
  ['Titã de Cristal','Estilhaços','#e997ff'],
  ['Rei dos Mares','Tentáculos','#5adfff'],
  ['Dragão de Magma','Labareda','#ff8a39'],
  ['Yeti Glacial','Avalanche','#8aeaff'],
  ['Rei das Sombras','Eclipse','#db8aff']
];
let warning=null,nextAttack=0,invulnerableUntil=0;
const falls=[],impacts=[];
function resetAttacks(){
  form=0;warning=null;nextAttack=frame+150;invulnerableUntil=0;
  falls.length=impacts.length=0;
}
function enemyDefeated(e){
  if(warning?.owner===e)warning=null;
  const icon=residents[scene.style].icon;
  falls.push({x:e.x,y:e.y,start:frame,icon,big:e===boss});
  playNotes(392,247,147);
}
function corridor(origin,d,range){
  const cells=[];
  let {x,y}=origin;
  while(range-- && canWalk(x,y,d)){
    x+=DX[d];y+=DY[d];
    cells.push({x,y});
  }
  return cells;
}
function sameCell(a,b){return a.x===b.x&&a.y===b.y;}
function cross(origin,range){
  return [N,S,E,W].flatMap(d=>corridor(origin,d,range));
}
function bossTargets(){
  const target={...player};
  switch(sceneIdx){
    case 0:return [target,...cross(target,1)];
    case 1:return cross(boss,5);
    case 2:return [target,...[E,W].flatMap(d=>corridor(target,d,2))];
    case 3:return [target,...[N,S].flatMap(d=>corridor(target,d,3))];
    case 4:return [target,...cross(target,2).filter(p=>Math.abs(p.x-target.x)+Math.abs(p.y-target.y)===2)];
    case 5:return [target,...cross(boss,3)];
  }
}
function prepareAttack(){
  if(bossActive){
    const [,name,color]=guardians[sceneIdx];
    const cells=specialCells();
    if(cells.length)return {owner:boss,cells,name:form?specials[sceneIdx][form-1]:name,color,delay:84-form*9};
  }
  for(const owner of enemies()){
    if(owner===boss)continue;
    const range=owner===crab?1:owner===monster?2:owner===bat?3:4;
    const line=[N,S,E,W].map(d=>corridor(owner,d,range)).find(path=>path.some(p=>sameCell(p,player)));
    if(!line)continue;
    if(owner===crab)return {owner,cells:cross(crab,1),name:'Pinça',color:'#ff9f47',delay:54};
    if(owner===monster2&&scene.style==='ice')return {owner,cells:line,name:'Espinhos',color:'#7beaff',delay:72};
    if(owner===monster2)return {owner,cells:line,name:'Raio',color:'#ff6256',delay:60};
    const dive=owner===bat;
    return {owner,cells:line,dash:true,name:dive?'Rasante':'Investida',color:dive?'#ce89ff':'#ff879d',delay:dive?42:54};
  }
  return null;
}
function tickAttacks(){
  if(freezeActive){
    if(warning)warning.due++;
    nextAttack++;
    return;
  }
  if(warning){
    const {owner,cells,due,dash,color,x,y}=warning;
    if(!enemies().includes(owner)||owner.x!==x||owner.y!==y){
      warning=null;nextAttack=frame+60;return;
    }
    if(frame<due)return;
    warning=null;
    nextAttack=frame+(owner===boss?150-form*25:112);
    if(dash)Object.assign(owner,cells[cells.length-1]);
    for(const p of cells)impacts.push({...p,color,start:frame});
    playNotes(155,98);
    if(cells.some(p=>sameCell(p,player)))hitPlayer();
    return;
  }
  if(frame<nextAttack||frame<hiddenUntil||frame<invulnerableUntil)return;
  const attack=prepareAttack();
  nextAttack=frame+15;
  if(!attack)return;
  warning={...attack,x:attack.owner.x,y:attack.owner.y,due:frame+attack.delay};
  playNotes(466,622);
}
function drawGuardian(x,y,size,alpha=1){
  if(!bossAtlas.naturalWidth)return;
  const changed=form&&forms.naturalWidth;
  const art=changed?forms:bossAtlas;
  const s=art.naturalWidth/3;
  const row=Math.floor(sceneIdx/3)+(changed&&form===2?2:0);
  size*=1+form*.06;
  ctx.save();
  ctx.globalAlpha=alpha;
  ctx.shadowColor=guardians[sceneIdx][2];ctx.shadowBlur=8;
  ctx.drawImage(art,(sceneIdx%3)*s,row*s,s,s,x-size/2,y-size/2,size,size);
  ctx.restore();
}
function drawEncounters(){
  if(bossActive){
    const x=(boss.x+.5)*CELL,y=(boss.y+.5)*CELL;
    drawGuardian(x,y-2+Math.sin(frame*.095)*1.5,CELL,freezeActive?.55:1);
    ctx.fillStyle='#271325';ctx.fillRect(x-CELL*.4,y+CELL*.35,CELL*.8,4);
    ctx.fillStyle='#ff5252';ctx.fillRect(x-CELL*.4,y+CELL*.35,CELL*.8*bossHP/bossMaxHP,3);
  }
  for(let i=falls.length-1;i>=0;i--){
    const f=falls[i],p=(frame-f.start)/32;
    if(p>=1){falls.splice(i,1);continue;}
    const x=(f.x+.5)*CELL,y=(f.y+.5-p*.65)*CELL;
    if(f.big)drawGuardian(x,y,CELL*(1-p*.65),1-p);
    else drawObject(f.icon,f.x,f.y-p*.65,.8*(1-p*.6),{alpha:1-p,turn:p*2.5});
  }
}
// Desenhar sobre a névoa mantém os avisos legíveis nas fases escuras.
function drawWarnings(){
  ctx.save();
  if(warning){
    const pulse=.5+.5*Math.sin(frame*.22);
    for(const {x,y} of warning.cells){
      const cx=(x+.5)*CELL,cy=(y+.5)*CELL;
      ctx.fillStyle='#ff381c';ctx.globalAlpha=.14+pulse*.2;
      ctx.fillRect(cx-CELL*.37,cy-CELL*.37,CELL*.74,CELL*.74);
      ctx.globalAlpha=1;ctx.strokeStyle='#ffcf67';ctx.lineWidth=2;
      ctx.strokeRect(cx-CELL*.37,cy-CELL*.37,CELL*.74,CELL*.74);
      const bx=cx+CELL*.27,by=cy-CELL*.25;
      ctx.fillStyle='#771525';
      ctx.beginPath();ctx.arc(bx,by,CELL*.19,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#fff7b5';ctx.font='bold '+Math.round(CELL*.31)+'px monospace';
      ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText('!',bx,by);
    }

  }
  for(let i=impacts.length-1;i>=0;i--){
    const p=impacts[i],age=(frame-p.start)/22;
    if(age>=1){impacts.splice(i,1);continue;}
    ctx.globalAlpha=1-age;
    ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=9;
    const x=(p.x+.5)*CELL,y=(p.y+.5)*CELL;
    for(let j=-2;j<=2;j++){
      const height=CELL*(.8-Math.abs(j)*.18);
      ctx.fillRect(x+(j-.5)*CELL*.13,y+CELL*.3-height,CELL*.12,height);
    }
  }
  ctx.restore();
}

const forms=new Image();
forms.src='forms.png';
let form=0;
const specials=[
  ['Cipós','Selva viva'],['Prismas','Supernova'],['Maré','Redemoinho'],
  ['Brasas','Erupção'],['Nevasca','Permafrost'],['Sombras','Lua de sangue']
];
function transformBoss(){
  const stage=bossHP*3<=bossMaxHP?2:bossHP*3<=bossMaxHP*2?1:0;
  if(!bossHP||stage<=form)return;
  form=stage;
  warning=null;nextAttack=frame+42;
  bossSpeed=Math.max(26,bossSpeed-5);
  burst('magic',boss.x,boss.y);
  playNotes(165,247,330,494);
  showIG(guardians[sceneIdx][0]+' · Forma '+(form+1));
}
function specialCells(){
  const cells=bossTargets();
  if(!form)return cells;
  const add=p=>{if(!cells.some(c=>sameCell(c,p)))cells.push(p);};
  add({...player});
  // Cada forma amplia o golpe sem mudar as casas após o aviso.
  const line=(origin,dirs,length)=>dirs.forEach(d=>corridor(origin,d,length).forEach(add));
  const mark=p=>{if(p)add({x:p.x,y:p.y});};
  switch(sceneIdx){
    case 0: // Raízes também brotam nas chaves restantes.
      keys.filter(k=>!k.collected).forEach(k=>{
        mark(k);if(form===2)cross(k,1).forEach(add);
      });
      if(form===2)cross(boss,3).forEach(add);
      break;
    case 1: // Fragmentos se projetam a partir da posição do jogador.
      line(player,form===1?[N,S]:[E,W,N,S],form);
      break;
    case 2: // A maré alcança os dois lados de cada portal.
      for(const p of portals){mark({x:p.ax,y:p.ay});mark({x:p.bx,y:p.by});}
      if(form===2)line(player,[N,S],2);
      break;
    case 3: // Erupções nas armadilhas e nos corredores do dragão.
      traps.filter(t=>!t.hit).forEach(mark);
      cross(boss,form*2).forEach(add);
      break;
    case 4: // O gelo cerca o jogador e deixa a primeira casa livre.
      cross(player,form+2).filter(p=>Math.abs(p.x-player.x)+Math.abs(p.y-player.y)>1).forEach(add);
      if(form===2)cross(boss,4).forEach(add);
      break;
    case 5: // Sombras perseguem o rastro do herói.
      trail.slice(-form*3).forEach(mark);
      if(form===2)line(player,[E,W],2);
      break;
  }
  return cells;
}
// Busca a saída mais próxima da explosão. Fora da zona de risco,
// tenta interceptar o jogador sem pisar nas casas marcadas.
function moveEnemy(enemy){
  if(freezeActive)return;
  const hazards=blastPreview();
  const start=idx(enemy.x,enemy.y),escaping=hazards.has(start);
  const dumb=passivePowers.has('dumbMonster')&&enemy===monster;
  let target=player;
  if(!escaping&&!dumb&&enemy!==crab&&facing&&canWalk(player.x,player.y,facing)
    &&Math.abs(enemy.x-player.x)+Math.abs(enemy.y-player.y)>3){
    target={x:player.x+DX[facing],y:player.y+DY[facing]};
  }
  const queue=[{x:enemy.x,y:enemy.y,first:null,dist:0}],seen=new Set([start]);
  let move=null;
  for(const p of queue){
    if(escaping?!hazards.has(idx(p.x,p.y)):sameCell(p,target)){
      move=p.first;dangerDist=p.dist;break;
    }
    for(const d of [N,S,E,W]){
      if(!canWalk(p.x,p.y,d))continue;
      const x=p.x+DX[d],y=p.y+DY[d],tile=idx(x,y);
      if(seen.has(tile)||(!escaping&&hazards.has(tile)))continue;
      seen.add(tile);queue.push({x,y,first:p.first||{x,y},dist:p.dist+1});
    }
  }
  if(!escaping&&(!move||Math.random()<(dumb?.7:enemy===bat?.25:.08))){
    const options=queue.filter(p=>p.dist===1);
    if(options.length)move=options[Math.floor(Math.random()*options.length)].first;
    if(!move&&enemy===boss&&!hazards.size){
      const dest=placeRandom([player]);
      if(Math.abs(dest.x-player.x)+Math.abs(dest.y-player.y)>=3)move=dest;
    }
  }
  if(move)Object.assign(enemy,move);
}
