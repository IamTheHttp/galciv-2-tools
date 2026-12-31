#!/usr/bin/env python3
"""Builds index.html, one self-contained file: inlines src/gc2save.js and src/formulas.js into src/template.html."""
from pathlib import Path

here = Path(__file__).resolve().parent
html = (here / 'src/template.html').read_text(encoding='utf-8')
for marker, name in [('/*PARSER*/', 'gc2save.js'), ('/*FORMULAS*/', 'formulas.js')]:
    code = (here / 'src' / name).read_text(encoding='utf-8')
    if html.count(marker) != 1 or '</script' in code.lower():
        raise SystemExit(f'{name} cannot be inlined')
    html = html.replace(marker, code)
(here / 'index.html').write_text(html, encoding='utf-8')
print(f'wrote index.html ({len(html):,} characters)')
