"""Execute com python tests/combat.py após instalar Playwright e Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


def test_combat():
    root = Path(__file__).resolve().parents[1]
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"))
        page = browser.new_page(viewport={"width": 390, "height": 820})
        page.route("https://**", lambda route: route.abort())
        page.add_init_script("window.requestAnimationFrame = () => 0")
        page.goto(f"http://127.0.0.1:{server.server_port}/")
        # Avança somente o relógio de combate para isolar cada impacto da IA.
        page.evaluate("""()=>{
          level=10;initLevel();obstacles.clear();traps=[];grid.fill(0);
          player={x:4,y:4};boss={x:7,y:4};monster={x:8,y:4};
          monster2Active=crabActive=batActive=true;
          monster2={x:4,y:3};crab={x:5,y:4};bat={x:4,y:5};
          for(let x=1;x<=8;x++)grid[idx(x,4)]=E|W;
          grid[idx(4,4)]|=S;grid[idx(4,5)]=N;
          obstacles.set(idx(3,4),{x:3,y:4,loot:'speed'});
          obstacles.set(idx(2,4),{x:2,y:4,stone:true});
          window.advance=n=>{while(n--){frame++;tickCombat();}};
          document.getElementById('attack-btn').click();
        }""")
        check = page.evaluate
        assert check("bombs.length===1 && !canWalk(4,4,W)")
        assert check("advance(89); blocked(3,4) && crabActive")
        assert check("advance(5); !crabActive && !batActive && !blocked(3,4)")
        assert check("advance(8); bossHP===bossMaxHP-3 && monster.x===8")
        assert check("monster2Active && blocked(2,4) && canWalk(4,4,W)")
        assert check("inLevelItems.some(i=>i.x===3&&i.y===4&&i.powId==='speed')")
        assert check("plantBomb();advance(102);!blocked(2,4)")
        assert check("initLevel();!bombs.length&&!waves.length&&!flames.length")
        # Duas bombas em série, com mudança de direção na segunda.
        page.evaluate("""()=>{
          level=1;initLevel();obstacles.clear();grid.fill(0);
          player={x:0,y:1};monster={x:6,y:3};
          for(let x=0;x<=6;x++)grid[idx(x,1)]=(x?W:0)|(x<6?E:0);
          grid[idx(6,1)]|=S;grid[idx(6,2)]=N|S;grid[idx(6,3)]=N;
          traps=[{x:3,y:1,hit:false},{x:6,y:1,hit:false},{x:6,y:0,hit:false}];
          plantBomb();
        }""")
        assert check("advance(101);!traps[0].hit")
        assert check("advance(1);traps[0].hit&&!traps[1].hit")
        assert check("advance(12);traps[1].hit&&monster.x===6")
        assert check("advance(20);monster.x<0&&!traps[2].hit&&!waves.length&&!attackButton.disabled")
        assert check("score>=100 && lives===3")
        # Obstáculo interrompe a onda antes da armadilha.
        assert check("""(()=>{
          traps[0].hit=false;obstacles.set(idx(2,1),{stone:true});
          plantBomb();advance(150);return !traps[0].hit&&!blocked(2,1);
        })()""")
        # Aviso, congelamento, esquiva e cancelamento por derrota.
        page.evaluate("""()=>{
          monster={x:2,y:1};nextAttack=frame;tickAttacks();
        }""")
        assert check("warning.dash && warning.cells.some(p=>sameCell(p,player))")
        assert check("freezeActive=true;frame++;tickAttacks();warning.due-frame===54")
        assert check("freezeActive=false;player.y=2;frame+=54;tickAttacks();!warning&&lives===3")
        assert check("monster.x=2;player.y=1;nextAttack=frame;tickAttacks();!!warning")
        assert check("blastCell(2,1,{hitBoss:false});!warning&&falls.length>0")
        for n in range(10, 61, 10):
            page.evaluate(f"level={n};initLevel();nextAttack=frame;tickAttacks()")
            assert check("warning?.owner===boss && warning.cells.length>0")
            assert check("frame=warning.due;tickAttacks();impacts.length>0")
            assert check("bossHP=3;damageBoss(true);!bossActive&&falls.some(f=>f.big)")
        # Cada mundo tem dez fases e termina com seu chefe.
        page.evaluate("""()=>{
          const icons=[16,15,14,13,17,12];
          for(level=1;level<=60;level++){
            initLevel();
            const roster=enemies(),target=nearestEnemy();
            const expected=[monster,bat,crab,monster2,monster2,monster][sceneIdx];
            if(roster.length!==1 || target!==(level%10===0?boss:expected))
              throw Error('Elenco da fase '+level);
            if(residents[scene.style].icon!==icons[Math.floor((level-1)/10)] || blocked(target.x,target.y))
              throw Error('Cenário da fase '+level);
            if(bossActive)bossHP=3;
            blastCell(target.x,target.y,{hitBoss:false});
            repelEnemy();
            if(enemies().length || nearestEnemy())throw Error('Inimigo reapareceu na fase '+level);
          }
        }""")
        # Migração, bloqueio e vitória em cada fronteira entre mundos.
        assert check("restoreCampaign({level:10})===10 && !Object.keys(campaign.stars).length")
        for n in range(10, 61, 10):
            page.evaluate(f"level={n};initLevel();keysCollected=totalKeys;player={{...exit}};checkExit()")
            assert check("gameState==='playing' && bossActive")
            assert check("bossHP=3;damageBoss(true);checkExit();gameState==='win'")
            assert check("campaign.unlocked===Math.min(level+1,60) && campaign.stars[level]===3")
        assert check("document.getElementById('ov-btn').click();mapDialog.open && level===60")
        assert check("mapDialog.close();completeStage(10,1);saveGame();loadGame() && level===60 && campaign.stars[10]===3")
        assert check("restoreCampaign({level:1});gameState='intro';openMap();document.querySelectorAll('.stage:disabled').length===9")
        assert check("renderWorld(1);document.querySelectorAll('.stage:disabled').length===10")
        assert check("renderWorld(0);document.querySelector('.stage').click();level===1 && gameState==='playing' && !mapDialog.open")
        page.evaluate("""()=>{
          for(const hero of heroes){
            activeSkin=hero.id;
            level=hero.slot*10+1;
            initLevel();
            torchActive=true;
            for(const dir of [N,S,W,E]){
              player={x:4,y:5};
              beginStride(dir);
              player.x+=DX[dir];player.y+=DY[dir];
              frame+=6;draw();
              if(!stride||!lamps.length)throw Error('Passo ou luz ausente');
              frame+=7;draw();
              if(stride||facing!==dir)throw Error('Direção perdida');
            }
          }
        }""")
        page.evaluate("""()=>{
          unlockedSkins=heroes.map(h=>h.id);
          permanentCoins=205*heroes.length;
          renderShop();
          for(const hero of heroes){
            for(let i=0;i<3;i++){
              document.querySelector('[data-id="skill_'+hero.id+'"]').click();
            }
          }
          if(permanentCoins||!loadGame()||heroes.some(h=>skillRank(h)!==3))throw Error('Loja');
          level=1;
          for(const h of heroes){
            activeSkin=h.id;initLevel();
            obstacles.clear();traps=[];portals=[];secrets=[];grid.fill(0);
            if(h.id==='brasa'){grid[0]=E;grid[1]=W;traps=[{x:1,y:0,hit:false}];}
            castHero();
            if(wallSkill)tryMove(E);
            if(readyAt-frame!==60*(h.slot<2?6:9))throw Error(h.name);
            if(h.slot<2&&(player.x!==1||canMove(0,0,E)!==(h.slot===1)))throw Error('Parede');
            if(h.id==='nori'){invulnerableUntil=0;hitPlayer();if(bubble!==3)throw Error('Bolha');}
            if(h.id==='brasa'){frame+=6;tickFireballs();if(!traps[0].hit||!waves.length)throw Error('Chama');}
            if(h.id==='neve'&&freezeTimer!==420)throw Error('Gelo');
            if(h.id==='nox'&&(player.x!==6||hiddenUntil-frame!==300))throw Error('Salto');
          }
        }""")
        page.evaluate("""()=>{
          training={};activeSkin='fairy';level=1;initLevel();
          addXP(350);renderTraining();
          const choose=s=>document.querySelector(s).click();
          choose('[data-branch="2"]');choose('[data-branch="2"]');
          choose('[data-branch="0"]');choose('[data-gear="2"]');
          if(available(profile())||stepFrames()!==11)throw Error('Talentos');
          activeSkin='tico';
          if(profile().xp||talentRank(2)||equipped(2))throw Error('Dados compartilhados');
          if(!loadGame()||!equipped(2)||talentRank(2)!==2||skillRank(currentHero())!==3)
            throw Error('Progresso ou loja perdido');
          obstacles.clear();traps=[];grid.fill(0);
          for(let x=0;x<8;x++)grid[x]=E|(x?W:0);
          for(let x=0;x<4;x++){player={x,y:0};plantBomb();plantBomb();frame+=10;}
          if(bombs.length!==3)throw Error('Capacidade');
          advance(58);
          if(bombs.length||!waves.some(w=>w.left===4))throw Error('Reação em cadeia');
          choose('#refund');choose('[data-branch="1"]');choose('[data-gear="0"]');
          traps=[{...player,hit:false}];portals=[];stamina=100;afterMove();
          if(stamina!==73||available(profile())!==2||stepFrames()!==11||talentRank(2))
            throw Error('Resistência ou redistribuição');
        }""")
        page.evaluate("""async ()=>{
          await extras.decode();
          saveGame();
          const old=JSON.parse(localStorage.getItem(SAVE_KEY));
          delete old.purchasedHeroes;
          old.activeSkin='tico';old.unlockedSkins=SKINS.map(s=>s.id);
          old.permanentCoins=10;
          localStorage.setItem(SAVE_KEY,JSON.stringify(old));
          loadGame();renderSkins();
          if(activeSkin!=='fairy'||unlockedSkins.length!==1||permanentCoins!==10||
            document.querySelectorAll('.for-sale').length!==13||skillRank(heroes[1])!==3)
            throw Error('Migração');
          if(buyHero(heroes[2]))throw Error('Sem saldo');
          document.querySelector('.for-sale[data-id=tico]').click();
          document.querySelector('#cancel-buy').click();
          if(permanentCoins!==10)throw Error('Cancelamento');
          document.querySelector('.for-sale[data-id=tico]').click();
          document.querySelector('#confirm-buy').click();
          if(!loadGame()||permanentCoins||!unlockedSkins.includes('tico'))throw Error('Compra');
          changeCoins(900);
          if(buyHero(heroes[1]))throw Error('Compra duplicada');
          for(const s of SKINS.slice(2))if(!buyHero(s))throw Error(s.name);
          if(permanentCoins!==0||document.getElementById('coins-val').textContent!=='0')throw Error('Saldo');
          renderSkins();
          const cards=document.querySelectorAll('.skin-card:not(:disabled) .extra');
          if(cards.length!==8)throw Error('Desbloqueio');
          for(const card of cards){
            card.click();initLevel();
            if(!document.querySelector('#hud-portrait .extra'))throw Error('Retrato');
            for(const d of [N,S,W,E]){
              player={x:4,y:5};beginStride(d);
              player.x+=DX[d];player.y+=DY[d];frame+=5;
              if(!Number.isFinite(heroPose().x))throw Error('Passo inválido '+activeSkin);
              draw();
            }
            recordingMoves=[{px:1,py:1,mx:-1,my:-1,skin:activeSkin}];
            saveReplay();drawReplayFrame(0);
          }
        }""")
        page.evaluate("""()=>{
          restoreCampaign({level:60});gameState='intro';openMap();
          const initial=permanentCoins;
          for(let i=0;i<6;i++){
            renderWorld(i);
            document.getElementById('cache').click();
            for(let attempt=0;attempt<2;attempt++){
              startStage(10*i+4,true);
              if(!secretRun||keys.length!==5||sceneIdx!==i)throw Error('Fase secreta');
              keysCollected=5;player={...exit};checkExit();
              if(gameState!=='win'||campaign.caches[i]!==2)throw Error('Vitória secreta');
              openMap();
            }
          }
          loadGame();
          if(permanentCoins!==initial+210||Object.keys(campaign.stars).length||
             Object.values(campaign.caches).filter(v=>v===2).length!==6)
            throw Error('Recompensas ou progresso');
          startStage(1);
          if(secretRun||totalKeys!==2)throw Error('Retorno à campanha');
        }""")
        page.evaluate("""()=>{
          for(let i=0;i<6;i++){
            campaign.unlocked=10*i+1;
            renderHome();
            if(!homeScreen.classList.contains('home')||homeScreen.querySelector('.home-sky').style.getPropertyValue('--column')!==(i%3)*50+'%')
              throw Error('Mundo inicial incorreto');
          }
          for(const skin of SKINS){
            activeSkin=skin.id;syncHero();
            if(!document.querySelector('#home-face .portrait'))throw Error('Retrato ausente');
          }
        }""")
        page.evaluate("""async ()=>{
          await forms.decode();
          for(level=10;level<=60;level+=10){
            initLevel();
            for(const stage of [1,2]){
              bossHP=bossMaxHP*(3-stage)/3+1;
              damageBoss();
              const attack=prepareAttack();
              if(form!==stage||attack.name!==specials[sceneIdx][stage-1]||
                 !attack.cells.some(p=>sameCell(p,player)))throw Error('Forma '+level);
              draw();
            }
          }
          level=1;activeSkin='fairy';initLevel();grid.fill(0);obstacles.clear();traps=[];
          grid[0]=E;grid[1]=S|W;grid[1+COLS]=N|S;grid[1+COLS*2]=N;
          monster={x:1,y:0};remote=true;element=0;plantBomb();advance(150);
          if(!bombs.length||blastPreview().has(1+COLS))throw Error('Controle remoto');
          moveEnemy(monster);
          if(monster.y!==1)throw Error('Esquiva');
          trigger.click();advance(20);
          if(bombs.length||monster.x<0)throw Error('Fogo virou a esquina');
          element=2;plantBomb();
          if(!blastPreview().has(1+COLS*2))throw Error('Prévia elétrica');
          trigger.click();advance(20);
          if(monster.x>=0)throw Error('Raio não atingiu');
          element=1;monster={x:1,y:0};plantBomb();trigger.click();advance(6);
          if(!freezeActive||freezeTimer!==180||monster.x<0)throw Error('Gelo');
        }""")
        page.evaluate("""()=>{
          activeSkin='fairy';lives=2;score=345;level=33;
          const campaignBefore=JSON.stringify(campaign);
          startChallenge('clock');
          if(totalKeys!==3)throw Error('Chaves');
          frame+=5400;tickGame();
          if(gameState!=='result'||recordFor('clock'))throw Error('Tempo esgotado');
          startChallenge('clock');
          frame+=450;player={...exit};keysCollected=3;checkExit();
          if(recordFor('clock')!==450)throw Error('Recorde');
          startChallenge('survival');
          for(let i=0;i<4;i++){
            for(const e of enemies())blastCell(e.x,e.y,{element:0});
            tickChallenge();
          }
          if(enemies().length!==3)throw Error('Ondas');
          lives=1;invulnerableUntil=0;hitPlayer();
          if(recordFor('survival')!==4)throw Error('Sobrevivência');
          startChallenge('arena');
          monster={x:2,y:0};frame+=120;tickChallenge();
          if(!run.mine)throw Error('Bomba rival');
          frame+=72;tickChallenge();
          if(lives!==2)throw Error('Dano');
          for(let i=0;i<3;i++){
            frame+=80;blastCell(monster.x,monster.y,{element:0});tickChallenge();
          }
          if(!recordFor('arena'))throw Error('Vitória');
          document.getElementById('exit-mode').click();
          if(run||score!==345||level!==33||lives!==2||JSON.stringify(campaign)!==campaignBefore)
            throw Error('Campanha alterada');
        }""")
        page.evaluate("""()=>{
          gameState='intro';renderHome();
          document.getElementById('ov-btn').click();
          if(!modes.open||mapDialog.open||gameState!=='intro')throw Error('Menu inicial');
          modes.querySelector('[data-mode-id=adventure]').click();
          if(!mapDialog.open||gameState!=='intro')throw Error('Escolha de fase');
          mapDialog.close();
          if(!modes.open)throw Error('Voltar aos modos');
          modes.close();
        }""")
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    test_combat()
