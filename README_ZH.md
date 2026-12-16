# dsh-sidebar-collapse

把 DeepSeek Harness 左侧栏的面板行收进「更多」菜单，并让这个布局在每次启动后自动恢复。

## 它做什么

- 启动后自动把左侧栏的面板行（积分签到 / CAD 空间 / 记忆库 / 自动化任务 / 技能市场 / 团队 /
  镜像股票看板 / 备份工具 / 记忆系统 / MCP 市场 …）折叠进「更多」菜单，左栏只剩
  「新会话 / 插件 / 更多」。
- 在「更多」菜单里提供「折叠全部面板」「展开全部面板」两行，随时手动切换。
- 折叠/展开和手动取消固定后的布局立即保存到 DSH 数据目录
  `storages/dsh-sidebar-collapse/data/state.json`（由插件的 host 路由读写），不依赖
  外壳的内存状态或 localStorage；下次启动（包括整机重启/客户端重新加载）自动恢复。

## 原理

外壳把面板行放在 root 级 slot `sidebar.panellist`，「更多」菜单内容来自
`sidebar.panellist.actions`。后者向占用者提供 owner props
`{ entries, onOpen, onPinnedChange, onDismiss }`，其中 `onPinnedChange(id, false)`
就是官方把某一行移入「更多」的接口。本插件只占用这个公开 slot，不改外壳包体。

外壳自身把固定状态放在内存里（整个客户端重启即复位为全部展开），所以「自动恢复」由本插件在启动时
重新执行一次折叠完成。保存的是一个按面板 `aria-label` 记录的固定列表；空的 `{}` 也是有效存档
（表示全部折叠），不会被当作“没有存档”而用当前全展开布局覆盖。

恢复过程中若发现存档里有面板当前未固定，插件会通过「更多」菜单的 `entries` /
`onPinnedChange` 接口把它重新固定；`折叠全部面板` / `展开全部面板` 会先写入目标布局，
再逐项更新外壳，所以即使操作后立刻关闭或重启也不会丢。

有些插件（例如记忆系统）的面板比外壳启动得晚，恢复结束时它才挂载并默认处于固定状态。
插件会把这类未在存档中、却自行出现的行自动折回「更多」，不会把截图当时的多余行写回存档；
只有真实的鼠标/键盘操作（点击取消固定或在「更多」中重新固定）才会触发新的保存。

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
- 若升级/重装后重启没有自动折叠，请确认当前 profile 的 `package.json` 里
  `dsh.profile.bundles` 仍包含 `dsh-sidebar-collapse`；有些安装/更新流程只解压依赖，不会
  自动把 bundle 加回启用列表。

## 安装

npm 上的 `dsh-sidebar-collapse` 名字已被一个无关的废弃插件占用，请从本仓库提供的安装包安装：

1. 从本仓库下载 `dsh-sidebar-collapse-1.0.0.zip`（或 `.tgz`）。
2. 解压到一个文件夹，例如 `dsh-sidebar-collapse`。
3. 把该文件夹加入你的 DSH profile（profile 名称按你实际使用的客户端填写，桌面客户端通常是 `desktop`）：

       dsh plugin --profile desktop add ./dsh-sidebar-collapse

   也可以直接装 `.tgz`：`dsh plugin --profile desktop add ./dsh-sidebar-collapse-1.0.0.tgz`

4. 安装后重启（或重载插件）客户端使客户端模块生效。
