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
