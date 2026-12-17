# dsh-sidebar-collapse

Fold the DeepSeek Harness left sidebar panel rows into the More menu, and restore
that layout on every launch.

## What it does

 - On start-up it restores the sidebar panel layout you saved last time. On a
   fresh install (no saved layout yet) it starts from the shell's default pins
   minus the packaged defaults in `defaults.json` (currently `记忆系统` /
   Memory system), so that panel is already folded after a crash, repair or
   reinstall. Other panels (check-in, CAD space, memory library, scheduled
   tasks, skill market, teams, stock board, backup tools, MCP market, ...) stay
   pinned by default until you collapse them.
 - The packaged default is a starting layout, not a ban: pin `记忆系统` back
   through More at any time. A saved layout that already contains it is always
   restored as-is, and upgrades never overwrite an existing layout.
- The More menu gains two rows, "Collapse all panels" and "Expand all panels",
  so the layout can be switched at any time.
- The layout is saved immediately to the DSH data directory
  `storages/dsh-sidebar-collapse/data/state.json` through the plugin's host route
  (not to localStorage or the shell's in-memory pin store), and restored on the
  next full launch or client reload.

## How it works

The shell renders panel rows from the root-scoped `sidebar.panellist` slot and the
More menu from `sidebar.panellist.actions`. The latter hands its occupants the
owner props `{ entries, onOpen, onPinnedChange, onDismiss }`; `onPinnedChange(id,
false)` is the public way to move a row into the More menu. This plugin only
occupies that public slot - the shell package is untouched.

The shell keeps its pin state in memory only and resets to "all pinned" on a
full client restart, so the plugin re-applies the saved layout on every launch.
The saved document maps panel `aria-label`s to a pinned flag; an empty object
`{}` is a valid "everything collapsed" layout and is never confused with "no
saved state".

During restore, a panel present in the save but missing from the shell's pinned
set is re-pinned through the More menu's owner API (`entries` /
`onPinnedChange`). "Collapse all panels" and "Expand all panels" write the
target layout first and then update the shell item by item, so closing or
restarting the client immediately afterwards does not lose the choice.

 On a fresh install with no saved state (or with an unreadable / corrupt
 `state.json`), the plugin computes a baseline from the shell's pinned rows
 minus the labels in `defaults.json` (built-in fallback: `记忆系统`), saves that
 baseline, then applies it. The file is read fresh on every `/state` request,
 so editing it changes the default for the next fresh install; existing saved
 layouts are restored verbatim. Pinning `记忆系统` back through More counts as
 a user gesture and is saved as your new layout.

 Some plugin panels mount later than the shell. A default-collapsed panel that
 mounts late, or any other unexpected extra that is absent from the saved
 layout, is folded back into More after the layout settles, without writing it
 to the saved state; only a real pointer or keyboard gesture (unpinning a row
 or re-pinning through More) saves a new layout.

## Screenshots / 截图

All shots are cropped to the sidebar only.

1. Manual collapse - hover a panel row and click its pin icon (tooltip "Unpin from left sidebar") to move that row into the More menu / 手动折叠——悬停面板行并点击右侧图钉（提示"从左侧栏取消固定"），即可把该行移入「更多」菜单：

![unpin a panel row](unpin-tooltip.png)

2. Collapsed sidebar - only New chat / Plugins / More remains / 折叠后左栏——只剩新会话 / 插件 / 更多：

![collapsed sidebar](sidebar-collapsed.png)

3. More menu - all folded panels plus the "Collapse all panels" / "Expand all panels" commands / 「更多」菜单——全部被折叠面板，以及「折叠全部面板」「展开全部面板」命令：

![more menu](more-menu.png)

4. Expanded sidebar - all panel rows restored by "Expand all panels" / 展开后左栏——点击「展开全部面板」后所有面板行恢复：

![expanded sidebar](sidebar-expanded.png)

## Known limits

- The "Plugins" row is a fixed shell entry (`FIXED_PANEL_ID`) and cannot be
  collapsed.
- The desktop client and the web client are separate instances and remember
  their own mode.
 - A click made while the initial restore is still running can be overridden by
   that restore; wait until the sidebar has settled before re-pinning a row.
- If a reinstall/upgrade still opens fully expanded after restart, check that
  `dsh.profile.bundles` in the active profile's `package.json` still contains
  `dsh-sidebar-collapse`; some install/update flows unpack the dependency but do
  not add the bundle back to the enabled list.

## Install

The npm name `dsh-sidebar-collapse` is taken by an unrelated, deprecated
package, so install from the bundle shipped in this repository instead:

1. Download `dsh-sidebar-collapse-1.0.2.zip` (or `.tgz`) from this repository.
2. Unpack it into a folder, e.g. `dsh-sidebar-collapse`.
3. Add that folder to your DSH profile (use the profile name of the client you
   run — `desktop` for the desktop client):

       dsh plugin --profile desktop add ./dsh-sidebar-collapse

   A `.tgz` works too: `dsh plugin --profile desktop add ./dsh-sidebar-collapse-1.0.2.tgz`

4. Restart (or reload plugins in) the client so the client module is mounted.
