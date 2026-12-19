"""Remove whole topic blocks ('## subject | Topic' up to the next '## ' line) from a lesson file."""
import sys
path, *names = sys.argv[1:]
lines = open(path).read().split('\n')
out, skip = [], False
for ln in lines:
    if ln.startswith('## '):
        skip = any(ln.split('|', 1)[1].strip().lower() == n.lower() for n in names)
    if not skip:
        out.append(ln)
open(path, 'w').write('\n'.join(out))
