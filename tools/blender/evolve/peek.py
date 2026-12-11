"""Prints a model's size, bones and colours in Blender space. Usage: peek.py <glb> [...]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
for path in sys.argv[1:]:
    c = Creature(path)
    f = lambda p: '(%.2f, %.2f, %.2f)' % tuple(p)
    print('==', c.source, 'verts', len(c.v), 'lo', f(c.lo), 'hi', f(c.hi))
    cells = {}
    for i, cell in enumerate(c.cell): cells.setdefault(cell, []).append(i)
    for cell, ids in sorted(cells.items(), key=lambda e: -len(e[1])):
        lo, hi, ce = c.bounds(ids)
        print('   cell', cell, len(ids), 'lo', f(lo), 'hi', f(hi))
    print('   bones', '  '.join('%s%s' % (b.name, f(c.bone(b.name))) for b in c.arm.data.bones if not any(k in b.name for k in ('Pinky', 'Index', 'Middle2', 'Middle3', 'Thumb', 'Pole'))))
    for ids in c.islands():
        if len(ids) < 6: continue
        lo, hi, ce = c.bounds(ids)
        cs = sorted({c.cell[i] for i in ids})
        bones = {}
        for i in ids:
            b = max(c.w[i], key=c.w[i].get); bones[b] = bones.get(b, 0) + 1
        print('   island', len(ids), 'lo', f(lo), 'hi', f(hi), 'cells', cs, ' '.join('%s:%d' % e for e in sorted(bones.items(), key=lambda e: -e[1])[:3]))
