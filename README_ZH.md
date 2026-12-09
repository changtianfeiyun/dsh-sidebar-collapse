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

以下截图仅裁取左侧栏。

1. 手动折叠——悬停某个面板行，点击右侧图钉（提示"从左侧栏取消固定"），即可把该行移入「更多」菜单：

![取消固定面板行](unpin-tooltip.png)

2. 折叠后左栏——只剩新会话 / 插件 / 更多：

![折叠后左栏](sidebar-collapsed.png)

3. 「更多」菜单——含全部被折叠面板，以及「折叠全部面板」「展开全部面板」命令：

![更多菜单](more-menu.png)

4. 展开后左栏——点击「展开全部面板」后所有面板行恢复：

![展开后左栏](sidebar-expanded.png)

## 已知限制

- 「插件」一行是外壳的固定项（`FIXED_PANEL_ID`），无法取消固定。
- 桌面版与 Web 端是两个独立实例，各自记住自己的模式。

## 安装

npm 上的 `dsh-sidebar-collapse` 名字已被一个无关的废弃插件占用，请从本仓库提供的安装包安装：

1. 从本仓库下载 `dsh-sidebar-collapse-1.0.0.zip`（或 `.tgz`）。
2. 解压到一个文件夹，例如 `dsh-sidebar-collapse`。
3. 把该文件夹加入你的 DSH profile（profile 名称按你实际使用的客户端填写，桌面客户端通常是 `desktop`）：

       dsh plugin --profile desktop add ./dsh-sidebar-collapse

   也可以直接装 `.tgz`：`dsh plugin --profile desktop add ./dsh-sidebar-collapse-1.0.0.tgz`

4. 安装后重启（或重载插件）客户端使客户端模块生效。
