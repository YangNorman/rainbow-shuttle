// 彩虹巴士 · 单机休闲益智游戏。Canvas 2D 绘制乘客和车站，关卡与进度保存在本机。
'use strict';
// The first created canvas is the screen in the WeChat Mini Game runtime.
const start = require('./station.js');
start(wx, requestAnimationFrame);
