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
          level=5;initLevel();obstacles.clear();grid.fill(0);
          player={x:4,y:4};boss={x:7,y:4};monster={x:8,y:4};
          monster2={x:4,y:3};crab={x:5,y:4};bat={x:4,y:5};
          for(let x=1;x<=8;x++)grid[idx(x,4)]=E|W;
          grid[idx(4,4)]|=S;grid[idx(4,5)]=N;
          obstacles.set(idx(3,4),{x:3,y:4,loot:'speed'});
          obstacles.set(idx(2,4),{x:2,y:4,stone:true});
          window.advance=n=>{while(n--){frame++;tickCombat();}};
          document.getElementById('attack-btn').click();
        }""")
        check = page.evaluate
        assert check("bomb!==null && !canWalk(4,4,W)")
        assert check("advance(89); blocked(3,4) && crabActive")
        assert check("advance(5); !crabActive && !batActive && !blocked(3,4)")
        assert check("advance(8); bossHP===bossMaxHP-3 && monster.x===8")
        assert check("monster2Active && blocked(2,4) && canWalk(4,4,W)")
        assert check("inLevelItems.some(i=>i.x===3&&i.y===4&&i.powId==='speed')")
        assert check("plantBomb();advance(102);!blocked(2,4)")
        assert check("initLevel();!bomb&&!waves.length&&!flames.length")
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    test_combat()
