const forestArt=new Image();
forestArt.src='forest.png';
forestArt.onload=()=>{landscapeKey='';};
// Paisagem estática em uma camada separada. Só é refeita ao trocar de tema ou tamanho.
const landscape = document.createElement('canvas');
let landscapeKey = '';
function drawLandscape(w,h,horizon){
  const key = [scene.style,w,h,horizon].join('/');
  if(key !== landscapeKey){
    landscape.width=w;
    landscape.height=h;
    paintLandscape(landscape.getContext('2d'),w,h,horizon);
    landscapeKey=key;
  }
  ctx.drawImage(landscape,0,0);
  const rising = ['volcano','ocean','forest'].includes(scene.style);
  ctx.save();
  ctx.fillStyle=scene.accent;
  ctx.strokeStyle=scene.accent;
  for(const s of bgStars){
    const y=(s.py*h+h+(rising?-1:1)*frame*.16%h)%h;
    const x=s.px*w+Math.sin(frame*.018+s.t)*8;
    ctx.globalAlpha=.48+.32*Math.sin(s.t+frame*.04);
    ctx.beginPath();
    ctx.arc(x,y,s.r*(scene.style==='ocean'?2:1),0,Math.PI*2);
    if(scene.style==='ocean')ctx.stroke();
    else ctx.fill();
  }
  ctx.restore();
}

function paintLandscape(c,w,h,horizon){
  const style=scene.style;
  if(style==='forest' && forestArt.naturalWidth){
    const width=Math.max(w,h*.55);
    c.drawImage(forestArt,(w-width)/2,0,width,h);
    return;
  }
  const [sky,light,far,near]={
    forest:['#072440','#82e8b7','#237579','#0b3940'],
    cave:['#281431','#ffc36b','#a64938','#4c2231'],
    volcano:['#330d30','#ff8e38','#be3528','#56172a'],
    ocean:['#047397','#40ecdf','#116995','#10345d'],
    ice:['#263673','#adfff3','#648cce','#263f78'],
    night:['#170d49','#dd88ff','#6545a9','#331f65']
  }[style];
  // Nas telas largas, as montanhas aparecem nas laterais.
  const base=Math.min(h,Math.max(horizon+8,h*.26,88));
  const unit=Math.max(1,Math.min(base-48,w*.45,240));
  const gradient=c.createLinearGradient(0,48,0,h);
  gradient.addColorStop(0,sky);
  gradient.addColorStop(base/h,light);
  gradient.addColorStop(.72,near);
  gradient.addColorStop(1,scene.bg);
  c.fillStyle=gradient;
  c.fillRect(0,0,w,h);
  let seed=27;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  function shape(color,...points){
    c.fillStyle=color;
    c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();
    c.fill();
  }
  const moonX=w*.22,moonY=48+unit*.34,r=unit*.16;
  if(!['ocean','cave','volcano'].includes(style)){
    c.fillStyle='#fff9d8';
    c.shadowBlur=30;
    c.shadowColor=light;
    c.beginPath();
    c.arc(moonX,moonY,r,0,Math.PI*2);
    if(style==='night')c.arc(moonX+r*.45,moonY-r*.22,r*.88,0,Math.PI*2);
    c.fill('evenodd');
    c.shadowBlur=0;
  }
  if(style==='ocean')return paintReef(c,w,h,base,unit,random);
  for(let layer=0;layer<3;layer++){
    const color=[far,near,scene.bg][layer];
    const bottom=base+unit*(layer*.22);
    const step=unit*(style==='forest'?.18:.48);
    for(let x=-step;x<w+step;x+=step){
      const height=unit*(.22+random()*.48),top=bottom-height;
      if(style==='forest'){
        for(let k=0;k<4;k++){
          const spread=step*(.42+k*.18),y=top+height*k*.2;
          shape(color,x,y,x-spread,y+height*.4,x+spread,y+height*.4);
        }
        c.fillRect(x-step,bottom,step*2,h);
      }else{
        shape(color,x-step,h,x-step,bottom,x,top,x+step,bottom,x+step,h);
        if(style==='ice'){
          shape('#c7faff',x,top,x-step*.34,top+height*.34,x,top+height*.21,x+step*.34,top+height*.34);
        }
        if(style==='cave'){
          shape(color,x,45,x+step*.4,48+random()*unit*.5,x+step,45);
          shape(light,x,top,x+step*.14,top+height*.38,x+step*.03,top+height*.59);
        }
      }
    }
  }
  if(style==='volcano'){
    const x=w*.76,y=48+unit*.32;
    shape(near,x-unit,base,x-18,y,x+18,y,x+unit,base);
    c.shadowColor='#ff5300';c.shadowBlur=15;
    shape(light,x-22,y,x+22,y,x+43,y+36,x+11,y+8,x-4,y+52,x-6,y+10,x-40,y+30);
    c.shadowBlur=0;
  }
  const fade=c.createLinearGradient(0,base,0,h);
  fade.addColorStop(0,'#00000000');fade.addColorStop(1,scene.bg);
  c.fillStyle=fade;c.fillRect(0,base,w,h);
}

// Piso, paredes e pilares são pintados uma vez por labirinto e escala.
const terrain=document.createElement('canvas');
let terrainGrid,terrainScene;
function drawTerrain(){
  const pad=Math.ceil(CELL*.4);
  if(terrainGrid!==grid || terrainScene!==scene || terrain.width!==W_PX+2*pad){
    terrain.width=W_PX+2*pad;
    terrain.height=H_PX+2*pad;
    const c=terrain.getContext('2d');
    c.translate(pad,pad);
    c.scale(CELL/32,CELL/32);
    buildTerrain(c);
    terrainGrid=grid;
    terrainScene=scene;
  }
  ctx.drawImage(terrain,-pad,-pad);
}

function buildTerrain(c){
  // Caminho, borda, frente, topo, luz, detalhe.
  const [ground,edge,face,top,rim,gem]={
    forest:['#507044','#101e26','#43525c','#53933f','#bde956','#ffe173'],
    cave:['#493131','#241623','#784537','#bf8158','#f7bd7d','#ffbf47'],
    ocean:['#135573','#082139','#1e5c75','#47a7ae','#a0f3da','#ff977b'],
    volcano:['#4e2726','#230f1c','#832e27','#b65436','#ff9951','#ffda54'],
    ice:['#285581','#102b52','#407bb0','#7ec4e4','#edffff','#cdfaff'],
    night:['#382c56','#170e30','#513385','#8862b3','#d9acf9','#ffd36d']
  }[scene.style];
  let seed=713;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  function box(x,y,w,h,color,r=0){
    c.fillStyle=color;
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fill();
  }
  const forest=scene.style==='forest';
  box(-5,-6,COLS*32+10,ROWS*32+15,'#0a141b',3);
  box(0,0,COLS*32,ROWS*32,ground);
  const blocks=[];
  for(let y=0;y<=ROWS;y++)for(let x=0;x<=COLS;x++){
    const u=x*32,v=y*32;
    if(x<COLS && y<ROWS){
      box(u,v,32,32,'#00000012');
      box(u+1,v+1,31,31,rand()<.5?'#ffffff0b':'#ffffff15',4);
      for(let k=0;k<10;k++){
        const a=u+4+rand()*23,b=v+4+rand()*23;
        box(a,b,2+rand()*2,1.5,'#00000030',.7);
        box(a,b+1.5,2,1,'#ffffff22');
      }
    }
    if(forest && x<COLS && y<ROWS){
      // Terra batida acompanha as saídas de cada casa.
      for(const d of [0,N,S,E,W]){
        if(d&&!canMove(x,y,d))continue;
        const a=u+16+(DX[d]||0)*11,b=v+16+(DY[d]||0)*11;
        box(a-10,b-10,20,20,'#817348',5);
        box(a-8,b-8,16,16,'#928055',4);
      }
      for(let k=0;k<28;k++){
        const a=u+Math.floor(rand()*31),b=v+Math.floor(rand()*31);
        box(a,b,rand()*2+1,1,k%2?'#ffdc8d35':'#30162332');
      }
    }
    // Cada aresta fechada corresponde à mesma barreira usada por canMove.
    if(x<COLS && (y===ROWS || !canMove(x,y,N)))blocks.push([u+5,v-3,22,6]);
    if(y<ROWS && (x===COLS || !canMove(x,y,W)))blocks.push([u-3,v+5,6,22]);
    blocks.push([u-5,v-5,10,10]);
  }
  for(const [x,y,w,h] of blocks){
    box(x-1,y,w+5,h+7,'#03091740',2);
    box(x,y,w+2,h+4,'#03091770',2);
  }
  for(const [x,y,w,h] of blocks){
    const pillar=w===h;
    const z=pillar?3:2;
    box(x-.6,y-z-.6,w+1.2,h+z+1.8,edge,2);
    box(x+.6,y-z,w-1.2,h+z,face,1.5);
    box(x+.5,y-z,w-1,h,top,1.5);
    box(x+1,y-z,w-2,1.5,rim,1);
    box(x+.6,y-z+1,1,h-2,'#ffffff52');
    box(x+w-2,y-z+1,1,h-1,'#00000033');
    box(x+2,y-z+h-1,w-4,1,'#00000038');
    // Pedras talhadas e musgo.
    for(let j=1;j<w-2;j+=6){
      box(x+j,y+h-z,4,z-1,'#ffffff28');
      box(x+j+4,y+h-z,1,z,'#10152889');
    }
    if(forest){
      const shade=['#204830','#396932','#74b834','#9bd640','#c7ed5b'];
      for(let j=0;j<22;j++){
        const a=x+Math.floor(rand()*(w-2)),b=y-z+Math.floor(rand()*(h-1));
        const tint=Math.min(4,Math.floor((1-(b-y+z)/h)*3+rand()*2));
        box(a,b,3,2,shade[tint]);
        if(j%3===0)box(a+1,b-1,1,1,'#daf079');
      }
      if(pillar&&rand()<.3){
        const bloom=rand()<.5?'#ff91ba':'#fff1cf';
        box(x+4,y-1,5,1.5,bloom);box(x+6,y-3,1.5,5,bloom);
        box(x+6,y-1,1.5,1.5,'#ffb127');
      }
      continue;
    }
    if(pillar){
      box(x+1.5,y-z+1.5,7,7,'#00000026',1);
      box(x+2,y-z+2.5,6,5,top,1);
      if(rand()<.16){
        c.save();
        c.translate(x+5,y-z+5);
        c.rotate(Math.PI/4);
        box(-2.5,-2.5,5,5,edge,1);
        box(-2,-2,4,4,gem,1);
        box(-2,-2,3,1,'#fff9');
        c.restore();
      }
    }else{
      for(let i=0;i<3;i++)box(x+2+rand()*(w-5),y-z+2+rand()*(h-4),1.6,1,'#00000030');
    }
  }
}

// Recife em planos de profundidade, com corais ramificados e algas.
function paintReef(c,w,h,base,unit,random){
  const water=c.createLinearGradient(0,48,0,base);
  water.addColorStop(0,'#55dcd7');
  water.addColorStop(.35,'#148ea6');
  water.addColorStop(1,'#052644');
  c.fillStyle=water;
  c.fillRect(0,48,w,h);
  for(let i=0;i<18;i++){
    const x=random()*w*1.4;
    const ray=c.createLinearGradient(x,48,x,base);
    ray.addColorStop(0,'#daffff40');
    ray.addColorStop(1,'#daffff00');
    c.fillStyle=ray;
    c.beginPath();
    c.moveTo(x,48);c.lineTo(x+random()*24,48);
    c.lineTo(x-unit*.35,base);c.lineTo(x-unit*.75,base);
    c.fill();
  }
  for(let i=0;i<14;i++){
    c.save();
    c.translate(w*(.18+random()*.68),48+unit*(.15+random()*.4));
    const size=.4+random()*.65;
    c.scale(size,size);
    c.fillStyle='#03415eae';
    c.beginPath();c.ellipse(0,0,10,4.5,0,0,Math.PI*2);c.fill();
    c.beginPath();c.moveTo(7,0);c.lineTo(15,-5);c.lineTo(15,5);c.fill();
    c.fillStyle='#9fedea';c.fillRect(-7,-1,1.5,1.5);
    c.restore();
  }
  function coral(length,depth){
    c.lineWidth=depth*1.4;
    c.beginPath();c.moveTo(0,0);c.lineTo(0,-length);c.stroke();
    if(depth===1)return;
    for(const sign of [-1,1]){
      c.save();c.translate(0,-length*(.65+random()*.35));
      c.rotate(sign*(.32+random()*.52));
      coral(length*.72,depth-1);
      c.restore();
    }
  }
  c.lineCap='round';
  for(let layer=0;layer<3;layer++){
    const tone=['#116080','#073954','#051d35'][layer];
    for(let x=0;x<w+40;x+=28){
      const fringe=Math.abs(x/w-.5)*2;
      const y=base-unit*(.05+random()*.18+fringe*.22-layer*.12);
      c.fillStyle=tone;
      c.beginPath();c.ellipse(x,y+36,38,44,0,0,Math.PI*2);c.fill();
      c.fillRect(x-25,y+35,50,h);
      if(random()<.45){
        c.save();c.translate(x,y);
        c.strokeStyle=tone;coral(unit*(.04+random()*.08),4);c.restore();
      }
    }
  }
  for(const [x,color,k] of [[.06,'#df6a75',.16],[.23,'#27bead',.08],[.74,'#ffac64',.08],[.96,'#f47b83',.14]]){
    c.save();c.translate(x*w,base);c.strokeStyle=color;
    coral(unit*k,5);c.restore();
  }
  const abyss=c.createLinearGradient(0,base,0,h);
  abyss.addColorStop(0,'#052339');abyss.addColorStop(1,'#010914');
  c.fillStyle=abyss;c.fillRect(0,base,w,h);
}

// Elementos animados sobre o piso em cache, em unidades de 1/24 de casa.
function drawWeather(){
  const style=scene.style,t=Math.floor(frame/5);
  ctx.save();
  ctx.scale(CELL/24,CELL/24);
  const w=COLS*24,h=ROWS*24;
  for(let i=0;i<COLS*ROWS;i++){
    const seed=(i*7919+17)%997;
    const x=i%COLS*24+5+seed%14,y=Math.floor(i/COLS)*24+17;
    const wave=Math.round(2*Math.sin(t*.33+seed));
    if(style==='forest'&&seed%3===0){
      for(let j=-1;j<=1;j++){
        ctx.fillStyle='#287044';ctx.fillRect(x+j*2,y-2,1,3);
        ctx.fillStyle=j?'#5d9d47':'#92bd54';
        ctx.fillRect(x+j*2+Math.sign(wave),y-4+Math.abs(j),2,2);
      }
    }else if(style==='ocean'){
      ctx.fillStyle='#62f4ff40';
      ctx.fillRect(x-3,y+wave,5,1);ctx.fillRect(x+2,y+wave-1,3,1);
      if(seed%4===0){
        ctx.strokeStyle='#9bfaff90';
        ctx.strokeRect(x+wave+.5,(h+seed-(t%h))%h+.5,2,2);
      }
    }else if(style==='volcano'&&seed%3===0){
      ctx.fillStyle='#a83616';ctx.fillRect(x-4,y,8,2);
      ctx.fillStyle='#ff681d';ctx.fillRect(x-2,y-1,5,2);
      ctx.fillStyle='#ffe677';ctx.fillRect(x+wave,y,2,1);
      ctx.fillStyle='#ff923c';ctx.fillRect(x+wave,y-(seed+t)%14,1,2);
    }else if(style==='ice'){
      ctx.fillStyle=i%3?'#dafbff92':'#ffffffce';
      const size=i%4?1:2;
      ctx.fillRect(x+wave,(seed+Math.floor(frame*(i%2?.32:.55)))%h,size,size);
    }else if((style==='night'||style==='cave')&&(seed+t)%27<4){
      ctx.fillStyle=scene.accent;
      ctx.fillRect(x,y-2,1,5);ctx.fillRect(x-1,y,3,1);
    }
  }
  ctx.restore();
}

function flicker(){return Math.sin(frame*.17)+.5*Math.sin(frame*.43);}
let lamps=[];
function drawLighting(pose){
  lamps=inLevelItems.filter(item=>!item.collected&&item.powId==='torch')
    .map(item=>({x:(item.x+.5)*CELL,y:(item.y+.5)*CELL,r:1.55}));
  if(torchActive)lamps.push({x:pose.x,y:pose.y,r:3.4});
  for(const bomb of bombs)lamps.push({x:(bomb.x+.5)*CELL,y:(bomb.y+.5)*CELL,r:.9});
  for(const flame of flames)lamps.push({x:(flame.x+.5)*CELL,y:(flame.y+.5)*CELL,r:1.25});
  ctx.save();
  for(const {x,y,r} of lamps){
    const radius=CELL*(r+.08*flicker());
    const light=ctx.createRadialGradient(x,y,0,x,y,radius);
    light.addColorStop(0,'#ffdf787d');light.addColorStop(.48,'#ff933731');light.addColorStop(1,'#ff7a1100');
    ctx.fillStyle=light;ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  for(const block of obstacles.values()){
    const x=(block.x+.5)*CELL,y=(block.y+.5)*CELL;
    ctx.save();ctx.translate(x,y+CELL*.26);castFloorShadow(x,y);ctx.restore();
  }
  ctx.restore();
}
function castFloorShadow(x,y){
  let dx=.07,dy=.06;
  for(const light of lamps){
    const a=(x-light.x)/CELL,b=(y-light.y)/CELL;
    const weight=Math.max(0,1-Math.hypot(a,b)/(light.r+1));
    dx+=a*weight*.22;dy+=b*weight*.22;
  }
  ctx.fillStyle='#09051965';
  ctx.fillRect(Math.round((Math.max(-.3,Math.min(.3,dx))-.25)*CELL),
    Math.round((Math.max(-.18,Math.min(.18,dy))-.07)*CELL),CELL*.5,CELL*.12);
}
