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

Collapsed sidebar (only New chat / Plugins / More) / 折叠后左栏（只剩新会话 / 插件 / 更多）：

![collapsed sidebar](sidebar-collapsed.png)

More menu with all folded panels + plugin commands / 「更多」菜单（含全部被折叠面板与插件命令）：

![more menu](more-menu.png)

Expanded sidebar / 展开后左栏：

![expanded sidebar](sidebar-expanded.png)

## Known limits

- The "Plugins" row is a fixed shell entry (`FIXED_PANEL_ID`) and cannot be
  collapsed.
- The desktop client and the web client are separate instances and remember
  their own mode.

## Install

    dsh plugin --profile desktop add dsh-sidebar-collapse

Restart (or reload plugins in) the client afterwards so the client module is
mounted.
