// Pin the installer independently of the personal skill and its update manifest.
export function menuRequest(sha256){
  if(typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256))throw Error('请刷新安装页')
  return [
    '请在这台 Mac 安装并打开「一技之长」菜单栏应用。这一步只处理 ~/Applications/一技之长.app，不改助手、登录项或检查设置。允许从官网和 GitHub 下载。需要 Apple 芯片和 macOS 13 以上。',
    '在新的临时目录下载 https://yijizhichang.pages.dev/yiji/menu-install.sh ，核对 SHA-256 为 '+sha256+' 并检查脚本范围。符合后运行 /bin/sh menu-install.sh install。脚本会验证发布包并启动新装的应用，不需要装依赖。',
    '发现 v0.10.0 先告诉我将备份到哪里，得到明确同意并退出旧版后，才运行 /bin/sh menu-install.sh upgrade。同版保留，安装器会尝试打开它。不要降级、提权或绕过系统保护。被拦截或校验失败时停止并说明原因，给我网页版 https://yijizhichang.pages.dev/#today 。',
    '最后运行 /bin/sh menu-install.sh status。告诉我实测版本、是否运行、备份位置。说明左键点顶部「一技」看卡片，右键可开启自动检查软件更新和登录启动。'
  ].join('\n')
}
