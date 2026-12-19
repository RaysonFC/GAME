// Atlas 4 × 4. O mesmo índice identifica o desenho no tabuleiro e na interface.
const objects=new Image();
objects.src='objects.png';
const wildlife=new Image();
wildlife.src='wildlife.png';
function paintIcon(c,index,x,y,size){
  const extra=index>=16,art=extra?wildlife:objects;
  if(!art.naturalWidth)return;
  const columns=extra?2:4,slot=extra?index-16:index,side=art.naturalWidth/columns;
  c.drawImage(art,slot%columns*side,Math.floor(slot/columns)*side,side,side,x,y,size,size);
}
function drawReplayEnemy(c,lvl,x,y,size){
  const i=worldOf(lvl);
  if(!isGuardian(lvl))return paintIcon(c,residents[SCENES[i].style].icon,x,y,size);
  const side=bossAtlas.naturalWidth/3;
  if(side)c.drawImage(bossAtlas,i%3*side,Math.floor(i/3)*side,side,side,x,y,size,size);
}
const powerArt={freeze:3,speed:4,magnet:5,torch:6,radar:7};
function artIcon(index){
  return `<i class="pixel-icon" aria-hidden="true" style="background-position:${index%4*100/3}% ${Math.floor(index/4)*100/3}%"></i>`;
}
function drawObject(index,x,y,scale,{lift=0,glow,turn=0,width=1,alpha=1}={}){
  if(!objects.naturalWidth)return;

  const size=Math.round(CELL*scale);
  ctx.save();
  ctx.translate(Math.round((x+.5)*CELL),Math.round((y+.5)*CELL));
  ctx.fillStyle='#03091b70';
  ctx.beginPath();
  ctx.ellipse(0,size*.32,size*.33,size*.1,0,0,Math.PI*2);
  ctx.fill();
  ctx.translate(0,-Math.round(lift));
  ctx.rotate(turn);
  ctx.scale(width,1);
  ctx.globalAlpha=alpha;
  if(glow){ctx.shadowColor=glow;ctx.shadowBlur=7;}
  ctx.imageSmoothingQuality='high';
  paintIcon(ctx,index,-size/2,-size/2,size);
  ctx.restore();
}
function drawPickups(){
  const open=keysCollected>=totalKeys&&!bossActive;
  if(!run||run.id==='clock')drawObject(open?9:8,exit.x,exit.y,.85,{glow:open?'#60ffb9':null});
  for(const k of keys){
    if(k.collected)continue;
    const lift=2+Math.sin(frame*.085+k.x)*2;
    drawObject(1,k.x,k.y,.68,{lift,glow:'#ffc331'});
    if(getShopEffect('keyHalo')){
      ctx.save();
      ctx.strokeStyle='#ffed92';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.arc((k.x+.5)*CELL,(k.y+.5)*CELL-lift,CELL*.41,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
  }
  for(const item of inLevelItems){
    if(!item.collected)drawObject(powerArt[item.powId],item.x,item.y,.63,{
      lift:1.5*Math.sin(frame*.09+item.y),glow:POWERUP_DEFS[item.powId].color
    });
  }
  for(const coin of coins){
    if(coin.collected)continue;
    const phase=frame*.077+coin.x;
    drawObject(0,coin.x,coin.y,.58,{width:.32+.68*Math.abs(Math.cos(phase)),lift:Math.sin(phase)*2,glow:'#f9a526'});
  }
  for(const p of portals){
    const opts={turn:frame*.045,glow:p.col};
    for(const [x,y] of [[p.ax,p.ay],[p.bx,p.by]]){
      drawObject(10,x,y,.75,opts);
      ctx.save();
      ctx.strokeStyle=p.col;
      ctx.lineWidth=2;
      ctx.beginPath();ctx.arc((x+.5)*CELL,(y+.5)*CELL,CELL*.36,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
  }
  for(const tr of traps){
    if(!tr.hit)drawObject(2,tr.x,tr.y,.69,{glow:frame%30<12?'#ff6630':null});
  }
}
function drawCreature(index,enemy,scale,color){
  if(enemy.x<0)return;
  if(enemy.x===exit.x&&enemy.y===exit.y){
    drawObject(index,enemy.x-.18,enemy.y-.15,.57,{glow:color});
    return;
  }
  const lift=index===14?0:2+Math.sin(frame*(index===15?.24:.11)+index)*2;
  drawObject(index,enemy.x,enemy.y,scale,{lift,glow:freezeActive?'#76efff':color,alpha:freezeActive?.64:1});
  if(freezeActive)drawObject(3,enemy.x+.22,enemy.y-.24,.32);
}
