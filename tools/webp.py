"""Makes the light .webp copy of every PNG that content/ uses (the app loads the copy, see js/core/assets.js).
Run after adding or changing a picture:  python3 tools/webp.py
The PNG stays as the original. img/webp.json remembers which PNG each copy was made from,
so the tests can tell when a copy is missing or out of date. Needs Pillow."""
import hashlib, json, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIST = os.path.join(ROOT, 'img', 'webp.json')


def used():
    text = ''.join(open(os.path.join(ROOT, 'content', f), encoding='utf-8').read() for f in ('items.json', 'games.json'))
    return sorted(set(re.findall(r'"(img/[^"]+\.png)"', text)))


def sha(path):
    return hashlib.sha256(open(os.path.join(ROOT, path), 'rb').read()).hexdigest()[:16]


def stale():
    done = json.load(open(LIST)) if os.path.exists(LIST) else {}
    return [p for p in used() if done.get(p) != sha(p) or not os.path.exists(os.path.join(ROOT, p[:-4] + '.webp'))]


if __name__ == '__main__':
    done = json.load(open(LIST)) if os.path.exists(LIST) else {}
    todo = used() if '--all' in sys.argv else stale()
    for p in todo:
        im = Image.open(os.path.join(ROOT, p))
        im = im.convert('RGBA' if 'A' in im.getbands() or 'transparency' in im.info else 'RGB')
        im.save(os.path.join(ROOT, p[:-4] + '.webp'), quality=86, alpha_quality=95, method=6)
        done[p] = sha(p)
    json.dump({p: done[p] for p in used()}, open(LIST, 'w'), indent=0)
    size = lambda e: sum(os.path.getsize(os.path.join(ROOT, p[:-4] + e)) for p in used()) / 1e6
    print(f'{len(todo)} made; {len(used())} pictures: PNG {size(".png"):.1f} MB, WebP {size(".webp"):.1f} MB')
