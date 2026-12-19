const worlds=['Floresta Encantada','Minas de Cristal','Reino Submerso','Vulcão Infernal','Reino Congelado','Castelo das Sombras'];
const stagesPerWorld=10;
const lastStage=worlds.length*stagesPerWorld;
const worldOf=n=>Math.floor((n-1)/stagesPerWorld);
const isGuardian=n=>n%stagesPerWorld===0;
const campaign={unlocked:1,stars:{},caches:{}};
function restoreCampaign(saved){
  campaign.stars={};
  campaign.caches={};
  worlds.forEach((_,i)=>{
    const value=saved.campaign?.caches?.[i];
    if(value===1||value===2)campaign.caches[i]=value;
  });
  // Os saves antigos guardavam só a fase, sem histórico de estrelas.
  const n=saved.campaign?.unlocked??saved.level;
  campaign.unlocked=Number.isInteger(n)?Math.max(1,Math.min(lastStage,n)):1;
  for(let i=1;i<=campaign.unlocked;i++){
    const value=saved.campaign?.stars?.[i];
    if([1,2,3].includes(value))campaign.stars[i]=value;
  }
  return campaign.unlocked;
}
function completeStage(n,stars){
  campaign.stars[n]=Math.max(campaign.stars[n]||0,stars);
  campaign.unlocked=Math.max(campaign.unlocked,Math.min(n+1,lastStage));
}
const mapDialog=document.getElementById('adventure');
const pathPoints=[[20,91],[48,86],[78,79],[66,67],[33,63],[18,50],[46,43],[78,38],[71,24],[43,13]];
let mapWorld=0;
function openMap(advance=false){
  const n=gameState==='win'&&!secretRun?Math.min(level+1,lastStage):gameState==='intro'?campaign.unlocked:level;
  mapDialog.showModal();
  if(gameState==='win'&&!secretRun&&worldOf(n)!==worldOf(level)){
    mapWorld=worldOf(level);changeWorld(worldOf(n));
  }else renderWorld(worldOf(n));
  if(gameState==='win'&&!secretRun&&n!==level){
    const proceed=()=>{if(advance===true)startStage(n);};
    if(worldOf(n)===worldOf(level))walkRoute((n-1)%10,proceed);
    else if(advance===true){
      const token=journey;
      travelling=true;
      setTimeout(()=>{
        if(token!==journey||!mapDialog.open)return;
        travelling=false;proceed();
      },reducedMotion.matches?0:520);
    }
  }
}
function renderWorld(i){
  stopJourney();
  mapWorld=i;
  const first=1+i*stagesPerWorld;
  const end=first+stagesPerWorld-1;
  const points=pathPoints.map(p=>p.join(','));
  const total=Object.values(campaign.stars).reduce((a,b)=>a+b,0);
  const starCount=points.reduce((sum,_,j)=>sum+(campaign.stars[first+j]||0),0);
  const trail=document.getElementById('trail-map');
  trail.style.backgroundPosition=(i%3)*50+'% '+(i>=3?100:0)+'%';
  document.getElementById('world-name').textContent=worlds[i];
  document.getElementById('world-progress').textContent='Mundo '+(i+1)+' / 6   ·   Fases '+first+'–'+end;
  document.getElementById('star-total').textContent='\ue000 '+total+' / 180';
  document.getElementById('back-world').disabled=i===0;
  document.getElementById('next-world').disabled=i===worlds.length-1;
  document.getElementById('world-score').textContent='\ue000 '+starCount+' / 30';
  document.getElementById('guardian-name').textContent=guardians[i][0];
  document.getElementById('guardian-art').style.backgroundPosition=trail.style.backgroundPosition;
  const reached=Math.max(0,Math.min(stagesPerWorld,campaign.unlocked-first+1));
  trail.innerHTML=`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${points.join(' ')}" stroke="#24112d" stroke-width="10"/>
    <polyline points="${points.join(' ')}" stroke="#d6b384" stroke-width="5" stroke-dasharray="2 8"/>
    <polyline points="${points.slice(0,reached).join(' ')}" stroke="#ffd957" stroke-width="5"/>
  </svg>`;
  pathPoints.forEach(([x,y],j)=>{
    const n=first+j,stars=campaign.stars[n]||0;
    const locked=n>campaign.unlocked;
    const btn=document.createElement('button');
    btn.className='stage'+(n===campaign.unlocked?' current':'')+(j===9?' guardian':'');
    btn.style.left=x+'%';btn.style.top=y+'%';
    btn.disabled=locked;
    btn.setAttribute('aria-label','Fase '+n+(j===9?', '+guardians[i][0]:'')+(locked?', bloqueada':', '+stars+' estrelas'));
    btn.innerHTML=`<b>${n}</b><small>${locked?'\ue002':'\ue000'.repeat(stars)+'\ue001'.repeat(3-stars)}</small>`;
    btn.onclick=()=>{if(!travelling)walkRoute(j,()=>startStage(n));};
    trail.appendChild(btn);
  });
  decorateTrail(trail,i,first,reached);
  const info=document.getElementById('map-info');
  info.textContent=first>campaign.unlocked?'Conclua a fase '+(first-1)+' para entrar neste mundo.':
    gameState==='paused'?'Escolher outra fase encerra a tentativa atual.':
    campaign.caches[i]?secretNames[i]+(campaign.caches[i]===2?' · Concluída':' · Toque no portal. Prêmio de 25 moedas.'):
    reached>=4?'Procure o brilho escondido perto do caminho.':
    campaign.stars[lastStage]?'Campanha concluída! Melhore suas estrelas.':'Vença a terceira fase do mundo para revelar uma pista.';
}
function startStage(n,bonus=false){
  if(n<1||n>campaign.unlocked)return;
  if(bonus&&!campaign.caches[worldOf(n)])return;
  mapDialog.close();
  if(modes.open)modes.close();
  if(gameState==='paused'&&n===level&&secretRun===bonus){resumeGame();return;}
  const next=!bonus&&!secretRun&&gameState==='win'&&n===level+1;
  secretRun=bonus;
  document.getElementById('game-overlay').classList.remove('show');
  document.getElementById('pause-overlay').classList.remove('show');
  if(lives<=0)lives=3+getShopEffect('startLives');
  level=n;
  if(next){gameState='picking';showPowerPick(initLevel);}
  else initLevel();
}
document.getElementById('map-close').onclick=()=>mapDialog.close();
document.getElementById('back-world').onclick=()=>changeWorld(mapWorld-1);
document.getElementById('next-world').onclick=()=>changeWorld(mapWorld+1);
document.querySelectorAll('.open-map').forEach(btn=>btn.onclick=()=>openMap());
mapDialog.addEventListener('keydown',e=>e.stopPropagation());

// Um desvio por mundo. A posição na campanha não muda ao vencer um desvio.
const secretNames=['Bosque das Fadas','Geodo Perdido','Gruta das Marés','Caldeira Real','Lago de Vidro','Cripta Lunar'];
let secretRun=false,travelling=false,journey=0,markerIndex=0;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function stopJourney(){
  journey++;
  travelling=false;
  const marker=document.getElementById('traveller');
  if(marker){
    marker.getAnimations().forEach(a=>a.cancel());
    marker.classList.remove('walking');
  }
}
mapDialog.addEventListener('close',()=>{if(!mapDialog.open)stopJourney();});
function markerPosition([x,y]){
  return {left:x+'%',top:y+'%'};
}
function walkRoute(destination,done,portal=false){
  const marker=document.getElementById('traveller');
  if(travelling)return;
  if(!marker||(!portal&&destination===markerIndex)||reducedMotion.matches)return done();
  const token=++journey;
  travelling=true;
  const path=[];
  const step=Math.sign(destination-markerIndex);
  for(let j=markerIndex;j!==destination;j+=step)path.push(markerPosition(pathPoints[j]));
  path.push(markerPosition(pathPoints[destination]));
  if(portal)path.push(markerPosition([83,54]));
  marker.classList.add('walking');
  const animation=marker.animate(path,{duration:Math.min(1550,340*(path.length-1)),easing:'ease-in-out'});
  animation.onfinish=()=>{
    if(token!==journey||!mapDialog.open)return;
    travelling=false;
    markerIndex=destination;
    marker.classList.remove('walking');
    Object.assign(marker.style,path[path.length-1]);
    done();
  };
}
function changeWorld(i){
  if(i<0||i>=worlds.length)return;
  const sign=Math.sign(i-mapWorld);
  renderWorld(i);
  if(!reducedMotion.matches){
    document.getElementById('trail-map').animate([
      {opacity:.2,transform:'translateX('+sign*12+'%)',filter:'brightness(1.8)'},
      {opacity:1,transform:'translateX(0)',filter:'brightness(1)'}
    ],{duration:460,easing:'ease-out'});
  }
}
function decorateTrail(trail,i,first,reached){
  const guardian=document.createElement('div');
  guardian.className='map-guardian';
  guardian.style.backgroundPosition=trail.style.backgroundPosition;
  guardian.setAttribute('aria-hidden','true');
  trail.appendChild(guardian);
  if(!reached)return;
  const hero=skinFor(activeSkin);
  const marker=document.createElement('div');
  marker.id='traveller';
  marker.innerHTML=portrait(hero);
  if(hero.skill)marker.style.setProperty('--row',hero.slot*20+'%');
  const here=level-first;
  markerIndex=gameState!=='intro'&&here>=0&&here<reached?here:
    gameState==='win'&&here===-1?0:reached-1;
  Object.assign(marker.style,markerPosition(pathPoints[markerIndex]));
  trail.appendChild(marker);
  if(reached<4)return;
  const button=document.createElement('button');
  button.id='cache';
  const state=campaign.caches[i];
  button.className=state?'gate':'hidden-cache';
  button.setAttribute('aria-label',state?'Fase secreta · '+secretNames[i]:'Investigar o brilho');
  button.innerHTML=state?artIcon(10)+(state===2?'<b>✓</b>':''):'<span></span>';
  button.onclick=()=>{
    if(travelling)return;
    if(!campaign.caches[i]){
      campaign.caches[i]=1;
      changeCoins(10);saveGame();playNotes(523,784,1047);
      renderWorld(i);
      document.getElementById('map-info').textContent='Baú encontrado! +10 moedas. Toque no portal para jogar '+secretNames[i]+'.';
      return;
    }
    walkRoute(3,()=>startStage(first+3,true),true);
  };
  trail.appendChild(button);
  if(state){
    const branch=document.createElementNS('http://www.w3.org/2000/svg','polyline');
    branch.setAttribute('points','66,67 83,54');
    branch.setAttribute('stroke','#84fadb');
    branch.setAttribute('stroke-width','4');
    branch.setAttribute('stroke-dasharray','3 6');
    trail.querySelector('svg').appendChild(branch);
  }
}
