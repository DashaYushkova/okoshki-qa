"""The next production site, built locally the way okoshki-src god/assemble.py would publish it, into /tmp/futureprod:
for running the production checks against a release before it goes out (QA only; nothing is pushed anywhere).

Needs read-only clones of the site (/home/claude/okoshki.github.io) and of okoshki/okoshki-src (/home/claude/okoshki-src),
and the One Habit site build: ln -s /home/claude/okoshki-src/privychka /home/claude/privychka;
(cd /home/claude/privychka/mock && npm install); (cd /home/claude/privychka/src && python3 build.py).
Then: python3 scripts/future-prod.py; (SITE_DIR=/tmp/futureprod PORT=4176 node scripts/static-server.mjs &);
BASE_URL=http://localhost:4176 FORCE_CHROMIUM=1 npx playwright test … (never print its pages: they hold real content)."""
import shutil, pathlib, re, sys
SITE = pathlib.Path('/home/claude/okoshki.github.io'); SRC = pathlib.Path('/home/claude/okoshki-src')
OUT = pathlib.Path('/tmp/futureprod')
shutil.rmtree(OUT, ignore_errors=True)
shutil.copytree(SITE, OUT, ignore=shutil.ignore_patterns('.git'))
G = SRC / 'god'
src = (G/'src/index.src.html').read_text(encoding='utf-8')
code = src[src.index('const PAL=['):src.index('\nconst grid=')]
hub = (G/'hub/index.src.html').read_text(encoding='utf-8')
hub = re.sub(r'<!--HOLD.*?<!--/HOLD-->\n?', '', hub, flags=re.S)
hub = re.sub(r'<!--STAND-ONLY.*?<!--/STAND-ONLY-->\n?', '', hub, flags=re.S)
hub = re.sub(r'<!--/?PROD-ONLY[^>]*-->\n?', '', hub)
assert '/*SCENE*/' in hub
(OUT/'index.html').write_text(hub.replace('/*SCENE*/', code), encoding='utf-8')
for f in ['privychka-card.jpg']:
    shutil.copy(G/'hub'/f, OUT/f)
shutil.copy(G/'hub/en/index.html', OUT/'en/index.html')
shutil.rmtree(OUT/'slovo-dnya'); shutil.copytree(SRC/'slovo/released/slovo-dnya', OUT/'slovo-dnya')
PH = SRC/'privychka/src/dist/site/odna-privychka'
shutil.rmtree(OUT/'odna-privychka', ignore_errors=True); shutil.copytree(PH, OUT/'odna-privychka')
print('ok')
