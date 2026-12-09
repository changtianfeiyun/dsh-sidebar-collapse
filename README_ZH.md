# dsh-sidebar-collapse

把 DeepSeek Harness 左侧栏的面板行收进「更多」菜单，并让这个布局在每次启动后自动恢复。

## 它做什么

- 启动后自动把左侧栏的面板行（积分签到 / CAD 空间 / 记忆库 / 自动化任务 / 技能市场 / 团队 /
  镜像股票看板 / 备份工具 / 记忆系统 / MCP 市场 …）折叠进「更多」菜单，左栏只剩
  「新会话 / 插件 / 更多」。
- 在「更多」菜单里提供「折叠全部面板」「展开全部面板」两行，随时手动切换。
- 选择会写进本机 localStorage（`dsh-sidebar-collapse.mode`），下次启动沿用上次的模式。

## 原理

外壳把面板行放在 root 级 slot `sidebar.panellist`，「更多」菜单内容来自
`sidebar.panellist.actions`。后者向占用者提供 owner props
`{ entries, onOpen, onPinnedChange, onDismiss }`，其中 `onPinnedChange(id, false)`
就是官方把某一行移入「更多」的接口。本插件只占用这个公开 slot，不改外壳包体。

外壳自身把固定状态放在内存里（插件重载即复位），所以「自动恢复」由本插件在启动时
重新执行一次折叠完成。

## Screenshots / 截图

Collapsed sidebar (only New chat / Plugins / More) / 折叠后左栏（只剩新会话 / 插件 / 更多）：

![collapsed sidebar](sidebar-collapsed.png)

More menu with all folded panels + plugin commands / 「更多」菜单（含全部被折叠面板与插件命令）：

![more menu](more-menu.png)

Expanded sidebar / 展开后左栏：

![expanded sidebar](sidebar-expanded.png)

## 已知限制

- 「插件」一行是外壳的固定项（`FIXED_PANEL_ID`），无法取消固定。
- 桌面版与 Web 端是两个独立实例，各自记住自己的模式。

## 安装

    dsh plugin --profile desktop add dsh-sidebar-collapse

安装后需要重启（或重载插件）客户端使客户端模块生效。
