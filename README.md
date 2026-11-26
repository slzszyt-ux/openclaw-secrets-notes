# Secrets Notes — key management panel for OpenClaw Control UI

A native Control UI plugin that turns the secret store into a full management
panel: notes, groups, add / edit / delete, bulk import, and automatic
light/dark theme following your OpenClaw theme.

## Install

```bash
openclaw plugins install <package-name>
```

Reload the Control UI — a "Secrets Notes" (密钥备注) entry appears under
**Pages** in the sidebar. No extra Gateway configuration is required.

## Features

- **Notes & groups** per store entry, stored in a sidecar file
  (`<state dir>/plugins/secrets-notes/data.json`) — the secret store schema is
  never modified. Legacy `secrets-notes.json` files are migrated on first load.
- **Full key management**: add, set value, delete (with confirmation), both
  access modes (protected `secret` / agent-readable `env`), per-entry allowed
  hosts, and bulk `NAME=VALUE` import. Writes go through the official
  `secrets.store.set/delete` Gateway methods with the signed-in operator's
  authority — the same path as the built-in Secrets page.
- **Theme following**: the panel uses the host's CSS custom properties
  (`--bg`, `--text`, `--primary`, …), so light/dark and accent changes apply
  instantly.

## Permissions

- Manifest capability: `page`, `navigation` (native Control UI page).
- Gateway methods registered by this plugin: `secretsNotes.data` (read, notes +
  groups sidecar) and `secretsNotes.write` (write, notes + groups sidecar).
  Secret values are only ever touched through the official
  `secrets.store.*` methods, dispatched with your own operator authority.

## Data

Notes and groups live outside the secret store and can be deleted without
affecting any stored secret. The store itself is only modified through the
official Gateway methods you trigger from the panel.
