#!/usr/bin/env python3
"""Build the production files in docs/ from src/: JavaScript minified with terser, CSS and HTML without comments.
Edit only src/, then run: python3 tools/publish.py   (needs `npm i terser` once)."""
import os, re, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC, OUT = os.path.join(R, 'src'), os.path.join(R, 'docs')
TERSER = os.path.join(R, 'node_modules', '.bin', 'terser')
for f in sorted(os.listdir(SRC)):
    a, b = os.path.join(SRC, f), os.path.join(OUT, f)
    if f.endswith('.js'):
        subprocess.run([TERSER, a, '-o', b, '--comments', 'false', '-f', 'ascii_only=false'], check=True)
    elif f.endswith('.css'):
        s = re.sub(r'/\*.*?\*/', '', open(a, encoding='utf-8').read(), flags=re.S)
        open(b, 'w', encoding='utf-8').write('\n'.join(l.rstrip() for l in s.splitlines() if l.strip()) + '\n')
    elif f.endswith('.html'):
        s = re.sub(r'<!--.*?-->', '', open(a, encoding='utf-8').read(), flags=re.S)
        open(b, 'w', encoding='utf-8').write('\n'.join(l.rstrip() for l in s.splitlines() if l.strip()) + '\n')
    else:
        continue
    print('built', f)
subprocess.run(['sh', os.path.join(R, 'tools', 'bump.sh')], check=True)
