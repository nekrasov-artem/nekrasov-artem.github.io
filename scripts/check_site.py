#!/usr/bin/env python3
"""Dependency-free checks for static-site references, IDs and preserved assets."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import subprocess, re
ROOT = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=[]; self.refs=[]; self.assets=[]
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if 'id' in a: self.ids.append(a['id'])
        for field in ('src','href','poster'):
            if a.get(field): self.refs.append(a[field])
        if tag in ('script','link') and (a.get('src') or a.get('rel')=='stylesheet'):
            self.assets.append(a.get('src') or a.get('href'))
errors=[]
for file in [ROOT/'index.html',ROOT/'offers/_template/index.html',ROOT/'colifeoffer/index.html']:
    page=Page(); page.feed(file.read_text())
    if len(page.ids)!=len(set(page.ids)): errors.append(f'Duplicate IDs: {file}')
    for ref in page.refs:
        url=urlsplit(ref)
        if url.scheme or url.netloc: continue
        target=(file.parent/unquote(url.path)).resolve() if url.path else file
        if not target.exists(): errors.append(f'Missing file: {ref} in {file}')
        if not url.path and url.fragment and url.fragment not in page.ids: errors.append(f'Missing anchor: {ref}')
    if file==ROOT/'index.html' and any(urlsplit(x).scheme for x in page.assets): errors.append('External primary CSS/JS dependency')
css='\n'.join(file.read_text() for file in (ROOT/'css').glob('*.css'))
for ref in re.findall(r'url\([\'"]?([^\)\'\"]+)',css):
    if not ref.startswith(('data:', '#')) and not (ROOT/'css'/ref).resolve().exists(): errors.append(f'Missing CSS asset {ref}')
original=subprocess.check_output(['git','show','main:index.html'],cwd=ROOT,text=True)
current=(ROOT/'index.html').read_text()
for case in ('ktm','colife','bot'):
    old=re.search(r'<article\b[^>]*id="case-'+case+r'".*?</article>',original,re.S)[0]
    new=re.search(r'<article\b[^>]*id="case-'+case+r'".*?</article>',current,re.S)[0]
    for paragraph in re.findall(r'<p\b[^>]*>.*?</p>',old,re.S):
        if paragraph not in new: errors.append(f'Original paragraph changed/lost in {case}: {paragraph[:100]}')
    for item in re.findall(r'<li\b[^>]*>.*?</li>',old,re.S):
        if item not in new: errors.append(f'Original list content changed/lost in {case}: {item[:100]}')
# All original personal assets and offer must remain byte-identical.
original_files = subprocess.check_output(['git', 'ls-tree', '-r', '--name-only', 'main', '--', 'colifeoffer', 'assets/img', 'assets/cv', 'assets/favicon.svg'], cwd=ROOT, text=True).splitlines()
for relative in original_files:
    original_bytes = subprocess.check_output(['git', 'show', 'main:' + relative], cwd=ROOT)
    file = ROOT / relative
    if not file.exists() or file.read_bytes() != original_bytes:
        errors.append(f'Existing material modified: {relative}')
if errors:
    raise SystemExit('\n'.join(errors))
print('PASS: references, unique IDs, anchors, local CSS/JS, all original case paragraphs/list items, and preserved offer/photos/CV.')
print('Initial asset budget:',sum((ROOT/x).stat().st_size for x in ['index.html','css/portfolio.css','css/studio.css','css/notebook.css','assets/fonts/name-tiny5.ttf','js/portfolio.js','data/videos.js','assets/fonts/onest-cyrillic.woff2','assets/fonts/onest-latin.woff2','assets/fonts/oswald-cyrillic.woff2','assets/fonts/oswald-latin.woff2','assets/img/artem-cutout.webp']),'bytes (uncompressed, excluding lazy diploma, CV and media posters).')

# Controlled data file is plain JS and can be evaluated without a browser.
import json
media = json.loads(subprocess.check_output(['node','-e',"global.window={};require('./data/videos.js');console.log(JSON.stringify(window.PORTFOLIO_VIDEOS));"],cwd=ROOT,text=True))
count=0
for project in media.values():
    for video in project['videos']:
        count += 1
        for ref in [video.get('poster')] + [source['src'] for source in video['sources']]:
            if ref and not urlsplit(ref).scheme:
                file = ROOT/ref
                assert file.exists() and file.stat().st_size>0, f'Missing media: {ref}'
print(f'PASS: {count} video entries resolve to non-empty media and poster files.')
