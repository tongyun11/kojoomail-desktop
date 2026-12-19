# Kojoo Mail 0.4.0 · Desktop 2

**非官方 Windows 修改版，由 tongyun11 于 2026-12-19 更新。** 本版未获原项目官方背书。

## 作者与来源

- 原项目为 [Kojoo Mail](https://github.com/ekoouu/kojoomail)，作者 Eko 及各位贡献者。原代码、名称、图标及其他素材的权利归各自权利人。原始声明保留在源码中。
- 基线为 [dc766190f05369893ab775b7ba03d33bee955251](https://github.com/ekoouu/kojoomail/commit/dc766190f05369893ab775b7ba03d33bee955251)。原始作者和逐次变更见 Git 历史。
- [与本便携包对应的完整源码和构建脚本](https://github.com/tongyun11/kojoomail-desktop/tree/v0.4.0-desktop.2) 同时收录在同一发布页的 Source code 中。可从公开的 [版本发布页](https://github.com/tongyun11/kojoomail-desktop/releases/tag/v0.4.0-desktop.2) 免费获取。

## Desktop 2 · 2026-12-19

- 挂件启动时保持在桌面层，点击激活时浮到普通窗口前方，切换到其他软件时退回桌面。图钉继续只锁定位置。
- 增加窗口层级、切换输入框和草稿保留测试，更新下载和迁移说明。

## Desktop 1 · 2026-12-18

- 在原客户端内新增共享邮件数据的桌面收件箱。默认只显示桌面横条，可点击展开、按账号筛选、阅读及快速写信和回复。保留完整邮箱入口与 `--classic` 启动方式。
- 增加桌面层级、拖动、固定位置、边界适配、透明磨砂、圆角、未读指示和输入光标样式。加入使用虚构邮件的独立测试及预览。
- 按上游分发说明移除官方更新地址与签名公钥。关闭官方自动更新，在「关于」页标识修改版。此包没有上游的 OAuth 客户端凭据。未加入挂件自动翻译或离线翻译模型。

## 许可与免责

程序和本次修改沿用 GNU Affero General Public License 第 3 版（AGPL-3.0）。见随附的 [LICENSE](LICENSE)，原文件中已有的后续版本授权继续保留。在许可允许的范围内可使用、修改及再分发。本软件按现状提供，在适用法律允许的范围内不附带任何担保。

如果另行分享本程序，请保留原作者、修改日期、许可和免责说明，向接收者提供与二进制对应的完整源码和构建材料。向其他人分发时请一并提供源码，或提供他们实际能访问的对应源码下载入口。完整条款以 LICENSE 为准。

## 第三方组件

- Microsoft Corporation 的 WebView2Loader.dll 1.0.3800.47 随包提供，见 [许可](docs/third-party/WebView2-LICENSE.txt) 和 [声明](docs/third-party/WebView2-NOTICE.txt)。
- Instrument Serif 字体由 The Instrument Serif Project Authors 提供，见 [SIL Open Font License](docs/third-party/Instrument-Serif-OFL.txt)。
- 依赖保留各自许可。见[依赖来源与可获取的声明](docs/third-party/Dependency-Notices.txt) 和源码中的 package-lock.json、src-tauri/Cargo.lock。
