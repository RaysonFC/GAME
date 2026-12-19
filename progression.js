// Cada nível dá um ponto. As compras da loja continuam independentes.
let training={};
const branches=[
  ['Passos','−1 quadro por passo','Botas do vento','−1 quadro por passo'],
  ['Defesa','−8 de energia perdida em armadilhas','Armadura','+1 s de proteção após dano'],
  ['Bombas','+1 bomba simultânea','Carga extra','+1 casa de explosão']
];
const xpStep=100;
function profile(){
  return training[activeSkin]??={xp:0,ranks:[0,0,0],gear:-1};
}
function pointsEarned(p){return Math.min(6,Math.floor(p.xp/xpStep));}
function available(p){return pointsEarned(p)-p.ranks.reduce((a,b)=>a+b,0);}
function talentRank(i){return currentHero()?profile().ranks[i]:0;}
function equipped(i){return !!currentHero()&&profile().gear===i;}
function trainHero(amount){
  const h=currentHero();
  if(!h)return;
  const p=profile(),before=pointsEarned(p);
  p.xp+=amount;
  if(pointsEarned(p)>before){
    showToast(h.name+' · Nível '+(pointsEarned(p)+1)+' · Evolua em Personagens');
  }
  scheduleSave();
}
const trainingDialog=document.getElementById('training');
const trainingButton=document.getElementById('train-hero');
function updateTrainingButton(){
  const h=currentHero();
  trainingButton.hidden=!h;
  if(h)trainingButton.textContent='Evoluir '+h.name+' · '+available(profile())+' pts';
}
function renderTraining(){
  const p=profile(),h=currentHero(),earned=pointsEarned(p),free=available(p);
  const meter=earned===6?100:p.xp%xpStep;
  trainingDialog.style.setProperty('--accent',h.color);
  document.getElementById('training-body').innerHTML=`
    <header>${portrait(h)}<div><h2>${h.name} · Nível ${earned+1}</h2>
      <p>${earned===6?'Nível máximo':meter+' / 100 XP'} · ${p.xp} XP no total</p>
      <div class="train-meter"><div style="width:${meter}%"></div></div></div></header>
    <h3>Talentos · ${free} ${free===1?'ponto livre':'pontos livres'}</h3>
    <p>Ganhe 1 ponto a cada 100 XP. Cada melhoria custa 1 ponto.</p>
    <div class="branches">${branches.map(([title,desc],i)=>`
      <button data-branch="${i}" ${!free||p.ranks[i]>=2?'disabled':''}>
        <b>${title}</b><small>${desc}</small>
        <span>${[1,2].map(n=>`<i class="${p.ranks[i]>=n?'lit':''}"></i>`).join('')}</span>
        ${p.ranks[i]===2?'Máximo':'Evoluir'}
      </button>`).join('')}</div>
    <button id="refund" ${free===earned?'disabled':''}>Redistribuir pontos grátis</button>
    <h3>Equipamento</h3><p>Escolha um item. Toque novamente para retirar.</p>
    ${branches.map(([,,name,desc],i)=>`
      <button data-gear="${i}" aria-pressed="${p.gear===i}" ${earned<=i?'disabled':''}>
        <span>${name}<small>${desc}</small></span>
        <b>${earned<=i?'Nível '+(i+2):p.gear===i?'Equipado':'Equipar'}</b>
      </button>`).join('')}`;
}
trainingButton.onclick=()=>{renderTraining();trainingDialog.showModal();};
trainingDialog.onclose=()=>{renderSkins();updateTrainingButton();};
trainingDialog.addEventListener('keydown',e=>e.stopPropagation());
trainingDialog.onclick=e=>{
  const btn=e.target.closest('button');
  if(!btn||btn.disabled)return;
  if(btn.id==='training-close')return trainingDialog.close();
  const p=profile(),branch=Number(btn.dataset.branch),gear=Number(btn.dataset.gear);
  if(btn.id==='refund')p.ranks=[0,0,0];
  else if(available(p)>0&&p.ranks[branch]<2)p.ranks[branch]++;
  else if(gear<pointsEarned(p))p.gear=p.gear===gear?-1:gear;
  else return;
  saveGame();renderTraining();syncBombButton();
};
