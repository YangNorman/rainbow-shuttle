# 彩虹巴士 · iPhone 测试工程

这个工程面向个人设备验证。它随包携带现有的关卡、动画和图片，不需要 Scripting，也不需要连接 GitHub Pages。App 使用自己的本地存档，不会读写微信或 Safari 的进度。网页和 App 都保留原先的选关功能。

## 在 Mac 上打开

1. 将整个 ZIP 解压，保留根目录里的游戏文件。用 Xcode 打开 `ios/RainbowShuttle.xcodeproj`，选择 RainbowShuttle 方案。工程面向 iOS 16 及以上的 iPhone，未配置任何个人团队。
2. 选择 iPhone 模拟器可检查界面和上车逻辑。模拟器不能判断手机马达的效果。
3. 若以后决定真机测试，在 Xcode 的 Settings → Accounts 中登录自己的 Apple 账户。选中工程的 RainbowShuttle 目标，在 Signing & Capabilities 中选择个人团队，保持自动签名。如果标识已占用，请改为自己独有的 Bundle Identifier。
4. 连接 iPhone，在设备上完成信任和开发者模式设置后，选中该手机并运行。个人免费团队的描述文件有效期为 7 天，过期后需重新构建安装。请勿把证书、密钥或账号信息提交到仓库。

参阅 [Apple 的账户说明](https://developer.apple.com/cn/help/account/basics/about-your-developer-account) 和 [真机运行指引](https://developer.apple.com/documentation/xcode/running-your-app-in-simulator-or-on-a-device)。

## 真机检查

打开「暂停 → 上车触感 → 试震一下」。回到第 1 关，点前排第 2 辆车。手离开屏幕后，第一名乘客到车门时应有轻触，座位数归零时应有一次较重的反馈。连续上车时会合并相邻请求。游戏声音可单独关闭。把上车触感关掉再撤回重试，确认乘客照常移动，手机不再收到游戏发出的触感请求。

## 工程边界

- SwiftUI 负责安全区域和窗口，WKWebView 只打开包内的 Web/index.html。原生入口只接收主页面发送的 `seat`、`full` 和 `test`。UIImpactFeedbackGenerator 分别产生轻度和中度触感请求，具体震感由机型和系统设置决定。
- 工程没有登录、支付、推送、广告和服务器接口。游戏文件由 Xcode 的复制阶段从项目根目录打包。原生模式不加载浏览器用的可选测试库。
- 模拟器检查只在 Debug、模拟器目标和显式验证参数同时满足时执行。它通过页面控件发车，检查暂停、满座、撤回、关闭触感和重新发车。记录中的 impact 表示执行了原生接口调用，无法证明真机产生了震感。
- 从 Git 仓库根目录运行 `python3 ios/package.py` 可重新生成自包含的 Xcode 源码 ZIP。未签名的真机构建仅供验证编译，不能直接安装到手机。
