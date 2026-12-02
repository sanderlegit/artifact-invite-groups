#!/usr/bin/env bash
# Copy the AMO API key from KeePassXC into the repo's GitHub Actions secrets.
# Prompts once for the master password; values go KeePassXC → gh via pipes, never printed.
set -uo pipefail
export PATH="/opt/homebrew/bin:/run/current-system/sw/bin:$PATH"
DB="${KEEPASSXC_DB:-$HOME/Library/Mobile Documents/com~apple~CloudDocs/Passwords/PasswordsGeneric.kdbx}"
CLI="$(command -v keepassxc-cli || echo /Applications/KeePassXC.app/Contents/MacOS/keepassxc-cli)"
ENTRY="${AMO_ENTRY:-Dev/amo-api-key}"
REPO="${REPO:-sanderlegit/artifact-invite-groups}"

gh auth status >/dev/null 2>&1 || { echo "gh is not logged in on this host" >&2; exit 1; }
creds="$("$CLI" show -s -a UserName -a Password "$DB" "$ENTRY")" || { echo "could not read $ENTRY" >&2; exit 1; }
sed -n 1p <<<"$creds" | tr -d ' \t\r\n' | gh secret set AMO_JWT_ISSUER -R "$REPO"
sed -n 2p <<<"$creds" | tr -d ' \t\r\n' | gh secret set AMO_JWT_SECRET -R "$REPO"
unset creds
gh secret list -R "$REPO"
