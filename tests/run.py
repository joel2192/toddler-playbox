import subprocess, time, sys, os, shutil
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
srv=subprocess.Popen([sys.executable,'-m','http.server','8765','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
def cs(game, mode):
    # the home stop that leads to this board / habitat ('choose:<game>@<group>' when the game is split into groups)
    for gr in games[game].get('homeGroups', []):
        if mode in gr['sets']: return f'[data-go="choose:{game}@{gr["id"]}"]'
    return f'[data-go="choose:{game}"]'

def hold(pg, sel, ms=1200):
    bb = pg.locator(sel).bounding_box()
    pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down()
    pg.wait_for_timeout(ms); pg.mouse.up(); pg.wait_for_timeout(200)

def drag(pg, piece, target):
    a=piece.bounding_box(); h=target.bounding_box()
    pg.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2); pg.mouse.down()
    pg.mouse.move(h['x']+h['width']/2,h['y']+h['height']/2,steps=6); pg.mouse.up()
# ---- content check: catches content edits that land in the wrong place ----
import json
NOLAST="if(!sessionStorage.getItem('keepLast'))localStorage.removeItem('kid.last')"  # each test starts from home unless it tests reopening
# the calm ending (tidy) would stop a test that finishes several games, so it is off except in its own tests
def no_tidy(target):
    g=J('games.json'); g['tidy']['after']=0
    target.route('**/content/games.json', lambda r: r.fulfill(body=json.dumps(g), content_type='application/json'))
J = lambda f: json.load(open(os.path.join(ROOT, 'content', f), encoding='utf-8'))
items = {i['id'] for i in J('items.json')}; games = J('games.json'); sounds = J('sounds.json')
problems = []
for k, st in games['puzzle']['sets'].items():
    if not st.get('rotate') and len(st['items']) > 6: problems.append(f'puzzle board {k} has {len(st["items"])} pieces (max 6, or set "rotate")')
    if st.get('rotate') and len(st['items']) < games['puzzle']['perBoard']: problems.append(f'puzzle board {k} rotates but has fewer than perBoard pieces')
    problems += [f'puzzle {k}: unknown item {i}' for i in st['items'] if i not in items]
if games['puzzle']['perBoard'] > 6: problems.append('puzzle perBoard is more than 6')
problems += [f'{g}: unknown item {i}' for g in ('dropbox', 'numbers') for i in games[g]['items'] if i not in items]
problems += [f'stack: unknown item {i}' for i in games['stack'].get('say', []) if i not in items]
problems += [f'stack: missing picture {c[k]}' for c in games['stack']['cups'] for k in ('up', 'down') if k in c and not os.path.exists(os.path.join(ROOT, c[k]))]
problems += [f'order: no settings for {g}' for g in games['order'] if g not in games]
man = json.load(open(os.path.join(ROOT, 'manifest.webmanifest'), encoding='utf-8'))
problems += [f'manifest: missing icon {i["src"]}' for i in man['icons'] if not os.path.exists(os.path.join(ROOT, i['src']))]
problems += [f'manifest: no {k}' for k in ('name', 'start_url', 'display', 'icons') if k not in man]
problems += ['index.html: no manifest / apple-touch-icon link' for t in ['rel="manifest"', 'rel="apple-touch-icon"'] if t not in open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()]
problems += [f'{k}: missing picture {games[k]["src"]}' for k in ('homeMap', 'worldMap') if not os.path.isfile(os.path.join(ROOT, games[k]['src']))]
problems += [f'puzzle {k}: missing background {st["background"]}' for k, st in games['puzzle']['sets'].items() if 'background' in st and not os.path.exists(os.path.join(ROOT, st['background']))]
# Exploration maps share the exact animal pool with puzzle themes.
acfg=games['animals']
for k in acfg['setOrder']:
    st=acfg['sets'][k]; pages=st['pages']; ids=[p[0] for page in pages for p in page]
    expected=games['puzzle']['sets'][k]['items']
    if set(ids)!=set(expected): problems.append(f'animals {k}: missing, duplicate or foreign animals')
    if any(len(page)!=8 or len({p[0] for p in page})!=8 for page in pages): problems.append(f'animals {k}: bad page size')
    if not os.path.isfile(os.path.join(ROOT,st['background'])): problems.append(f'animals {k}: missing map')
    for page in pages:
        rects=[]
        for i,x,y,w in page:
            h=w*941/1672; rect=(x-w/2,y-h/2,x+w/2,y+h/2)
            if not all(0<=v<=100 for v in rect): problems.append(f'animals {k}: {i} outside map')
            for other,r in rects:
                if rect[0]<r[2] and r[0]<rect[2] and rect[1]<r[3] and r[1]<rect[3]: problems.append(f'animals {k}: {i} overlaps {other}')
            rects.append((i,rect))

lcfg=games['listen']
problems += [f'listen {k}: unknown item {i}' for k,v in lcfg['sets'].items() for i in v if i not in items]
problems += [f'listen {k}: needs {max(lcfg["rounds"],lcfg["count"])} different items' for k,v in lcfg['sets'].items() if len(set(v)) < max(lcfg['rounds'],lcfg['count']) or len(set(v))!=len(v)]
problems += [f'listen: no puzzle board {k} for the background' for k in lcfg['sets'] if k not in games['puzzle']['sets']]
if '{name}' not in lcfg['ask']: problems.append('listen: "ask" has no {name}')

wcfg=games['wash']
problems += [f'wash: unknown item {i}' for i in wcfg['items'] if i not in items]
problems += [f'wash: missing picture {wcfg[k]}' for k in ('background','mud','sponge') if not os.path.isfile(os.path.join(ROOT,wcfg[k]))]

fcfg=games['feed']
problems += [f'feed: unknown item {i}' for q in fcfg['pairs'] for i in q if i not in items]
if len({q[1] for q in fcfg['pairs']}) < fcfg['count']: problems.append('feed: not enough different foods')
if len({q[0] for q in fcfg['pairs']}) != len(fcfg['pairs']): problems.append('feed: an animal is listed twice')
if not os.path.isfile(os.path.join(ROOT,fcfg['background'])): problems.append('feed: missing background')

kcfg=games['peekaboo']
problems += [f'peekaboo {k}: no puzzle board or exploration map of that name' for k in kcfg['sets'] if k not in games['puzzle']['sets'] or k not in games['animals']['sets']]
problems += [f'peekaboo {k}: missing cover' for k,v in kcfg['sets'].items() if not os.path.isfile(os.path.join(ROOT,v['cover']))]

zcfg=games['size']
problems += [f'size: unknown item {i}' for i in zcfg['animals']+[t['item'] for t in zcfg['themes'].values()] if i not in items]
problems += [f'size {k}: missing picture {t[f]}' for k,t in zcfg['themes'].items() for f in ('background','after') if f in t and not os.path.isfile(os.path.join(ROOT,t[f]))]
if len(zcfg['names'])!=len(zcfg['sizes']) or any(b>a*.75 for a,b in zip(zcfg['sizes'],zcfg['sizes'][1:])): problems.append('size: sizes need a name each and must be clearly different')

tcfg=games['tidy']
problems += [f'tidy: unknown toy {i}' for i in tcfg['always']+[i for v in tcfg['toys'].values() for i in v] if i not in items]
problems += [f'tidy: unknown game {g}' for g in list(tcfg['toys'])+tcfg['endless'] if g not in games['order']]
problems += [f'tidy: missing picture {tcfg[k]}' for k in ('open','closed','dusk','night') if not os.path.isfile(os.path.join(ROOT,tcfg[k]))]
if len(set(tcfg['always'])) < tcfg['count']: problems.append('tidy: "always" needs at least "count" toys')

jl = json.load(open(os.path.join(ROOT, games['jigsaw']['data']), encoding='utf-8'))['items']
problems += [f'jigsaw: unknown picture {p["item"]}' for p in games['jigsaw']['pictures'] if p['item'] not in items]
problems += [f'jigsaw: no {n}-piece cut for {p["layout"]}' for p in games['jigsaw']['pictures'] for n in [games['jigsaw']['pieces']] if str(n) not in jl.get(p['layout'], {}).get('layouts', {})]
print('content ok', not problems, problems)
if problems: sys.exit(1)

try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(viewport={'width':820,'height':1100}); pg.add_init_script(NOLAST); no_tidy(pg)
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
    grs=games['puzzle']['homeGroups']
    print('every board is in exactly one home group', sorted(k for g in grs for k in g['sets'])==sorted(games['puzzle']['setOrder']))
    shown=0
    for gr in grs:
        pg.click(f'[data-go="choose:puzzle@{gr["id"]}"]'); pg.wait_for_timeout(300)
        shown+=pg.locator('.wm-spot' if gr.get('map') else '.choice').count()
        hold(pg, '#home'); pg.wait_for_timeout(200)
    print('second level shows boards', shown==len(games['puzzle']['setOrder']))
    print('animal boards on the world map', all(k in games['worldMap']['spots'] for g in grs if g.get('map') for k in g['sets']))
    pg.click(cs('puzzle','num')); pg.wait_for_timeout(200); pg.click('[data-mode=num]'); pg.wait_for_timeout(300)
    for mode in ['num'] + [mode for mode in games['puzzle']['setOrder'] if mode != 'num']:
        hold(pg, '#home'); pg.click(cs('puzzle',mode)); pg.wait_for_timeout(200); pg.click(f'[data-mode={mode}]'); pg.wait_for_timeout(300)
        for _ in range(12):   # never loop forever if a drop stops working
            if not pg.locator('.tray .piece').count(): break
            pc=pg.locator('.tray .piece').first; pid=pc.get_attribute('data-id')
            drag(pg,pc,pg.locator(f'.pz-hole[data-id="{pid}"]')); pg.wait_for_timeout(250)
        pg.wait_for_timeout(400)
        print(mode,'win shown',pg.locator('#win.on').count(), 'only replay', not pg.locator('#next').is_visible())
        if mode=='num': pg.screenshot(path='/tmp/a2.png')
        pg.wait_for_timeout(2500)
        pg.click('#replay'); pg.wait_for_timeout(300)
    # wrong drop
    pc=pg.locator('.tray .piece').first; pid=pc.get_attribute('data-id')
    wrong=pg.locator(f'.pz-hole:not([data-id="{pid}"])').first
    drag(pg,pc,wrong); pg.wait_for_timeout(400)
    print('after wrong, tray count', pg.locator('.tray .piece').count())
    pg.screenshot(path='/tmp/a3.png')
    # home needs holding: a quick tap stays in the game
    pg.click('#home'); pg.wait_for_timeout(300)
    print('tap on home stays', pg.locator('.pz-board').count()==1)
    # dropbox
    hold(pg, '#home'); pg.wait_for_timeout(200); pg.click('[data-go=dropbox]'); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/a4.png')
    while pg.locator('.tray .piece:not([data-busy])').count():
        pc=pg.locator('.tray .piece:not([data-busy])').first; pid=pc.get_attribute('data-id')
        drag(pg,pc,pg.locator(f'.db-hole[data-id="{pid}"]')); pg.wait_for_timeout(900)
    pg.wait_for_timeout(1500)
    print('dropbox win', pg.locator('#win.on').count(), 'next hidden', not pg.locator('#next').is_visible())
    pg.click('#replay'); pg.wait_for_timeout(300)
    # colour sorting
    hold(pg, '#home'); pg.wait_for_timeout(200); pg.click('[data-go=colors]'); pg.wait_for_timeout(300)
    total=pg.locator('.tray .piece').count()
    pc=pg.locator('.tray .piece').first; col=pc.get_attribute('data-id').split('@')[1]
    drag(pg,pc,pg.locator(f'.cs-bin:not([data-color="{col}"])').first); pg.wait_for_timeout(400)
    print('colors wrong bin rejected', pg.locator('.tray .piece').count()==total)
    # letting go just above the right bucket's opening also counts
    pc=pg.locator('.tray .piece').first; col=pc.get_attribute('data-id').split('@')[1]; bb=pg.locator(f'.cs-bin[data-color="{col}"]').bounding_box(); a=pc.bounding_box()
    pg.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2); pg.mouse.down(); pg.mouse.move(bb['x']+bb['width']/2, bb['y']-bb['height']*0.4, steps=6); pg.mouse.up(); pg.wait_for_timeout(600)
    print('colors drop above bucket counts', pg.locator('.tray .piece').count()==total-1)
    pg.screenshot(path='/tmp/a6a.png')
    while pg.locator('.tray .piece:not([data-busy])').count():
        pc=pg.locator('.tray .piece:not([data-busy])').first; col=pc.get_attribute('data-id').split('@')[1]
        drag(pg,pc,pg.locator(f'.cs-bin[data-color="{col}"]')); pg.wait_for_timeout(600)
    pg.wait_for_timeout(600)
    print('colors win', pg.locator('#win.on').count(), 'all in bins', pg.locator('.cs-mini').count()==total)
    pg.screenshot(path='/tmp/a6.png')
    pg.wait_for_timeout(1500); pg.click('#replay'); pg.wait_for_timeout(300)
    # numbers
    # cup stacking: a smaller cup first is rejected, then biggest to smallest wins
    hold(pg, '#home'); pg.wait_for_timeout(200); pg.click('[data-go=stack]'); pg.wait_for_timeout(300)
    drag(pg, pg.locator('.sk-tray .piece[data-id="3"]'), pg.locator('.sk-stage'))
    print('stack small first rejected', pg.locator('.sk-cup:not(.ghost)').count()==0)
    # the right cup let go far from the pale cup (top corner of the board) shakes back
    pc=pg.locator('.sk-tray .piece[data-id="0"]'); a=pc.bounding_box(); st_=pg.locator('.sk-stage').bounding_box()
    pg.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2); pg.mouse.down(); pg.mouse.move(st_['x']+20, st_['y']+20, steps=6); pg.mouse.up(); pg.wait_for_timeout(500)
    print('stack far from the spot rejected', pg.locator('.sk-cup:not(.ghost)').count()==0)
    for i in range(4): drag(pg, pg.locator(f'.sk-tray .piece[data-id="{i}"]'), pg.locator('.sk-cup.ghost'))
    pg.wait_for_timeout(500)
    print('stack win', pg.locator('#win.on').count(), 'tower', pg.locator('.sk-cup:not(.ghost)').count()==4)
    pg.wait_for_timeout(1500); pg.click('#replay'); pg.wait_for_timeout(300)
    # jigsaw: a piece dropped on the wrong part of the board is rejected, then all pieces win
    hold(pg, '#home'); pg.wait_for_timeout(200); pg.click('[data-go=jigsaw]'); pg.wait_for_timeout(500)
    n_jg = games['jigsaw']['pieces']
    print('jigsaw pieces', pg.locator('.jg-tray .piece').count()==n_jg, 'cut along outline', pg.locator('.jg-tray .piece clipPath polygon').count()==n_jg,
          'knobs', pg.evaluate("Math.max(...[...document.querySelectorAll('.jg-tray polygon')].map(p=>p.getAttribute('points').split(' ').length))") > 20)
    pc=pg.locator('.jg-tray .piece').first; pid=pc.get_attribute('data-id')
    # the slot farthest from this piece's own place
    far = pg.evaluate(f"""(()=>{{const own=document.querySelector('.jg-slot[data-id="{pid}"]').getBoundingClientRect();
      return [...document.querySelectorAll('.jg-slot')].map(s=>{{const r=s.getBoundingClientRect();return [s.dataset.id,Math.hypot(r.x-own.x,r.y-own.y)]}}).sort((a,b)=>b[1]-a[1])[0][0]}})()""")
    drag(pg, pc, pg.locator(f'.jg-slot[data-id="{far}"]')); pg.wait_for_timeout(500)
    wrong_ok = pg.locator('.jg-tray .piece').count()==n_jg
    for _ in range(4):
        if not pg.locator('.jg-tray .piece').count(): break
        pc=pg.locator('.jg-tray .piece').first; pid=pc.get_attribute('data-id')
        drag(pg, pc, pg.locator(f'.jg-slot[data-id="{pid}"]')); pg.wait_for_timeout(300)
    pg.wait_for_timeout(500)
    print('jigsaw wrong rejected', wrong_ok, 'whole picture', pg.locator('.jg-whole').count()==1, 'no overlay', pg.locator('#win.on').count()==0)
    pg.evaluate('window.__log=[]'); pg.click('.jg-pic'); pg.wait_for_timeout(300)
    print('jigsaw picture bounces on tap', pg.locator('.jg-pic.done-pop').count()==1)
    pg.wait_for_selector('.done-again', timeout=8000); pg.wait_for_timeout(600)
    print('jigsaw replay button after a look', True)
    pg.click('.done-again'); pg.wait_for_timeout(500)
    print('jigsaw next picture', pg.locator('.jg-tray .piece').count()==n_jg and pg.locator('.jg-whole').count()==0)
    # Animal exploration: choose a habitat, tap unframed animal sprites and browse every page.
    hold(pg, '#home'); pg.wait_for_timeout(200); pg.click(cs('animals','animal')); pg.wait_for_timeout(250)
    assert pg.locator('.wm-spot').count()==len(acfg['setOrder'])
    pg.click('[data-mode=animal]'); pg.wait_for_timeout(300)
    assert pg.locator('.at').count()==8
    assert pg.locator('.at-bg').evaluate('im=>im.complete && im.naturalWidth>0')
    assert pg.locator('.at').first.evaluate("b=>getComputedStyle(b).backgroundColor==='rgba(0, 0, 0, 0)' && getComputedStyle(b).boxShadow==='none'")
    pg.evaluate('window.__log=[]'); pg.click('.at[data-id=cow]'); pg.wait_for_timeout(400)
    assert 'say:牛' in pg.evaluate('window.__log')
    for k in acfg['setOrder']:
        hold(pg, '#home'); pg.click(cs('animals',k)); pg.click(f'[data-mode={k}]')
        for page in acfg['sets'][k]['pages']:
            assert pg.locator('.at').evaluate_all('bs=>bs.map(b=>b.dataset.id)')==[p[0] for p in page]
            assert pg.locator('.at-bg').evaluate('im=>im.decode().then(()=>im.naturalWidth===941)')
            pg.click('.at-next'); pg.wait_for_timeout(150)
        assert pg.locator('.at-map').get_attribute('data-page')=='0'
    print('animal exploration all habitats, pages, voices and unframed sprites',True)
    hold(pg, '#home'); pg.wait_for_timeout(200); pg.click('[data-go=numbers]'); pg.wait_for_timeout(300)
    assert not pg.locator('body.at-exploring').count() and not pg.locator('#view.at-map-view').count()
    print('numbers 1-9', pg.locator('.nb').count()==9)
    for n in (0, 2, 5, 8): pg.locator('.nb').nth(n).click(); pg.wait_for_timeout(300)
    print('nine says 九', 'say:九' in pg.evaluate('window.__log'))
    pg.screenshot(path='/tmp/a5.png')
    print('log', pg.evaluate('window.__log'))
    print('errors', errs)
    b.close()

    # ---- parent mode: gate, record a word with a fake microphone, the game uses it, it survives a reload ----
    b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required',
        '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    ctx=b.new_context(viewport={'width':820,'height':1100}); ctx.grant_permissions(['microphone'],origin='http://localhost:8765')
    pg=ctx.new_page(); pg.add_init_script(NOLAST); no_tidy(pg); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route(lambda u: not u.startswith('http://localhost'), lambda r: r.abort())
    pg.add_init_script("""window.__log=[];const _o=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){window.__log.push('buf:'+(this.buffer?this.buffer.duration.toFixed(2):'?'));return _o.apply(this,a)};
    const _s=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{window.__log.push('say:'+u.text);try{_s(u)}catch(e){}}""")
    def tap7(pg):
        pg.evaluate('window.__log=[]'); pg.locator('.nb').nth(6).click(); pg.wait_for_timeout(500); return pg.evaluate('window.__log')
    pg.goto('http://localhost:8765/index.html'); pg.click('#gob'); pg.wait_for_timeout(800)
    pg.click('#pa'); pg.wait_for_timeout(300)
    print('parent: tap does not open', pg.locator('#pagate.on').count()==0)
    hold(pg, '#pa', 2400)
    print('parent: hold opens gate', pg.locator('#pagate.on').count()==1)
    pg.locator('#pagate [data-ans]:not([data-ok="1"])').first.click(); pg.wait_for_timeout(500)
    print('parent: wrong answer stays out', pg.locator('#parent.on').count()==0 and pg.locator('#pagate.on').count()==1)
    pg.click('#pagate [data-ok="1"]'); pg.wait_for_timeout(300)
    print('parent: right answer opens', pg.locator('#parent.on').count()==1, 'games', pg.locator('.pa-game').count())
    pg.click('[data-game=numbers]'); pg.wait_for_timeout(300)
    print('parent: numbers lists 9 words', pg.locator('.pa-row').count()==9)
    pg.click('[data-key="item:n7"] [data-act=rec]'); pg.wait_for_timeout(200)
    pg.click('#parec [data-act=start]'); pg.wait_for_timeout(1500)
    pg.click('#parec [data-act=stop]'); pg.wait_for_selector('#parec [data-act=keep]', timeout=5000)
    pg.click('#parec [data-act=keep]'); pg.wait_for_timeout(500)
    print('parent: recorded', pg.locator('[data-key="item:n7"] .pa-src.mine').count()==1)
    pg.click('#parent [data-act=back]'); pg.wait_for_timeout(200)
    # export: a ZIP with one WAV per recording (the share sheet is not there in headless Chrome)
    import zipfile, io
    with pg.expect_download() as dl: pg.click('#parent [data-act=export]')
    z=zipfile.ZipFile(io.BytesIO(open(dl.value.path(),'rb').read()))
    names=z.namelist(); head=z.read(names[0])[:12] if names else b''
    print('export zip has the recording', names==['item-n7.wav'] and head[:4]==b'RIFF' and head[8:12]==b'WAVE', names)
    pg.click('#parent [data-act=close]'); pg.wait_for_timeout(200)
    pg.click('[data-go=numbers]'); pg.wait_for_timeout(300)
    log=tap7(pg); print('game uses the recording', any(x.startswith('buf:') for x in log) and 'say:七' not in log, log)
    pg.goto('http://localhost:8765/index.html'); pg.click('#gob'); pg.wait_for_timeout(1000)
    pg.click('[data-go=numbers]'); pg.wait_for_timeout(300)
    log=tap7(pg); print('recording kept after reload', any(x.startswith('buf:') for x in log), log)
    hold(pg, '#home'); hold(pg, '#pa', 2400); pg.click('#pagate [data-ok="1"]'); pg.click('[data-game=numbers]'); pg.wait_for_timeout(200)
    pg.click('[data-key="item:n7"] [data-act=undo]'); pg.wait_for_timeout(300)
    print('undo goes back to speech', pg.locator('[data-key="item:n7"] .pa-src.tts').count()==1)
    pg.screenshot(path='/tmp/a6.png')
    print('errors', errs)
    b.close()

    # ---- phone: every game plays "great" when done, every screen fits, boards rotate, scenery, drop box ----
    b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(viewport={'width':390,'height':844}); pg.add_init_script(NOLAST); no_tidy(pg); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route(lambda u: not u.startswith('http://localhost'), lambda r: r.abort())
    pg.add_init_script("""window.__log=[];const _s=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{window.__log.push('say:'+u.text);try{_s(u)}catch(e){}}""")
    def start(route, mode=None):
        pg.goto('http://localhost:8765/index.html'); pg.click('#gob'); pg.wait_for_timeout(500)
        # log every recording played by name, with the time
        pg.evaluate("""(()=>{const A=Kid.audio,o=A.play;A.play=n=>{window.__log.push('play:'+n+'@'+Math.round(performance.now()));return o(n)}})()""")
        if mode: pg.click(cs(route,mode)); pg.click(f'[data-mode={mode}]')
        elif route != 'home': pg.click(f'[data-go="{route}"]')
        pg.wait_for_timeout(600); pg.evaluate('window.__log=[]')
    def fits():
        return pg.evaluate('document.documentElement.scrollHeight') <= pg.evaluate('innerHeight') + 2
    def finish_all(pieces, target, wait=250):
        for _ in range(12):
            if not pg.locator(pieces).count(): break
            pc=pg.locator(pieces).first; drag(pg, pc, pg.locator(target(pc))); pg.wait_for_timeout(wait)
    def great_after(name, ms=6000):
        pg.wait_for_timeout(ms)
        log=pg.evaluate('window.__log'); ok=any(x.startswith('play:great') for x in log)
        print(f'{name}: great plays when done', ok, [] if ok else log[-4:])
    # 2. every screen fits one phone screen without scrolling
    bad=[]
    for r,m in [('choose:puzzle@'+g['id'],None) for g in games['puzzle']['homeGroups']]+[('puzzle',k) for k in games['puzzle']['setOrder']]+[('animals',k) for k in games['animals']['setOrder']]+[(g,None) for g in games['order'] if g not in ('puzzle','animals')]:
        start(r if not r.startswith('choose:') else 'home', m)
        if r.startswith('choose:'): pg.click(f'[data-go="{r}"]'); pg.wait_for_timeout(500)
        if not fits(): bad.append(m or r)
    print('every screen fits a phone', not bad, bad)
    # 2b. home is a map along a path: one stop per game, stops apart, the last game gets a star, reopening goes back to it
    start('home')
    boxes=pg.evaluate("[...document.querySelectorAll('.hm-stop')].map(b=>{const r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})")
    apart=all(abs((a[0]+a[2]/2)-(c[0]+c[2]/2))>a[2]*0.9 or abs((a[1]+a[3]/2)-(c[1]+c[3]/2))>a[3]*0.9 for i,a in enumerate(boxes) for c in boxes[i+1:])
    inside=all(a[0]>=-1 and a[0]+a[2]<=391 for a in boxes)
    print('home map: one stop per game, apart, on screen', len(boxes)==sum(len(games[g].get('homeGroups',[1])) for g in games['order']) and apart and inside, len(boxes), apart, inside)
    print('home background picture shows', pg.evaluate("document.querySelector('.hm-pic img').decode().then(()=>true,()=>false)"))
    pg.evaluate("sessionStorage.setItem('keepLast','1')")
    pg.click('[data-go="jigsaw"]'); pg.wait_for_timeout(400)
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(700)
    back=pg.locator('.jg-board').count()==1 and pg.locator('.hm').count()==0
    pg.click('#gob'); pg.wait_for_timeout(200)
    pg.evaluate("localStorage.setItem('kid.last',JSON.stringify({route:'jigsaw',mode:null,t:Date.now()-13*3600e3}))")
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(700)
    stale=pg.locator('.hm').count()==1
    pg.click('#gob'); pg.wait_for_timeout(200)
    star=pg.evaluate("(()=>{const p=document.querySelector('.hm-pin'),s=document.querySelector('[data-go=jigsaw]');if(!p||!s)return false;const a=p.getBoundingClientRect(),b=s.getBoundingClientRect();return Math.abs((a.x+a.width/2)-(b.x+b.width/2))<4&&a.bottom<b.top+b.height/2})()")
    print('reopen goes back to the last game, not after half a day; star on it', back and stale and star, back, stale, star)
    pg.evaluate("sessionStorage.removeItem('keepLast');localStorage.removeItem('kid.last')")
    # 2a. the jigsaw scatters its pieces at random, so try every picture many times, on a normal and a small phone
    over=[]
    for w,h in [(390,844),(375,667)]:
        pg.set_viewport_size({'width':w,'height':h}); start('jigsaw')
        over+=pg.evaluate("""()=>{const c=Kid.content.games.jigsaw,all=c.pictures,v=document.getElementById('view'),out=[];
          for(const p of all){c.pictures=[p];let worst=0;
            for(let i=0;i<25;i++){const g=Kid.games.jigsaw.mount(v,{});worst=Math.max(worst,document.documentElement.scrollHeight-innerHeight);g.unmount()}
            if(worst>0)out.push([innerWidth,p.layout,worst])}
          c.pictures=all;return out}""")
    pg.set_viewport_size({'width':390,'height':844}); start('jigsaw')
    # 2a'. a turned piece must follow the finger exactly (it used to drift, so right drops were refused)
    drift=0
    for i in range(3):
        pc=pg.locator('.jg-tray .piece').nth(i); a=pc.bounding_box(); x,y=a['x']+a['width']/2,a['y']+a['height']/2
        pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(195,8,steps=4); pg.wait_for_timeout(60)
        c=pc.bounding_box(); drift=max(drift,abs(c['x']+c['width']/2-195),abs(c['y']+c['height']/2-8)); pg.mouse.up(); pg.wait_for_timeout(500)
    print('jigsaw piece stays under the finger', drift<3, round(drift,1))
    print('jigsaw always fits a phone, every picture', not over, over)
    # 1. "great" after each game, and for the puzzle: not before the last word has finished + greatPauseMs
    start('puzzle','num')
    finish_all('.tray .piece', lambda pc: f'.pz-hole[data-id="{pc.get_attribute("data-id")}"]')
    great_after('puzzle numbers')
    log=pg.evaluate('window.__log'); plays=[(x.split('@')[0][5:],int(x.split('@')[1])) for x in log if x.startswith('play:')]
    if len(plays)>=2 and plays[-1][0]=='great':
        print('puzzle: pause before great', plays[-1][1]-plays[-2][1] >= games['puzzle']['greatPauseMs'], plays[-1][1]-plays[-2][1])
    start('puzzle','shape')
    finish_all('.tray .piece', lambda pc: f'.pz-hole[data-id="{pc.get_attribute("data-id")}"]')
    great_after('puzzle shapes (speech)')
    start('dropbox')
    pc=pg.locator('.tray .piece').first; pid=pc.get_attribute('data-id')
    drag(pg, pc, pg.locator(f'.db-hole:not([data-id="{pid}"])').first); pg.wait_for_timeout(600)
    print('dropbox wrong hole rejected', pg.locator('.tray .piece').count()==len(games['dropbox']['items']))
    finish_all('.tray .piece', lambda pc: f'.db-hole[data-id="{pc.get_attribute("data-id")}"]', 900)
    great_after('dropbox')
    start('colors')
    finish_all('.tray .piece:not([data-busy])', lambda pc: f'.cs-bin[data-color="{pc.get_attribute("data-id").split("@")[1]}"]', 500)
    great_after('colors')
    start('stack')
    for i in range(len(games['stack']['cups'])): drag(pg, pg.locator(f'.sk-tray .piece[data-id="{i}"]'), pg.locator('.sk-cup.ghost')); pg.wait_for_timeout(300)
    great_after('stack')
    start('jigsaw')
    finish_all('.jg-tray .piece', lambda pc: f'.jg-slot[data-id="{pc.get_attribute("data-id")}"]', 300)
    great_after('jigsaw', 4000)
    # listen and find: asks for one of the cards, a wrong tap names that picture and asks again, then all rounds win
    zh={i['id']:i['label']['zh'] for i in J('items.json')}
    start('listen')
    target=lambda: pg.evaluate("(()=>{const l=window.__log.filter(x=>x.startsWith('say:')&&x.endsWith('在哪裡？'));return l.length?l[l.length-1].slice(4):''})()")
    pg.evaluate("window.__log=[]"); pg.click('.lf-say'); pg.wait_for_timeout(300)
    def tid():
        q=target(); return next((c for c in pg.eval_on_selector_all('.lf-card','cs=>cs.map(c=>c.dataset.id)') if lcfg['ask'].replace('{name}',zh[c])==q), None)
    t=tid(); print('listen asks for one of the cards', bool(t) and pg.locator('.lf-card').count()==lcfg['count'], target())
    other=pg.locator(f'.lf-card:not([data-id="{t}"])').first; oid=other.get_attribute('data-id')
    pg.evaluate("window.__log=[]"); other.click(); pg.wait_for_timeout(300)
    named='say:'+zh[oid] in pg.evaluate('window.__log')
    pg.wait_for_timeout(2500); again=tid()==t and pg.locator('.lf-dots .on').count()==0
    for _ in range(lcfg['hintAfter']-1): other.click(); pg.wait_for_timeout(200)
    hint=pg.locator('.lf-card.hint').get_attribute('data-id') if pg.locator('.lf-card.hint').count() else None
    print('listen wrong tap: names it, asks again, then hints', named and again and hint==t, named, again, hint==t)
    seen=[]
    for n in range(lcfg['rounds']):
        pg.evaluate("window.__log=[]"); pg.click('.lf-say'); pg.wait_for_timeout(300)
        t=tid(); seen.append(t); pg.evaluate("t=>{const c=document.querySelector(`.lf-card[data-id=\"${t}\"]`);c.click();c.click()}",t)   # a double tap must not skip a round
        try: pg.wait_for_function(f"document.querySelector('#win.on')||document.querySelectorAll('.lf-dots .on').length==={n+1}&&!document.querySelector('.lf-card.yes')", timeout=12000)
        except Exception: break
    print('listen: every round asks something else, then wins', len(set(seen))==lcfg['rounds'] and pg.locator('#win.on').count()==1, seen)
    great_after('listen', 3000)
    pg.click('#replay'); pg.wait_for_timeout(400)
    print('listen replay starts a new game', pg.locator('.lf-card').count()==lcfg['count'] and pg.locator('.lf-dots .on').count()==0)
    # reopened straight into the game: it must wait for the start button before talking
    pg.evaluate("sessionStorage.setItem('keepLast','1')"); pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    early=[x for x in pg.evaluate('window.__log') if '在哪裡' in x]; pg.click('#gob'); pg.wait_for_timeout(900)
    late=[x for x in pg.evaluate('window.__log') if '在哪裡' in x]
    print('listen waits for the start button after reopening', not early and bool(late), early, late)
    pg.evaluate("sessionStorage.removeItem('keepLast');localStorage.removeItem('kid.last')")
    # feed: a food goes only to the animal that wants it; all fed wins; the next round brings other animals
    start('feed')
    foods=pg.eval_on_selector_all('.fd-spot','a=>a.map(x=>x.dataset.food)'); first=pg.eval_on_selector_all('.fd-spot','a=>a.map(x=>x.getAttribute("aria-label").split("想吃")[0])')
    pc=pg.locator('.tray .piece').first; f=pc.get_attribute('data-id')
    drag(pg,pc,pg.locator(f'.fd-spot:not([data-food="{f}"])').first); pg.wait_for_timeout(500)
    print('feed: wrong animal refuses', len(set(foods))==fcfg['count'] and pg.locator('.tray .piece').count()==fcfg['count'] and pg.locator('.fd-spot.fed').count()==0)
    pg.evaluate("window.__log=[]"); drag(pg,pc,pg.locator(f'.fd-spot[data-food="{f}"]')); pg.wait_for_timeout(1300)
    print('feed: right animal eats and it is said', pg.locator('.fd-spot.fed').count()==1 and any(x.startswith('say:') and '吃'+zh[f] in x for x in pg.evaluate('window.__log')))
    finish_all('.tray .piece:not([data-busy])', lambda pc: f'.fd-spot[data-food="{pc.get_attribute("data-id")}"]', 1100)
    print('feed: all fed wins', pg.locator('#win.on').count()==1); great_after('feed', 5000)
    pg.click('#replay'); pg.wait_for_timeout(300)
    print('feed: next round has other animals', not set(first)&set(pg.eval_on_selector_all('.fd-spot','a=>a.map(x=>x.getAttribute("aria-label").split("想吃")[0])')))
    # peekaboo: in every habitat the hidden animals are really covered; tapping brings them out; all out wins
    start('peekaboo')
    hid=pg.evaluate("""async()=>{const c=Kid.content.games.peekaboo,all=c.sets,v=document.getElementById('view'),bad=[];
      const css=document.createElement('style');css.textContent='.pk-animal{animation:none!important}';document.head.append(css);
      for(const k in all){c.sets={[k]:all[k]};const g=Kid.games.peekaboo.mount(v,{});await new Promise(r=>setTimeout(r,60));
        for(const s of document.querySelectorAll('.pk-spot')){const a=s.querySelector('.pk-animal').getBoundingClientRect(),b=s.querySelector('.pk-cover').getBoundingClientRect();
          if(a.top+a.height*.14<b.top+b.height*(all[k].base-.5)||a.left<b.left||a.right>b.right)bad.push(k+':'+s.dataset.id)}
        g.unmount()}
      c.sets=all;css.remove();return bad}""")
    print('peekaboo: hidden animals stay behind their cover', not hid, hid)
    start('peekaboo'); n_pk=pg.locator('.pk-spot').count(); one=pg.locator('.pk-spot').first; pid=one.get_attribute('data-id')
    pg.evaluate("window.__log=[]"); one.click(); pg.wait_for_timeout(500); up1=pg.locator('.pk-spot.up').count()==1 and 'say:'+zh[pid] in pg.evaluate('window.__log')
    pg.evaluate("window.__log=[]"); one.click(); pg.wait_for_timeout(700); again=pg.locator('.pk-spot.up').count()==1 and 'say:'+zh[pid] in pg.evaluate('window.__log')
    print('peekaboo: jumps out, says its name, and again on another tap', n_pk==kcfg['count'] and up1 and again)
    for i in range(1,n_pk): pg.locator('.pk-spot').nth(i).click(); pg.wait_for_timeout(120)
    pg.wait_for_function("document.querySelector('#win.on')", timeout=12000)
    great_after('peekaboo', 3000); pg.click('#replay'); pg.wait_for_timeout(300)
    print('peekaboo: a new game hides animals again', pg.locator('.pk-spot').count()==n_pk and pg.locator('.pk-spot.up').count()==0)
    # size match, every theme: fits the tray, wrong size refused, right size lands exactly on its slot, all placed wins
    start('size'); bad=[]
    for w,h in [(390,844),(375,667)]:
        pg.set_viewport_size({'width':w,'height':h})
        bad+=pg.evaluate("""()=>{const c=Kid.content.games.size,all=c.themes,v=document.getElementById('view'),out=[];
          for(const k in all){c.themes={[k]:all[k]};for(let i=0;i<4;i++){v.innerHTML='';const g=Kid.games.size.mount(v,{});const t=document.querySelector('.sz-tray').getBoundingClientRect();
            const ps=[...document.querySelectorAll('.sz-tray .piece')].map(p=>p.getBoundingClientRect());
            if(ps.some(r=>r.left<t.left-1||r.right>t.right+1)||document.documentElement.scrollHeight>innerHeight||document.documentElement.scrollWidth>innerWidth)out.push([innerWidth,k]);g.unmount()}}
          c.themes=all;return out}""")
    pg.set_viewport_size({'width':390,'height':844}); print('size: every theme fits a phone', not bad, bad)
    start('size'); pc=pg.locator('.tray .piece').first; f=pc.get_attribute('data-id'); n_sz=len(zcfg['sizes'])
    drag(pg,pc,pg.locator(f'.sz-spot:not([data-n="{f}"])').first); pg.wait_for_timeout(500)
    print('size: wrong size refused', pg.locator('.tray .piece').count()==n_sz and pg.locator('.sz-thing').count()==0)
    sb=pg.locator(f'.sz-spot[data-n="{f}"] .sz-slot').bounding_box(); pb=pc.bounding_box(); same=abs(sb['width']-pb['width'])<2
    pg.evaluate("window.__log=[]"); drag(pg,pc,pg.locator(f'.sz-spot[data-n="{f}"]')); pg.wait_for_timeout(400)
    print('size: right size lands and is said', same and pg.locator('.sz-thing').count()==1 and any(x.startswith('say:'+zcfg['names'][int(f)]) for x in pg.evaluate('window.__log')), same)
    finish_all('.tray .piece:not([data-busy])', lambda pc: f'.sz-spot[data-n="{pc.get_attribute("data-id")}"]', 500)
    pg.wait_for_function("document.querySelector('#win.on')", timeout=9000); great_after('size', 3000)
    pg.click('#replay'); pg.wait_for_timeout(300); print('size: a new game starts', pg.locator('.tray .piece').count()==n_sz and pg.locator('.sz-thing').count()==0)
    # wash: rubbing beside the animal or only a part of it is not enough; all of it is; then another animal
    start('wash'); pg.wait_for_selector('.ws-mud')
    def mud(): return pg.evaluate("(()=>{const c=document.querySelector('.ws-mud'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>110)n++;return n})()")
    def rub(rows):
        r=pg.locator('.ws-animal').bounding_box(); x0,x1=r['x']+4,r['x']+r['width']-4
        pg.mouse.move(x0,r['y']+rows[0]*r['height']); pg.mouse.down()
        for v in rows: pg.mouse.move(x0,r['y']+v*r['height'],steps=5); pg.mouse.move(x1,r['y']+v*r['height'],steps=14)
        pg.mouse.up(); pg.wait_for_timeout(100)
    m0=mud(); who=pg.locator('.ws-animal').get_attribute('aria-label')
    pg.mouse.move(195,60); pg.mouse.down(); pg.mouse.move(60,70,steps=5); pg.mouse.up(); beside=mud()==m0
    rub([.45]); m1=mud(); part=0<m1<m0*.95 and pg.locator('.ws-animal.clean').count()==0
    print('wash: only the rubbed part gets clean', m0>20000 and beside and part, m0, beside, m1)
    rub([.1,.28,.45,.62,.8,.95]); print('wash: clean when all is rubbed', pg.locator('.ws-animal.clean').count()==1)
    great_after('wash', 5000)
    pg.click('.done-again'); pg.wait_for_selector('.ws-animal:not(.clean) .ws-mud'); print('wash: then another muddy animal', mud()>20000 and pg.locator('.ws-animal').get_attribute('aria-label')!=who)
    hold(pg,'#home'); print('wash: leaves no full-screen styles behind', pg.evaluate("!document.body.classList.contains('at-exploring')&&!document.getElementById('view').classList.contains('at-map-view')"))
    # 3. rotating boards: six of the list each round, and not always the same six
    rot=[k for k,st in games['puzzle']['sets'].items() if st.get('rotate')]
    for k in rot[:2]:
        seen=set(); sizes=set()
        for _ in range(5):
            start('puzzle',k); ids=set(pg.locator('.pz-hole').evaluate_all('e=>e.map(x=>x.dataset.id)'))
            sizes.add(len(ids)); seen|=ids
        print(f'board {k} rotates', sizes=={games['puzzle']['perBoard']} and len(seen)>games['puzzle']['perBoard'] and seen<=set(games['puzzle']['sets'][k]['items']), sorted(sizes), len(seen))
    # 4. scenery: shown on a board that has one, gone again elsewhere
    bgk=[k for k,st in games['puzzle']['sets'].items() if st.get('background')]
    if bgk:
        start('puzzle',bgk[0])
        shown=pg.evaluate("(()=>{const e=document.getElementById('backdrop');return !!e&&!e.hidden&&getComputedStyle(e).backgroundImage.includes('url')})()")
        hold(pg,'#home'); pg.click('[data-go=stack]'); pg.wait_for_timeout(300)
        gone=pg.evaluate("(()=>{const e=document.getElementById('backdrop');return !e||e.hidden})()")
        print('scenery on its board only', shown and gone)
    print('errors', errs)
    b.close()

    # ---- image art: swap one item to a picture and check it renders and plays ----
    import json
    b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':820,'height':1100}); pg.add_init_script(NOLAST); no_tidy(pg); errs=[]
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
    hold(pg, '#home'); pg.click(cs('puzzle','shape')); pg.click('[data-mode=shape]'); pg.wait_for_timeout(300)
    print('image recess', pg.locator('.pz-hole[data-id=circle] .art-cut').count())
    pg.screenshot(path='/tmp/img-puzzle.png')
    print('errors', errs)
    b.close()

    # ---- tidy: the calm ending after a few games ----
    b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(viewport={'width':390,'height':844}); pg.add_init_script(NOLAST); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route(lambda u: not u.startswith('http://localhost'), lambda r: r.abort())
    tg=J('games.json'); tg['tidy'].update(hintMs=700, helpMs=1500, endlessMs=600)
    pg.route('**/content/games.json', lambda r: r.fulfill(body=json.dumps(tg), content_type='application/json'))
    pg.add_init_script("""window.__log=[];speechSynthesis.speak=u=>{window.__log.push('say:'+u.text);setTimeout(()=>u.onend&&u.onend(),1200)}""")
    said=lambda t: any(t in x for x in pg.evaluate('window.__log'))
    def open_app(): pg.goto('http://localhost:8765/index.html'); pg.click('#gob'); pg.wait_for_timeout(600)
    def slow():   # long idle times: nothing moves by itself
        pg.evaluate("Object.assign(Kid.content.games.tidy,{hintMs:60000,helpMs:60000})")
    def board():
        for _ in range(12):
            if not pg.locator('.tray .piece').count(): break
            pc=pg.locator('.tray .piece').first; drag(pg,pc,pg.locator(f'.pz-hole[data-id="{pc.get_attribute("data-id")}"]')); pg.wait_for_timeout(250)
        pg.wait_for_selector('#win.on')
    open_app(); slow(); pg.click(cs('puzzle','num')); pg.click('[data-mode=num]'); pg.wait_for_timeout(300)
    board(); early=pg.locator('#replay svg').count()==1; pg.click('#replay'); pg.wait_for_timeout(300)
    print('tidy: the first game just goes on', early and pg.locator('.pz-board').count()==1 and pg.locator('body.td-dusk').count()==0)
    left=lambda: pg.locator('#left i:not(.gone)').count()
    one_gone=left()==tcfg['after']-1; board(); pg.click('#replay'); pg.wait_for_timeout(300)
    print('tidy: a toy less in the bar after each game', one_gone and left()==tcfg['after']-2 and pg.locator('#left').is_visible())
    print('tidy: the last game starts at once, it is said, and evening falls', pg.locator('#win.on').count()==0 and said('再玩一個') and pg.locator('body.td-dusk').count()==1 and pg.locator('.tray .piece').count()>0)
    # the last one ends with ui.finish (jigsaw, bath): its button leads to the box as well
    pg.evaluate("(()=>{const v=document.getElementById('view');v.insertAdjacentHTML('beforeend','<i id=fw></i><div id=fp style=\"position:fixed;inset:300px 0 auto;z-index:50\"></div>');Kid.ui.finish({work:document.getElementById('fw'),place:document.getElementById('fp'),viewMs:50})})()")
    pg.wait_for_selector('.done-again .td-btn'); pg.wait_for_timeout(600)
    off=pg.evaluate("(()=>{const a=document.querySelector('.done-again').getBoundingClientRect(),c=document.querySelector('.done-again img').getBoundingClientRect();return Math.max(Math.abs(c.x+c.width/2-a.x-a.width/2),Math.abs(c.y+c.height/2-a.y-a.height/2))})()")
    print('tidy: the box sits in the middle of its button', off<1.5, off); pg.click('.done-again'); pg.wait_for_timeout(900)
    n_t=tcfg['count']
    print('tidy: after the last game come the toys, no way home', pg.locator('.td-toy').count()==n_t and not pg.locator('#home').is_visible() and not pg.locator('#left').is_visible() and pg.locator('body.td-dusk').count()==0 and said('玩具要回家'))
    print('tidy: a toy from the game just played', pg.evaluate("[...document.querySelectorAll('.td-toy')].some(e=>Kid.content.games.tidy.toys.puzzle.includes(e.dataset.id))"))
    # dropped on the floor it stays there; dropped on the box or just tapped it goes in
    t=pg.locator('.td-toy').first; a=t.bounding_box(); pg.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2); pg.mouse.down(); pg.mouse.move(200,150,steps=5); pg.mouse.up(); pg.wait_for_timeout(500)
    c=t.bounding_box(); print('tidy: left on the floor, it stays there', abs(c['x']+c['width']/2-200)<4 and abs(c['y']+c['height']/2-150)<4 and pg.locator('.td-toy.in').count()==0)
    drag(pg,t,pg.locator('.td-face')); pg.wait_for_timeout(700); one=pg.locator('.td-toy.in').count()
    t=pg.locator('.td-toy:not(.in)').first; a=t.bounding_box(); pg.mouse.click(a['x']+a['width']/2,a['y']+a['height']/2); pg.wait_for_timeout(700)
    print('tidy: dragged in, tapped in', one==1 and pg.locator('.td-toy.in').count()==2)
    # a reload does not get out of it; left alone the toys go home and the lid shuts by itself
    open_app(); print('tidy: a reload does not skip it', pg.locator('.td-toy').count()==n_t)
    pg.wait_for_selector('.td-asleep',timeout=40000); pg.wait_for_timeout(1500)
    print('tidy: left alone, it finishes by itself', pg.locator('.td-toy.in').count()==n_t and said('晚安') and pg.locator('#fx').evaluate("c=>!c.width||!c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x)"))
    open_app(); night=pg.locator('.td-asleep').count()==1
    pg.click('.td-wake'); pg.mouse.click(200,600); pg.wait_for_timeout(300); still=pg.locator('.td-asleep').count()==1
    hold(pg,'.td-wake',games['parentHoldMs']+300); pg.wait_for_timeout(300)
    print('tidy: stays asleep until a parent holds the moon', night and still and pg.locator('.hm').count()==1, night, still)
    # after a rest the app opens on a new day; a game without an end counts when it was played for a while
    pg.evaluate("localStorage.setItem('kid.tidy',JSON.stringify({games:['size','size','size'],asleep:true,t:Date.now()-2*3600e3}))"); open_app()
    print('tidy: a new day after a rest', pg.locator('.hm').count()==1)
    pg.click('[data-go=numbers]'); pg.wait_for_timeout(900); hold(pg,'#home'); pg.click('[data-go=numbers]'); pg.wait_for_timeout(100)
    print('tidy: number cards count too', pg.evaluate("JSON.parse(localStorage.getItem('kid.tidy')).games.length")==1)
    # every screen size: toys apart from the lid's reach, all of them and the box on the screen
    bad=[]
    for w,h in [(390,844),(375,667),(820,1180),(1180,820),(844,390)]:
        pg.set_viewport_size({'width':w,'height':h}); pg.evaluate("localStorage.setItem('kid.tidy',JSON.stringify({games:['size','feed','puzzle'],asleep:false,t:Date.now()}))"); open_app()
        if not pg.evaluate("[...document.querySelectorAll('.td-toy')].every(e=>{const r=e.getBoundingClientRect();return r.width>=48&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})"): bad.append((w,h))
    print('tidy: fits phones and tablets, upright and sideways', not bad, bad)
    print('errors', errs)
    b.close()

    # ---- touch: two fingers at once, and the guard against accidental gestures ----
    b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':820,'height':1100},has_touch=True)
    pg=ctx.new_page(); pg.add_init_script(NOLAST); no_tidy(pg); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route(lambda u: not u.startswith('http://localhost'), lambda r: r.abort())
    # Record whether the page blocked each touch (window listeners run after the app's document listeners).
    pg.add_init_script("""window.__blocked={};['touchstart','touchmove'].forEach(t=>addEventListener(t,e=>{window.__blocked[t]=e.defaultPrevented;if(e.touches.length>1)window.__blocked[t+'2']=e.defaultPrevented},{passive:true}))""")
    pg.goto('http://localhost:8765/index.html'); pg.click('#gob'); pg.wait_for_timeout(400)
    pg.click(cs('puzzle','num')); pg.click('[data-mode=num]'); pg.wait_for_timeout(400)
    cdp=ctx.new_cdp_session(pg)
    def touch(kind, pts):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
    def center(loc):
        bb=loc.bounding_box(); return (bb['x']+bb['width']/2, bb['y']+bb['height']/2)

    # 1. Two fingers drag two different pieces into their holes at the same time.
    p1,p2=pg.locator('.tray .piece').nth(0),pg.locator('.tray .piece').nth(1)
    id1,id2=p1.get_attribute('data-id'),p2.get_attribute('data-id')
    a1,a2=center(p1),center(p2)
    t1,t2=center(pg.locator(f'.pz-hole[data-id="{id1}"]')),center(pg.locator(f'.pz-hole[data-id="{id2}"]'))
    touch('touchStart',[a1,a2])
    for k in range(1,11):
        f=k/10
        touch('touchMove',[(a1[0]+(t1[0]-a1[0])*f,a1[1]+(t1[1]-a1[1])*f),(a2[0]+(t2[0]-a2[0])*f,a2[1]+(t2[1]-a2[1])*f)])
    touch('touchEnd',[]); pg.wait_for_timeout(500)
    placed=[pg.locator(f'.pz-hole[data-id="{i}"] .piece').count() for i in (id1,id2)]
    print('two-finger drag placed both', placed==[1,1])

    # 2. Swipe in from the left edge is blocked (that is the iPad "back" gesture).
    touch('touchStart',[(5,500)]); touch('touchMove',[(80,500)]); touch('touchEnd',[])
    print('edge swipe blocked', pg.evaluate('window.__blocked.touchstart'))
    # A touch in the middle of the page is not blocked.
    touch('touchStart',[(410,900)]); touch('touchEnd',[])
    print('middle touch allowed', pg.evaluate('window.__blocked.touchstart')==False)

    # 3. Pulling down at the top of the page is blocked (pull-to-refresh); pulling up is allowed.
    pg.evaluate('scrollTo(0,0)')
    touch('touchStart',[(410,300)]); touch('touchMove',[(410,420)])
    down=pg.evaluate('window.__blocked.touchmove'); touch('touchEnd',[])
    touch('touchStart',[(410,420)]); touch('touchMove',[(410,300)])
    up=pg.evaluate('window.__blocked.touchmove'); touch('touchEnd',[])
    print('pull-down blocked', down, 'pull-up allowed', up==False)
    print('overscroll off', pg.evaluate("getComputedStyle(document.documentElement).overscrollBehaviorY")=='none')

    # 4. Pinch (two fingers moving apart on empty space) is blocked.
    pg.wait_for_timeout(1000)  # let any scroll from the pull test settle
    pg.evaluate('delete window.__blocked.touchstart2')
    touch('touchStart',[(300,1050),(500,1050)])
    pg.wait_for_function('window.__blocked.touchstart2!==undefined', timeout=3000)
    pinch=pg.evaluate('window.__blocked.touchstart2'); touch('touchEnd',[])
    print('pinch blocked', pinch, 'page zoom off', pg.evaluate("getComputedStyle(document.body).touchAction")=='pan-y')

    # 5. Going "back" does not leave the game.
    pg.evaluate('history.back()'); pg.wait_for_timeout(600)
    print('back stays in game', pg.locator('.pz-board').count()==1 and pg.url.endswith('/index.html'))
    print('errors', errs)
    b.close()
finally:
  srv.terminate()
