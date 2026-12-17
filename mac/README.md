# 一技之长 · Mac 菜单栏

双击本机构建的「一技之长.app」，点菜单栏「一技」看卡片。蓝点表示有尚未操作的卡片，点击演示、详细步骤、官方说明或「标为已读」即可消点。找不到 Skydive 时可选「没有入口，换一招」。右键菜单栏图标可退出。预览不安装插件、不设置登录启动、不修改个人规则，不需要录屏或辅助功能权限。

「更新设置」里的同步默认关闭，开启后每天首次使用时读取[官方更新流](https://learn.chatgpt.com/docs/changelog/rss.xml)。应用只用前台切换事件判断 ChatGPT 或 Codex 是否激活，不读窗口内容。筛选与回退见[来源说明](../docs/sources.md)。本地卡片与网页独立，已安装插件的快照不随之升级。

右键「一技」可单独开启软件自动检查，也可以立即检查。自动检查每天最多一次。软件检查只访问本项目 GitHub 最新公开正式版接口。遇到符合版本和附件要求的新版，菜单栏显示更新提示，点击可查看发布说明。下载后请先核对 Yiji-macOS.zip.sha256。此次不会自动下载、替换或重启程序。macOS 13 及以上，二进制适用于构建时的处理器架构。应用只有本机临时签名，未公证。若系统拦截，请用网页版或在可信源码上本地构建。

## 本地构建

在项目根目录使用安装好依赖的 Mac 和 Xcode 命令行工具。构建只针对本机架构，使用临时签名，未做公证。输出目录不能已经有同名应用。

```sh
node scripts/today.mjs
out=$(mktemp -d artifacts/today/preview-XXXXXXXX)
mac/build.sh artifacts/today/today.html "$out"
xcrun swiftc -swift-version 6 mac/Today.swift mac/SoftwareUpdates.swift mac/smoke.swift -o "$out/check"
"$out/check" "$out/一技之长.app/Contents/Resources/today.html"
```

验收脚本使用非持久 WebKit 数据，在检查程序路径后加 --live 可另测公开 RSS。先运行 npm run build，再运行 node scripts/verify-today.mjs 可用无状态 Chrome 测试次日推荐。网站可以从 #today 打开同款卡片。使用应用和阅读教程均不会启动 Skydive。
