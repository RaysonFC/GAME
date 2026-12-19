const worlds=['Floresta Encantada','Minas de Cristal','Reino Submerso','Vulcão Infernal','Reino Congelado','Castelo das Sombras'];
const stagesPerWorld=10;
const lastStage=worlds.length*stagesPerWorld;
const worldOf=n=>Math.floor((n-1)/stagesPerWorld);
const isGuardian=n=>n%stagesPerWorld===0;
const campaign={unlocked:1,stars:{}};
function restoreCampaign(saved){
  campaign.stars={};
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
function openMap(){
  const n=gameState==='win'?Math.min(level+1,lastStage):gameState==='intro'?campaign.unlocked:level;
  renderWorld(worldOf(n));
  mapDialog.showModal();
}
function renderWorld(i){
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
    btn.onclick=()=>startStage(n);
    trail.appendChild(btn);
  });
  const info=document.getElementById('map-info');
  info.textContent=first>campaign.unlocked?'Conclua a fase '+(first-1)+' para entrar neste mundo.':
    gameState==='paused'?'Escolher outra fase encerra a tentativa atual.':
    campaign.stars[lastStage]?'Campanha concluída! Melhore suas estrelas.':'Escolha uma fase. Vença o chefe para avançar.';
}
function startStage(n){
  if(n<1||n>campaign.unlocked)return;
  mapDialog.close();
  if(gameState==='paused'&&n===level){resumeGame();return;}
  const next=gameState==='win'&&n===level+1;
  document.getElementById('game-overlay').classList.remove('show');
  document.getElementById('pause-overlay').classList.remove('show');
  if(lives<=0)lives=3+getShopEffect('startLives');
  level=n;
  if(next){gameState='picking';showPowerPick(initLevel);}
  else initLevel();
}
document.getElementById('map-close').onclick=()=>mapDialog.close();
document.getElementById('back-world').onclick=()=>renderWorld(mapWorld-1);
document.getElementById('next-world').onclick=()=>renderWorld(mapWorld+1);
document.querySelectorAll('.open-map').forEach(btn=>btn.onclick=openMap);
mapDialog.addEventListener('keydown',e=>e.stopPropagation());
