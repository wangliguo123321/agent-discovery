# 一技之长 · Mac 菜单栏

[打开网页版](https://yijizhichang.pages.dev/#today) · [下载正式版](https://github.com/wangliguo123321/agent-discovery/releases/latest)

## 让助手安装

1. 在 Apple 芯片、macOS 13 或以上的 Mac 打开[开始使用](https://yijizhichang.pages.dev/#start)，点击「复制菜单栏安装请求」，粘贴到本机 Codex 或 Antigravity 对话里发送。想同时接入助手技能，改用下方的「一起安装 Mac 菜单栏」选项。
2. 助手用系统自带工具核对脚本、下载包、应用标识、版本和签名，再打开应用。同版不重复安装。发现 v0.10.0 会请你确认，退出旧版后再备份、升级。旧版备份保留在个人主目录下单独的隐藏文件夹，助手会给出路径。
3. 在屏幕顶部点「一技」看卡片，右键可开启自动检查和登录启动。新装默认关闭。应用未经 Apple 公证。系统或公司策略不允许打开时，可[直接看今日卡片](https://yijizhichang.pages.dev/#today)。

## 手动安装或从 v0.10 升级

发行包适用于 Apple 芯片，需 macOS 13 及以上。右键「一技」退出旧版并备份应用。下载 Yiji-macOS.zip 和 Yiji-macOS.zip.sha256，在下载目录执行 `shasum -a 256 -c Yiji-macOS.zip.sha256`。确认 OK 后解压，将「一技之长.app」放进个人应用程序目录 `~/Applications`，双击打开。旧版仅能提示下载，所以这一次需手动更换。应用只有临时签名，未经 Apple 公证，若系统拦截请用网页版或在可信源码上构建。

- 左键「一技」看今日卡片。蓝点表示未读。点「更新设置」可开启[官方新功能检查](https://learn.chatgpt.com/docs/changelog/rss.xml)。每天首次使用时同步，筛选见[来源说明](../docs/sources.md)。应用只判断 ChatGPT 和 Codex 是否切到前台，不读取聊天或屏幕。
- 卡片失去焦点、切换到其他应用或点击外部时自动收起。看演示、打开设置或返回时卡片会保留。更新确认框出现时，切换应用不会替你做决定。选「稍后」后可以继续看卡片，点到外面仍能收起。
- 仅在卡片显示期间监听其他应用的鼠标按下事件，忽略点击内容和坐标。收起即移除监听，不监听键盘。
- 右键「一技」可勾选「登录时自动启动」。如果系统需要批准，按菜单提示打开登录项。关闭后下次登录不再启动。
- 右键勾选「自动检查 GitHub 软件更新」。程序运行时 Sparkle 通常每 24 小时检查一次，也可随时右键「检查软件更新」。新安装默认关闭。旧版已开启时保留设置。
- 菜单栏出现「新版本」时，点开卡片，选择「安装 v… 并重启一技之长」。应用会再次核对版本，从 GitHub 下载，验签后替换自身并重启。如果发行版本变化，需要重新确认。若目录需要管理员权限，macOS 可能另外要求授权。公司电脑遵循组织政策。
- 安装后右键核对版本。若检查失败，可以稍后重试。要回退，请退出应用，再恢复之前的备份。个人技能、插件、已读状态独立于应用包。

## 开发和发布

使用 Mac、Xcode 命令行工具及项目 Node 依赖。构建脚本获取 [Sparkle 2.11.0 官方二进制](https://github.com/sparkle-project/Sparkle/releases/tag/2.11.0)，校验固定的 SHA-256 后在临时目录解压。发行包保留框架的许可证。CI 无需签名私钥。

```sh
node scripts/today.mjs
out=$(mktemp -d artifacts/today/preview-XXXXXXXX)
mac/build.sh artifacts/today/today.html "$out"
app="$out/一技之长.app"
frameworks="$PWD/$app/Contents/Frameworks"
xcrun swiftc -swift-version 6 -F "$frameworks" -framework Sparkle -Xlinker -rpath -Xlinker "$frameworks" mac/Today.swift mac/PopoverWatch.swift mac/SoftwareUpdates.swift mac/smoke.swift -o "$out/check"
"$out/check" "$app/Contents/Resources/today.html"
```

验收脚本使用非持久 WebKit 数据，可加 `--live` 测试公开 RSS。软件更新测试用独立的测试应用标识、临时密钥和回环地址，保持相同的更新逻辑。先签名测试版 ZIP 和 appcast，在较旧的测试版本中检查，确认未同意时只取清单。点一次安装，确认新进程、版本号、已读状态和检查开关。另测 ZIP 或清单损坏、两次检查之间版本变化和网络失败。不得用产品密钥签测试版本。

验收收起行为时，先在卡片内试用演示、设置和返回，再切到其他应用，确认外部按钮生效且卡片只关闭一次。另在卡片上方出现更新提示时切走，回来选「稍后」，检查卡片仍可操作、下一次外点可收起。自动化工具读取窗口时可能重新唤起应用，测试副本可对照 `NSPopover.didCloseNotification` 和 `didShowNotification` 判断关窗顺序。脚本注入的外点回调只验证处理逻辑，点击不抢焦点的面板需单独实测。

正式发布遵循[发版规则](../docs/release-policy.md)。将标签构建的六个原件放入独立目录。核对仓库、标签、提交和制品摘要后，在维护者 Mac 上运行以下命令，参数是该目录的路径。

```sh
python3 mac/appcast.py /path/to/verified-tag-artifacts
```

脚本使用 [Sparkle 签名工具](https://sparkle-project.org/documentation/publishing/)，钥匙串账户为 `app.agent-discovery.daily.sparkle`。只有公钥放在 `SparklePublicKey.txt`。签名覆盖原始 ZIP 和绑定应用标识的完整清单。发布前单独保管密钥恢复方案，不要将私钥放入仓库、CI、发布目录或日志。密钥丢失时停止更新发布，重新分发经过审核且内置新公钥的初始版。

把签好的 `appcast.xml` 与六个原件一同发布为 Latest，清单签名后不要再编辑。应用从 [Latest 清单](https://github.com/wangliguo123321/agent-discovery/releases/latest/download/appcast.xml) 检查，安装包必须指向同一仓库的固定版本。程序禁用无人确认安装、系统配置上报和安装器包，下载后在解压前校验签名。涉及签名、更新源或权限的改动需单独复核。
