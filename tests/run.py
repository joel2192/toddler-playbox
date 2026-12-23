import subprocess, time, sys, os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
srv=subprocess.Popen([sys.executable,'-m','http.server','8765','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
def drag(pg, piece, target):
    a=piece.bounding_box(); h=target.bounding_box()
    pg.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2); pg.mouse.down()
    pg.mouse.move(h['x']+h['width']/2,h['y']+h['height']/2,steps=6); pg.mouse.up()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(viewport={'width':820,'height':1100})
    pg.route(lambda u: not u.startswith('http://localhost'), lambda r: r.abort())
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    # count audio calls
    pg.add_init_script("""window.__log=[];const _o=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){window.__log.push('buf:'+(this.buffer?this.buffer.duration.toFixed(2):'?'));return _o.apply(this,a)};
    const _s=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{window.__log.push('say:'+u.text);try{_s(u)}catch(e){}}""")
    pg.goto('http://localhost:8765/index.html')
    pg.screenshot(path='/tmp/a0.png')
    pg.click('#gob'); pg.wait_for_timeout(800)
    pg.screenshot(path='/tmp/a1.png')
    # puzzle
    pg.click('[data-go=puzzle]'); pg.wait_for_timeout(300)
    for mode in ['num','abc','shape']:
        if mode!='num': pg.click(f'[data-mode={mode}]'); pg.wait_for_timeout(200)
        while pg.locator('.tray .piece').count():
            pc=pg.locator('.tray .piece').first; pid=pc.get_attribute('data-id')
            drag(pg,pc,pg.locator(f'.pz-hole[data-id="{pid}"]')); pg.wait_for_timeout(250)
        pg.wait_for_timeout(400)
        print(mode,'win shown',pg.locator('#win.on').count(), 'next visible', pg.locator('#next').is_visible())
        if mode=='num': pg.screenshot(path='/tmp/a2.png')
        pg.wait_for_timeout(2500)
        pg.click('#replay'); pg.wait_for_timeout(300)
    # wrong drop
    pc=pg.locator('.tray .piece').first; pid=pc.get_attribute('data-id')
    wrong=pg.locator(f'.pz-hole:not([data-id="{pid}"])').first
    drag(pg,pc,wrong); pg.wait_for_timeout(400)
    print('after wrong, tray count', pg.locator('.tray .piece').count())
    pg.screenshot(path='/tmp/a3.png')
    # dropbox
    pg.click('#home'); pg.wait_for_timeout(200); pg.click('[data-go=dropbox]'); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/a4.png')
    while pg.locator('.tray .piece:not([data-busy])').count():
        pc=pg.locator('.tray .piece:not([data-busy])').first; pid=pc.get_attribute('data-id')
        drag(pg,pc,pg.locator(f'.db-hole[data-id="{pid}"]')); pg.wait_for_timeout(900)
    pg.wait_for_timeout(1500)
    print('dropbox win', pg.locator('#win.on').count(), 'next hidden', not pg.locator('#next').is_visible())
    pg.click('#replay'); pg.wait_for_timeout(300)
    # numbers
    pg.click('#home'); pg.wait_for_timeout(200); pg.click('[data-go=numbers]'); pg.wait_for_timeout(300)
    for n in (0, 2, 5): pg.locator('.nb').nth(n).click(); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/a5.png')
    print('log', pg.evaluate('window.__log'))
    print('errors', errs)
    b.close()

    # ---- image art: swap one item to a picture and check it renders and plays ----
    import json
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':820,'height':1100}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route(lambda u: not u.startswith('http://localhost'), lambda r: r.abort())
    items=json.load(open(os.path.join(ROOT,'content/items.json')))
    for it in items:
        if it['id']=='circle': it['art']={'type':'image','src':'tests/fixtures/apple.png'}
    pg.route('**/content/items.json', lambda r: r.fulfill(body=json.dumps(items), content_type='application/json'))
    pg.goto('http://localhost:8765/index.html'); pg.click('#gob'); pg.wait_for_timeout(500)
    pg.click('[data-go=dropbox]'); pg.wait_for_timeout(500)
    print('image piece', pg.locator('.piece[data-id=circle] img').count(), 'image hole', pg.locator('.db-hole[data-id=circle] .art-cut').count())
    pg.screenshot(path='/tmp/img-dropbox.png')
    pc=pg.locator('.piece[data-id=circle]'); drag(pg,pc,pg.locator('.db-hole[data-id=circle]')); pg.wait_for_timeout(900)
    print('image piece dropped', pg.locator('.piece[data-id=circle]').count()==0)
    pg.click('#home'); pg.click('[data-go=puzzle]'); pg.click('[data-mode=shape]'); pg.wait_for_timeout(400)
    print('image recess', pg.locator('.pz-hole[data-id=circle] .art-cut').count())
    pg.screenshot(path='/tmp/img-puzzle.png')
    print('errors', errs)
    b.close()
finally:
  srv.terminate()
