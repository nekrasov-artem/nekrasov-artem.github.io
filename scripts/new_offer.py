#!/usr/bin/env python3
"""Create a local noindex offer without publishing it."""
from pathlib import Path
import argparse, html, re, shutil
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('slug', help='Lowercase Latin slug, e.g. company-name')
parser.add_argument('company', help='Displayed company name')
args = parser.parse_args()
if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', args.slug):
    parser.error('Slug must contain lowercase Latin letters, digits and hyphens.')
root = Path(__file__).resolve().parents[1]
target = root / 'offers' / args.slug
if target.exists():
    parser.error('Destination already exists; existing content will not be overwritten.')
shutil.copytree(root / 'offers' / '_template', target)
f = target / 'index.html'
f.write_text(f.read_text().replace('{{COMPANY}}', html.escape(args.company)))
(target / 'assets').mkdir(exist_ok=True)
print(f'Created {target}. Edit the placeholders, verify claims, then review before publishing.')
