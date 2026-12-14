# POP & SLAP!

保留原插画首页，点击 Play 后选择 Squishy Friends 或 Roach Patrol。可爱主题使用原有精灵；小强主题使用卡通角色与白瓷砖背景。每个主题都可以在游戏内选择自由解压或 60 秒挑战。

首页的 Camera 和游戏顶部的 Enable camera · Pinch to play可启用手势。用拇指和食指捏合，也可以用鼠标点击、触屏轻点或聚焦角色后按 Enter。自由解压显示捏掉的数量，60 秒挑战显示倒计时、得分和连击。

[在线试玩](https://pop-and-slap-toy-arcade.dorislamsept.chatgpt.site/) · [共创指南](CONTRIBUTING.md) · [素材与依赖说明](ASSETS.md)

## 本地启动

需要 Python 3 和 Node.js 20 或更新版本。游戏所需的浏览器依赖已经随仓库提供，无需安装 npm 包。

```sh
npm run dev
```

开发服务器也支持 `npm run dev -- --host 127.0.0.1 --port 3000`。

打开 [http://127.0.0.1:4173](http://127.0.0.1:4173)。摄像头手势需要 HTTPS 或本机地址，并由玩家主动授权。视频帧在浏览器里处理。鼠标、触屏和键盘可直接玩。

```sh
npm test
npm run build
npm run preview
```

从源码更新后，先退出开发服务器再运行 `npm run preview`。两个命令默认使用同一个端口。生产构建输出到 `dist/`。

## 从哪里开始改

| 想改什么 | 对应文件 |
| --- | --- |
| 精灵速度、轮换、计分和爆开效果 | `game.js` |
| 捏合判定和摄像头推理 | `camera.js`、`camera-worker.js` |
| 手势骨架和准星 | `hand-overlay.js` |
| 角色、背景、界面和布局 | `toys.js`、`assets/`、`index.html`、`arcade.css` |
| 音效 | `audio.js`、`sounds/` |

测试包含手势回放与游戏逻辑。实体摄像头、手机摄像头权限和不同光线下的体验适合提供实测反馈。浏览器检查脚本在 `qa/`，可用本机安装的 Playwright 运行。

## 自定义角色与隐私

角色选择页支持 JPG、PNG 和 WebP（最大 12 MB）。照片会在当前浏览器标签页里完成裁剪、自动去背景和白描边贴纸生成，不会上传服务器，也不会写入仓库或持久保存；刷新页面后需要重新选择。自动去背景使用零依赖的边缘颜色分割，适合主体居中、背景较简单的照片。复杂背景或主体贴边时可调整抠图强度，或关闭自动抠图，使用手动缩放和平移的圆角裁剪贴纸。
