# Build

Chrome-only fork: there is exactly one manifest (`manifest.json`,
`minimum_chrome_version: "158"`) and one packaging step.

```bash
build/package.sh
# -> dist/markdown-viewer-<version>.zip
```

`build/package.sh`:

- never deletes or rewrites source or vendor files in the working tree,
- packages an explicit allowlist (extension runtime: `manifest.json`,
  `LICENSE`, `background/`, `content/`, `icons/`, `options/`, `popup/`,
  `themes/`, `vendor/`) — `tools/`, `tests/`, `build/`, `examples/` and
  docs are deliberately excluded,
- verifies committed vendor files against `build/vendor-sha256.txt`,
- writes a deterministic zip (sorted entries, fixed timestamps), so the
  same tree always produces the same SHA-256, and prints that hash,
- rejects unknown arguments and fails loudly (`set -euo pipefail`).

After a deliberate vendor update, regenerate the pinned hashes:

```bash
find vendor -type f | sort | xargs sha256sum > build/vendor-sha256.txt
```

The legacy per-dependency sub-builds in this directory are upstream
leftovers and are not used by `package.sh`; their removal is tracked
in the issues.
