# Windows x64 源码构建

发布基线为 `v0.4.0-desktop.2`，构建时使用 Node.js 24.22.3、Rust 1.100.1（x86_64-pc-windows-gnu）、MinGW-w64 的 gcc 和 strip。运行依赖 Microsoft Edge WebView2。以下命令在项目根目录的 PowerShell 运行，开始前将相应工具加入 PATH。使用全新源码目录，保留两个锁文件。

```powershell
npm.cmd ci
npm.cmd --prefix tests/e2e ci
npm.cmd test
npm.cmd run build
$env:CARGO_PROFILE_RELEASE_LTO="false"
$env:CARGO_PROFILE_RELEASE_OPT_LEVEL="0"
$env:CARGO_PROFILE_RELEASE_CODEGEN_UNITS="64"
$env:CARGO_PROFILE_RELEASE_STRIP="none"
$env:CARGO_ENCODED_RUSTFLAGS="--remap-path-prefix=$env:USERPROFILE=/builder"+[char]31+"--remap-path-prefix=$((Get-Location).Path)=/source"
cargo +stable-x86_64-pc-windows-gnu build --manifest-path src-tauri/Cargo.toml --release --locked --bin kojoomail --features tauri/custom-protocol
```

本次构建使用 GNU 工具链作为默认工具链。若用 rustup 以版本号安装，按实际名称替换上方工具链。未提供原作者的 OAuth 密钥。需要自行配置的开发者可查阅 [OAuth 配置说明](docs/oauth-setup.md)。

在空目录中放置构建输出的 kojoomail.exe 和 WebView2Loader.dll（默认来自 src-tauri/target/release，设置了 CARGO_TARGET_DIR 时使用该目录的 release 子目录），用 `strip.exe --strip-all kojoomail.exe` 去除符号。添加空文件 portable、LICENSE、NOTICE.md、桌面速览.md、docs/third-party 及 BUILD-WINDOWS.md。只打包这些文件，切勿用已登录的便携目录制作发行包。发布包不签名，编译环境和路径可能影响哈希。

## 验证

使用 Python 3.12，安装 Playwright 和 Pillow。运行 `python tests/capsule_smoke.py 路径\kojoomail.exe`。测试通过临时目录和模拟数据验证桌面行为，不连接真实邮箱。运行前设置 `$env:KOJOO_TEST_FOCUS="1"` 可在收起、固定、展开和编辑状态下验证激活与退回桌面的顺序。再设置 `$env:KOJOO_TEST_GLASS="1"` 可检查背景颜色、边缘、光标和三位数未读，需要桌面留出可见的空白区域。首次运行测试前先执行 npm ci。

依赖更新后可使用 Python 3.11 或更高版本运行 `python scripts/desktop-notices.py`，从构建环境的 npm 和 Cargo 缓存提取声明。字体及 WebView2 许可另行保留。
