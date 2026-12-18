# Kojoo Mail 桌面收件箱

**[下载 Windows 64 位便携版](https://github.com/tongyun11/kojoomail-desktop/releases/download/v0.4.0-desktop.1/Kojoo-Mail-Desktop-0.4.0.1-Windows-x64.zip)**　·　[全部版本与源码](https://github.com/tongyun11/kojoomail-desktop/releases)　·　[使用说明](桌面速览.md)

这是 tongyun11 于 2026-12-18 基于 [Eko 和贡献者的 Kojoo Mail 0.4.0](https://github.com/ekoouu/kojoomail/tree/dc766190f05369893ab775b7ba03d33bee955251) 制作的非官方 Windows 修改版。沿用 [GNU AGPL-3.0](LICENSE)，详见 [修改记录与署名](NOTICE.md)。

![桌面收件箱横条，使用模拟数据](docs/images/desktop-compact.png)

![展开后的邮箱卡片，使用模拟数据](docs/images/desktop-expanded.png)

## 换电脑或重装系统后

1. 使用有此私有仓库权限的 GitHub 账号登录，再点上方下载链接。文件名以 `Windows-x64.zip` 结尾。GitHub 自动提供的 Source code 压缩包用于开发。
2. 在 Windows x64 上把压缩包**全部解压**到可写的固定目录。保留 `portable` 和 `WebView2Loader.dll`，双击 `kojoomail.exe`。此版本未做代码签名，可在发布页核对 SHA-256。需要 Microsoft Edge WebView2 运行时。
3. 在桌面右上角单击「收件箱」，打开主窗口添加账号。QQ 邮箱需开启 IMAP 并使用授权码。Gmail 可在账号支持时使用应用专用密码。本构建未配置上游的 Google / Microsoft OAuth 客户端。
4. 程序包不含个人数据。重新登录可同步服务器上仍保留的邮件。重装前如要保留本地草稿、配置或仅存本机的内容，请从托盘退出后，将旧版 `data` 目录另行安全备份。恢复时先退出程序，保留原备份，再把它放到新程序旁。凭据需重新授权，切勿将数据目录提交到 GitHub。

## 桌面使用

- 点击横条展开，再点一次收起。图钉锁定位置，取消固定后按住横条拖动。挂件位于普通应用下方。
- 多账号共用主窗口的邮件库。可以筛选账号、读信、写信和回复。附件与完整排版请在「打开完整邮箱」中查看。
- 运行 `kojoomail.exe --classic` 可直接使用原版主窗口。修改版从本仓库的 Releases 手动更新。更新前退出程序，备份并保留原 `data` 目录。

## 源码和构建

[Windows 构建与测试](BUILD-WINDOWS.md) · [上游中文说明](README.upstream.md) · [上游英文说明](README.en.md) · [贡献指南](CONTRIBUTING.md) · [第三方声明](docs/third-party)

上游说明中的下载、服务和支持渠道由原项目维护。桌面挂件版本使用本页的下载入口。

