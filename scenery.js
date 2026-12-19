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
  if(style==='ocean'){
    for(let x=0;x<w;x+=100){
      shape('#bcffff24',x,48,x+25,48,x-60,h,x-210,h);
    }
    for(let i=0;i<16;i++){
      const x=w*random(),y=55+random()*unit*.63;
      shape('#00345499',x,y,x+15,y-4,x+23,y,x+15,y+4);
      shape('#00345499',x+16,y,x+27,y-5,x+27,y+5);
    }
  }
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
