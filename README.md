# dsh-sidebar-collapse

Fold the DeepSeek Harness left sidebar panel rows into the More menu, and restore
that layout on every launch.

## What it does

- On start-up it collapses every sidebar panel row (check-in, CAD space, memory
  library, scheduled tasks, skill market, teams, stock board, backup tools,
  memory system, MCP market, ...) into the More menu, leaving only
  "New chat / Plugins / More" in the sidebar.
- The More menu gains two rows, "Collapse all panels" and "Expand all panels",
  so the layout can be switched at any time.
- The choice is stored in the local `dsh-sidebar-collapse.mode` key and reused on
  the next launch.

## How it works

The shell renders panel rows from the root-scoped `sidebar.panellist` slot and the
More menu from `sidebar.panellist.actions`. The latter hands its occupants the
owner props `{ entries, onOpen, onPinnedChange, onDismiss }`; `onPinnedChange(id,
false)` is the public way to move a row into the More menu. This plugin only
occupies that public slot - the shell package is untouched.

The shell keeps its pin state in memory only, so the plugin re-applies the
collapse once per launch.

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

## Install

The npm name `dsh-sidebar-collapse` is taken by an unrelated, deprecated
package, so install from the bundle shipped in this repository instead:

1. Download `dsh-sidebar-collapse-1.0.0.zip` (or `.tgz`) from this repository.
2. Unpack it into a folder, e.g. `dsh-sidebar-collapse`.
3. Add that folder to your DSH profile (use the profile name of the client you
   run — `desktop` for the desktop client):

       dsh plugin --profile desktop add ./dsh-sidebar-collapse

   A `.tgz` works too: `dsh plugin --profile desktop add ./dsh-sidebar-collapse-1.0.0.tgz`

4. Restart (or reload plugins in) the client so the client module is mounted.
