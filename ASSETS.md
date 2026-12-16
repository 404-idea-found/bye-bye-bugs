# 素材与运行依赖

- `assets/toys/` 和 `sounds/` 包含此项目制作的精灵图与程序合成音效。
- `assets/ui/` 和 `assets/world/` 包含当前游戏用到的 UI、场景图和生成的场景素材。用户提供的参考原件及本地对照材料保留在仓库之外。
- 手势识别使用随项目提供的 MediaPipe 运行时和模型。来源及许可见 [MediaPipe 说明](vendor/vision/NOTICE.md) 与 [Apache 2.0 许可文本](vendor/vision/LICENSE)。

这个仓库用于受邀共创。项目代码和美术尚未指定公开再分发许可。打算公开发布素材或引入新素材时，请先在 Issue 中记录来源和使用权限。

自定义角色照片只在玩家浏览器内处理和暂存，不属于仓库素材。该功能没有增加第三方运行依赖、远程模型或付费 API。

## Bye Bye Bugs

- `assets/ui/bye-bye-bugs-cover.webp`: cover supplied by team contributor Jacob for this game redesign, converted from the team's original PNG to WebP. The English ENTER GAME button is an interactive HTML overlay over the original tagline.
- The cockroach illustration reuses the team's Roach Patrol vector artwork. The new mosquito is drawn in the same cartoon style, using the team's cover as the visual reference.
- The existing MediaPipe hand-tracking runtime and model are unchanged. Camera processing stays in the browser.


## 背景音乐

- `sounds/flowerbed-fields.mp3` — Flowerbed Fields by Zane Little Music, CC0 1.0. Source https://opengameart.org/content/flowerbed-fields-loop . The original OGG was loudness-normalized and transcoded to 128 kbps MP3 for browser playback. License https://creativecommons.org/publicdomain/zero/1.0/ .

## 灭虫公司 · 连击与 DIY

- 六段英文播报由离线语音合成生成，使用 [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)（Apache-2.0）、预设 af_heart 和 [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx/releases) 工具。项目制作时调整了音高、速度、包络、动态和短回声，导出为 24 kHz 单声道 PCM WAV。游戏只分发成品音频，沿用项目素材使用范围。未使用商业游戏录音或模仿指定真人。
- 对应文件为 sounds/nice.wav、amazing.wav、fire.wav、unstoppable.wav、insane.wav、legendary.wav（均在 sounds 目录）。抓虫音效由 audio.js 程序合成。碎壳、翅膀、飞溅和连击动效由 feedback.js、play.css 绘制。
- DIY 复用已有虫子插图，在浏览器内裁剪并合成头像。新增的本地 BlazeFace 模型来源及许可见 [NOTICE](vendor/vision/NOTICE.md)。不上传原图、裁剪图或人脸数据，不写入存档与排行榜。刷新或恢复默认后清除当前设计。
