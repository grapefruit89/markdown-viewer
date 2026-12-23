#!/bin/bash
# Safe, reproducible packaging for the Chrome-only fork (issue #17).
#
# This script NEVER deletes or rewrites source or vendor files in the
# working tree. It only reads an explicit allowlist and writes one zip:
#   dist/markdown-viewer-<version>.zip
# The zip is deterministic: sorted entries, fixed timestamps, so the
# same tree always produces the same SHA-256.
#
# Usage: build/package.sh [--output <path>]
set -euo pipefail

cd "$(dirname "$0")/.."

output=""
while [ $# -gt 0 ]; do
  case "$1" in
    --output)
      [ $# -ge 2 ] || { echo "--output needs a path" >&2; exit 2; }
      output="$2"; shift 2 ;;
    *)
      echo "Unknown argument: $1" >&2
      echo "Usage: build/package.sh [--output <path>]" >&2
      exit 2 ;;
  esac
done

python3 - "$output" <<'PYEOF'
import datetime, hashlib, json, os, sys, zipfile

root = os.getcwd()
with open(os.path.join(root, 'manifest.json'), encoding='utf-8') as fh:
    manifest = json.load(fh)

if manifest.get('minimum_chrome_version') != '158':
    sys.exit('manifest.json must declare minimum_chrome_version 158')
for stale in ('manifest.chrome.json', 'manifest.firefox.json'):
    if os.path.exists(os.path.join(root, stale)):
        sys.exit(f'stale manifest present: {stale} (issue #7)')

# Explicit allowlist: extension runtime only. tools/, tests/, build/,
# examples/ and docs are deliberately not part of the package.
include_files = ['manifest.json', 'LICENSE', 'THIRD-PARTY-NOTICES.md']
include_dirs = ['background', 'content', 'icons', 'options', 'popup',
                'themes', 'vendor']

entries = []
for name in include_files:
    if not os.path.isfile(os.path.join(root, name)):
        sys.exit(f'required file missing: {name}')
    entries.append(name)
for dirname in include_dirs:
    base = os.path.join(root, dirname)
    if not os.path.isdir(base):
        sys.exit(f'required directory missing: {dirname}')
    for dirpath, dirnames, filenames in os.walk(base):
        dirnames[:] = sorted(d for d in dirnames if d != '__pycache__')
        for filename in sorted(filenames):
            if filename.endswith(('.pyc', '.map')):
                continue
            entries.append(os.path.relpath(os.path.join(dirpath, filename), root))
entries.sort()

# Vendor files are committed; verify them against the pinned hashes so
# a silently changed vendor bundle cannot ship unnoticed. After a
# deliberate vendor update regenerate with:
#   find vendor -type f | sort | xargs sha256sum > build/vendor-sha256.txt
hash_file = os.path.join(root, 'build', 'vendor-sha256.txt')
if os.path.isfile(hash_file):
    pinned = {}
    with open(hash_file, encoding='utf-8') as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            digest, _, path = line.partition('  ')
            pinned[path] = digest
    vendor_entries = [e for e in entries if e.startswith('vendor/')]
    if sorted(pinned) != vendor_entries:
        sys.exit('build/vendor-sha256.txt does not match vendor/ contents; '
                 'regenerate it deliberately after a vendor update')
    for path, digest in pinned.items():
        with open(os.path.join(root, path), 'rb') as fh:
            actual = hashlib.sha256(fh.read()).hexdigest()
        if actual != digest:
            sys.exit(f'vendor hash mismatch: {path}')

output = sys.argv[1] or os.path.join(
    'dist', f"markdown-viewer-{manifest['version']}.zip")
os.makedirs(os.path.dirname(os.path.abspath(output)), exist_ok=True)

epoch = int(os.environ.get('SOURCE_DATE_EPOCH', '315532800'))  # 1980-01-01
stamp = datetime.datetime.fromtimestamp(max(epoch, 315532800), datetime.timezone.utc)
date_time = (stamp.year, stamp.month, stamp.day,
             stamp.hour, stamp.minute, stamp.second)

with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for entry in entries:
        info = zipfile.ZipInfo(entry, date_time=date_time)
        info.external_attr = 0o644 << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        with open(os.path.join(root, entry), 'rb') as fh:
            zf.writestr(info, fh.read())

with open(output, 'rb') as fh:
    digest = hashlib.sha256(fh.read()).hexdigest()
print(f'{output}: {len(entries)} files')
print(f'sha256: {digest}')
PYEOF
