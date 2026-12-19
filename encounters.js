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
  warning=null;nextAttack=frame+150;invulnerableUntil=0;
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
    const cells=bossTargets();
    if(cells.length)return {owner:boss,cells,name,color,delay:84};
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
    nextAttack=frame+(owner===boss?150:112);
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
  const s=bossAtlas.naturalWidth/3;
  ctx.save();
  ctx.globalAlpha=alpha;
  ctx.shadowColor=guardians[sceneIdx][2];ctx.shadowBlur=8;
  ctx.drawImage(bossAtlas,(sceneIdx%3)*s,Math.floor(sceneIdx/3)*s,s,s,x-size/2,y-size/2,size,size);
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
