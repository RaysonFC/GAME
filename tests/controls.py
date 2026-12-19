"""Teste de multitoque com dois dedos independentes no Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright


def test_controls():
    handler = partial(SimpleHTTPRequestHandler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True)
        page.route('https://**', lambda route: route.abort())
        page.add_init_script('window.requestAnimationFrame=()=>0')
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        ev = page.evaluate
        cdp = page.context.new_cdp_session(page)

        def point(selector, finger, dx=0):
            rect = page.locator(selector).bounding_box()
            return dict(id=finger,x=rect['x']+rect['width']/2+dx,y=rect['y']+rect['height']/2)

        def touch(kind,*points):
            cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=list(points)))

        ev("""()=>{
          document.getElementById('loading-screen').remove();
          document.getElementById('game-overlay').classList.remove('show');
          startChallenge('arena');
          training.fairy={xp:200,ranks:[0,0,2],gear:-1};
        }""")
        for mode in ['dpad','joystick']:
            ev("mode=>{applyControl(mode);stopControls();player={x:0,y:0};bombs=[];syncBombButton()}",mode)
            move = point('#dpad-right',1) if mode=='dpad' else point('#joystick-wrap',1,30)
            attack = point('#attack-btn',2)
            touch('Start',move)
            assert ev('player.x===1 && heldDirection===E')
            touch('Start',move,attack)
            print(mode,ev('[player.x,bombs.length,heldDirection]'))
            assert ev('bombs.length===1 && bombs[0].x===1 && heldDirection===E')
            ev('for(let i=0;i<stepFrames();i++)tickGame()')
            assert ev('player.x===2')
            touch('End',attack)
            assert ev('bombs.length===1 && heldDirection===E')
            touch('Start',move,attack)
            assert ev('bombs.length===2 && bombs[1].x===2')
            touch('End',attack)
            if mode=='dpad':
                touch('Move',point('#dpad-down',1))
                assert ev('heldDirection===S && player.y===1')
            touch('End')
            assert ev('heldDirection===null')
        ev('player={x:0,y:0};bombs=[];syncBombButton()')
        page.keyboard.down('ArrowRight')
        page.keyboard.press('b')
        assert ev('player.x===1 && bombs.length===1 && heldDirection===E')
        page.keyboard.up('ArrowRight')
        page.keyboard.press('c')
        assert ev('element===1')
        page.tap('#element')
        assert ev('element===2')
        browser.close()
        server.shutdown()


if __name__=='__main__':
    test_controls()
