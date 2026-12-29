# 彩虹巴士 · Rainbow Shuttle

[直接游玩](https://yangnorman.github.io/rainbow-shuttle/) · [直接试用松手上车](https://yangnorman.github.io/rainbow-shuttle/?boarding=hold) · [手机触感设置](https://yangnorman.github.io/rainbow-shuttle/#haptics) · [跳到彩虹第 114 关](https://yangnorman.github.io/rainbow-shuttle/?level=114)

一个手机和电脑都能玩的像素接客小游戏。猫咪站长、巴士、背景和乘客图案由本项目的 SVG、像素阵列和 Canvas 绘制。无需登录，没有广告。触感测试所用的开源库随游戏一起提供。

## 微信小游戏工程

[小游戏工程说明](wechat/README.md) · [离线构建脚本](tools/build-wechat.cjs)

在仓库根目录运行 `node tools/build-wechat.cjs`，将生成的 `output/wechat/RainbowShuttle` 作为小游戏项目导入。微信版提供独立触感开关及上车试震，进度保存在当前设备。上方的在线游玩入口仍是网页版。

## 怎么玩

1. 只能点击每列最前方的巴士。后排仅供预览，问号车升到前排时才揭晓。车顶数字随乘客上车逐个减少。
2. 同色乘客沿上下左右相连的空格走到底边上车，不能穿过其他乘客。清出新通道后，站里的同色巴士会分批接人。有几辆同色车一起等候时，新到的乘客轮流上车。普通车坐满就走。
3. 五个车位都满了且无人能上车，或前排没有可发的车时，就会堵车。每关可以免费解锁第六个车位，也可用一次救援拆开连车、解冻前排并把最多三辆未满的车送回队尾。送走全部乘客即可过关。
4. 点击灯泡看建议，点击关卡号选关。暂停菜单可以切换两倍速。最后几辆车进入冲刺时仍由你点车。数字键 1 到 5 选择可见列，H 提示，Z 撤回，Esc 暂停或返回。

### 连车和冰块

- [第 6 关](https://yangnorman.github.io/rainbow-shuttle/?level=6)首次出现连车。金色杆连着的两辆车必须都到前排，点任意一辆就会一起进站。连线伸往队尾时，点前车可以看见搭档前面还挡着几辆车。
- 留出两个相邻空位。两辆车分别接客，打勾的车会关门等待，直到搭档也坐满再一起离开。撤回一次会将两辆车一起放回。
- [第 8 关](https://yangnorman.github.io/rainbow-shuttle/?level=8)首次出现冻车。冰块数字按从排队区发出的车辆数倒数，连车一次减二。冰块碎开后才显示座位数。部分关卡有两块同列、同时解冻的冰。

### 颜色锁

网页版从[第 10 关](https://yangnorman.github.io/rainbow-shuttle/?level=10)起增加原创颜色锁，逢 5 或 12 的倍数关卡出现。接够锁牌上指定颜色的人数，上面的乘客才会下来。锁牌数字按实际到车门的人数倒数。点击锁牌可看当前目标。

### 乘客上车触感

在暂停菜单开关触感。支持 [Vibration API](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate) 的触屏设备会在乘客到达车门时尝试轻震，满座稍重。密集上车时自动合并。声音和触感可以分别关闭。设备和系统设置会影响实际效果。

iPhone 微信内可直接打开原网址。默认使用「轻点发车」，依靠 [WebKit 系统开关](https://webkit.org/blog/15865/webkit-features-in-safari-18-0/)提供点按反馈，力度由系统决定。乘客落座时会有短音和局部回弹。可以在暂停菜单打开触感设置，也能直接[进入网页测试](https://yangnorman.github.io/rainbow-shuttle/?v=7#haptics)。

- 「测试自动上车轻震」使用普通按钮，全程静音。松手约 0.7 秒和 1.5 秒时，页面会依次亮起两个标记并尝试轻震。只按手感选择结果。选项保存在当前浏览器中，测试不会改变游戏存档。
- 仅 ① 震时，前排乘客会在巴士进站途中开始走。发车后 960 毫秒内首位乘客抵达时尝试一次轻震。路径太长或乘客被挡住时，仍按实际走到车门的时间上车。② 有震时保留普通步速，在上车时分批尝试轻震。两种模式都不会提前扣座位。
- 都没震时，保留点按轻触，无需重测。可以[直接试用松手上车](https://yangnorman.github.io/rainbow-shuttle/?boarding=hold)。这个入口沿用当前关卡，只在本次打开时试用手势。若之前关了「巴士触感」，可自行开启或保持关闭。想以后也用，可以到暂停菜单的触感设置里选「按住再松手」。
- 上一批动画结束后，按住能接到乘客的前排车。看到绿色「松手上车」提示后抬手，首位乘客随这次操作上车。其余乘客自动跟上。手机能否在松手时震动取决于系统。轻点仍可立即发车，开启减少动态效果时没有停在车门前等候的动作。
- iOS Safari [没有通用振动接口](https://caniuse.com/vibration)，较新的 [WebKit 要求真实用户操作](https://github.com/WebKit/WebKit/commit/fc1ef83)。网页无法判断马达是否真的响应。[微信普通网页的 JS-SDK](https://developers.weixin.qq.com/doc/service/guide/h5/jssdk.html) 未提供 [小游戏的振动接口](https://developers.weixin.qq.com/minigame/dev/api/device/vibrate/wx.vibrateShort.html)。只有运行环境实际暴露 `wx.vibrateShort` 时才会调用它。
- 可选的网页测试使用 [WebHaptics 0.0.6](https://www.npmjs.com/package/web-haptics/v/0.0.6)，遵循 [MIT 许可](vendor/web-haptics/LICENSE)。两个浏览器模块仅将 .mjs 扩展名和对应导入路径改为 .js，以兼容静态服务器。没有开启音频调试，不向外部服务器提交测试结果。
- 可选的 [iPhone 原生触感版](https://yangnorman.github.io/rainbow-shuttle/iphone/)通过 Scripting 打开同一游戏页。它与微信内的网页各自存档。

  - [脚本源码](iphone/host/index.tsx)只允许原游戏入口和三种固定事件，不读取账户或剪贴板信息。网页与宿主通过 [WebViewController](https://scriptingapp.github.io/zh/guide/Device%20Capabilities/WebViewController) 传递消息。
  - 执行 `python iphone/package.py` 可从两份源码生成并校验导入包。手机上可用暂停菜单里的「试震一下」检查实际效果。

### 每关道具

| 道具 | 用法 |
| --- | --- |
| 消除 | 点选画面中的一种颜色，送走全部该色乘客和车辆 |
| 刷新 | 重排待发车队，拆开排队中的连车并解除冰冻 |
| 移出 | 选一辆候车，已接乘客留在车上。连车拆开，满座成员离开，其余回队尾 |
| 升级 | 选前排车或已到前排的整组连车，忽略冰冻和乘客阻挡，直接接满。仍需对应的空车位 |

过关获得一颗星，未使用救援再得一颗。全程使用五个普通车位且未使用任何道具可得三星。进度、最近的撤回记录和声音设置只保存在当前浏览器中。清除网站数据会清除存档。打开指定关卡链接会切换当前关卡。

## 关卡生成

前 60 关各有一幅主题图。之后每 60 关重新排列主题，并按关号变化天空、地形、装饰、配色、朝向和车道。第 114 关保留彩虹独角兽主题。没有预设最后一关。同一版本里相同关号可重玩，主题和部分组合会重复。旧版已开局的关卡保留之前的车队，重玩或换关后使用新版生成规则。

生成器先模拟整条可行路线。部分车必须留在站内，等后面的车带走挡路的乘客。车辆分配到各车道时保留列内发车顺序。第 4 关开始有问号车。第 6 关开始会尝试连接相邻列的两辆车，每次连接都要检查五个车位能否走通。第 9 关起还会比较不同的排队方式。前 60 关保留调试后的开局种子。不同图案的难度会有起伏。

| 关卡 | 参考路线最多候客车辆 | 提示次数 | 撤回次数 |
| --- | --- | --- | --- |
| 1 | 0 | 6 | 8 |
| 2–3 | 1 | 4 | 6 |
| 4–5 | 2 | 3 | 5 |
| 6–8 | 3 | 3 | 5 |
| 9–18 | 2，逢 5 的倍数为 3 | 3 | 4 |
| 19–36 | 3，逢 5 的倍数为 4 | 2 | 4 |
| 37–72 | 3 | 2 | 3 |
| 73–150 | 4 | 1 | 3 |
| 151 起 | 4 | 1 | 2 |

车位压力按一轮接客后仍占车位的车辆统计，含等候搭档的满座车。偏离参考路线后，提示根据当前可接人数给出局部建议，无法保证能挽回堵局。

## 运行和验证

本地调试使用 HTTP，以便浏览器加载可选触感模块。在此目录运行 `python -m http.server 48519 --bind 127.0.0.1`，访问 `http://127.0.0.1:48519/`。

- `node tests/rules.cjs 5000` 检查关卡可解性、车位、人数守恒、救援、道具和提示。另含三个高关号。
- `node tests/coupling.cjs` 检查连车、同色分流、解冻及旧存档转换。`node tests/calibrate.cjs` 用独立的随机样本筛选可供试玩的候选开局，只输出统计和关卡种子。
- `node tests/pressure.cjs 24` 不使用提示或发车顺序，前 210 关每关模拟 24 局，另对第 10、20、50 关各模拟 96 局。按当前可接人数能否坐满、是否有乘客可接、随机平局依次选车。结果用于版本间比较，不能当作玩家通关率。
- `node tests/haptics.cjs` 检查能力识别、暂停、节流和开关。在装有 TypeScript 的环境中，`node tests/iphone-host.cjs` 编译检查脚本并用替身验证触感映射。Playwright 环境下 `node tests/feedback.cjs`、`node tests/boarding.cjs` 和 `node tests/interaction.cjs` 可在独立浏览器核验上车时间、连车、冰块、后排、颜色锁和屏幕布局。设置 `BROWSER=webkit` 可选 WebKit。测试替身无法验证真机马达。
- `node tests/iphone-web.cjs` 在 Chrome 触摸环境或 WebKit 指针环境中测试长按等候、松手、提前结束、单次发车、试震选择与刷新保留。可以加站点 URL。测试只记录浏览器事件。
- `node tests/difficulty.cjs` 比较各阶段参考路线的候车量和模拟通关率。每关用八次优先坐满、其次接到部分乘客、再随机打破平局的策略，另跑三次随机发车。两种模拟均不使用道具、提示、撤回或第六个车位。模拟结果仅用于比较难度。
- 在有 Chrome 和 Playwright 的开发环境里，启动上述本地服务后运行 `node tests/browser.cjs`。也可以传入站点 URL 测试已发布版本。测试截图写在 `output/playwright/`。测试先以正常动画检查后排触控、暂停和并发接客，再以减少动态效果模式按程序给出的参考走法检查前六关。它只做功能检查，不用于评估难度。
- GitHub Pages 从 `main` 分支根目录发布，无须编译。
