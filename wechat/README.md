# 彩虹巴士 · 微信小游戏

使用微信小游戏的 JavaScript 和 Canvas 2D 运行环境。画面、触控、短震、音效、前后台和本机存档都在小游戏中处理。首版没有自有服务端、登录、广告、排行榜或付费道具。

## 导入与预览

在仓库根目录用 Node.js 20 或更新版本执行以下命令。游戏打包不依赖 npm 包。

```sh
node tools/build-wechat.cjs
node tests/wechat-package.cjs
node tests/wechat-traffic.cjs
```

把 **`output/wechat/RainbowShuttle`** 作为独立小游戏导入[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)。也可使用[微信小游戏开发者助手](https://marketplace.visualstudio.com/items?itemName=WeixinMiniGame.weixin-minigame-helper)打开这份输出。源文件夹 `wechat/` 只包含平台适配和美术资源，构建脚本会从仓库根目录加入相同版本的关卡、图案和规则。

初次构建默认填写游客标识。正式预览或上传需配置具有权限的小游戏 AppID。在导入时选择自己的小游戏，或在本机构建环境设置 `WECHAT_GAME_APPID`。再次构建会保留本地 AppID。需要游客包时使用 `node tools/build-wechat.cjs --guest`，这会将本机构建目录的 AppID 切回游客。保持密钥在工程和仓库之外，使用微信提供的本地权限配置。

## 玩法与真机检查

- 只点前排的车。第 1 关点前排第二列并松手，青绿色乘客会逐个走到车门。观察空座和送达数随实际落座更新。
- 发车、乘客落座、满座分别请求中、轻、重档 [wx.vibrateShort](https://developers.weixin.qq.com/minigame/dev/api/device/vibrate/wx.vibrateShort.html)。连续上车时合并相邻轻震。设备不支持分档时会尝试普通短震。模拟预览仅能检查事件，实际手感需在支持的手机上验证。
- 左上角暂停菜单可分别开关声音和触感、调整速度、查看指南和试震。点试震后立即松手，约 0.7 秒和 1.5 秒分别请求轻震与重震。在试震期间返回或切后台会取消未执行的反馈。
- 点击关卡号选关。第 6 关检查连车，第 8 关检查冰冻，第 10、20、50 关检查颜色锁、救援及剩余车位。
- 存档键为 `rainbow-shuttle.wx.1`。每次操作写入结算后的棋盘，最近八步可用于撤回。进程中断后读档会跳过未播完的动画。进度与网页版、其他设备分开保存，清理微信小游戏数据可能导致进度丢失。

## 测试和资源

- `tests/wechat-package.cjs` 核对离线包文件类型、接口清单、模块引用、音效文件和图集范围。
- `tests/wechat-traffic.cjs` 在确定性时钟下检查并发发车、连车占位、座位守恒、闸门和提示。先验证参考路线，再按当前机会选择车辆，允许玩家策略发生堵局。
- 已有 Playwright 和 Chrome 时，运行 `node tests/wechat-browser.cjs`。设置 `BROWSER=webkit` 可换用 WebKit。测试使用本地微信接口替身运行构建后的文件，截图与报告写入 `output/wechat/qa`，不会发起真实审核。
- `tools/wechat-assets.cjs` 仅供换图时执行。用项目自己的 SVG 和巴士渲染器生成图集，并合成四个短促操作音效。脚本需 Playwright 和 Chrome，日常构建直接使用仓库里的成品资源。

发布流程按微信[接入说明](https://developers.weixin.qq.com/minigame/introduction/guide/)和所绑定账号的条件办理。代码提交、开发版上传、审核通过和正式发布是不同步骤。
