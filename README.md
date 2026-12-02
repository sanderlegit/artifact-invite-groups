# Artifact Invite Groups

A tiny Firefox extension that keeps groups of email addresses and adds a whole
group to a claude.ai artifact's share dialog in one click, including the role
(Editor / Commenter / Viewer). It never presses **Send invite** for you.

Not affiliated with Anthropic.

## Install

Download `artifact-invite-groups.xpi` from the
[latest release](https://github.com/sanderlegit/artifact-invite-groups/releases/latest)
and open it in Firefox (or drag it onto a Firefox window).

## Use

1. Click the toolbar icon (or ✎ in the share dialog) and add groups, one per line:
   ```
   team: alice@example.com, bob@example.com
   family [commenter]: mom@example.com, dad@example.com
   ```
   Role defaults to `editor`; override with `[viewer]`, `[commenter]`, `[editor]`
   or `[keep]` (leave whatever the dialog has). Save refuses invalid lines and
   tells you which. ⌘S saves.
2. Open an artifact's share dialog. Pick a group, click **Add group**, review,
   then press **Send invite** yourself.

Groups are stored in `storage.sync`, so they follow your Firefox account.

## Groups from Nix / enterprise policy

Groups can also come from Firefox policy (`3rdparty.Extensions.<id>.groupsText`),
which the extension reads through `storage.managed`. They show as read-only;
a personal group with the same name wins. See [`nix/firefox-policy.nix`](nix/firefox-policy.nix),
which also installs the extension from the latest release.

## When claude.ai changes the dialog

The extension finds the dialog by role and labels rather than class names, but it
will break eventually. Open the share dialog, press **Alt+Shift+I**, and the dialog
HTML is dumped to the console; failures dump it automatically.

## Develop

```
npx web-ext run            # temporary install in a fresh Firefox profile
npx web-ext lint
./sign.sh                  # unlisted AMO signing; reads the API key from KeePassXC
```

To release: bump `version` in `manifest.json`, run `./sign.sh`, and attach the
signed `.xpi` to a GitHub release **as `artifact-invite-groups.xpi`** so the
`latest/download` URL keeps working.
