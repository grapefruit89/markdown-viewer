#!/bin/sh
# Install the folder native host for Chromium/Chrome on Linux (#14).
# Usage: tools/install-native-host.sh <extension-id> [config-dir]
set -eu
ID="${1:?extension id required}"
DIR="${2:-$HOME/.config/chromium/NativeMessagingHosts}"
HOST="$(cd "$(dirname "$0")" && pwd)/mdv-native-host.py"
chmod +x "$HOST"
mkdir -p "$DIR"
cat > "$DIR/de.moritz.mdv_folder.json" <<EOF
{
  "name": "de.moritz.mdv_folder",
  "description": "markdown-viewer folder opener",
  "path": "$HOST",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$ID/"]
}
EOF
echo "installed: $DIR/de.moritz.mdv_folder.json"
