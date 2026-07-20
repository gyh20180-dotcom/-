# 横版跳跃闯关

这是一个可直接部署到静态托管平台的网页小游戏。

## 文件结构

- `index.html` - 页面入口
- `style.css` - 界面样式
- `game.js` - 游戏逻辑

## 本地运行

直接用浏览器打开 `index.html` 即可。

## 发布到 GitHub Pages

1. 把这三个文件提交到一个 GitHub 仓库。
2. 仓库根目录保持 `index.html`。
3. 到 GitHub 仓库的 `Settings` 里找到 `Pages`。
4. `Source` 选择 `Deploy from a branch`。
5. 分支选 `main`，目录选 `/root`。
6. 保存后等几分钟，GitHub 会给你一个线上地址。

## 注意点

- 音效需要用户先进行一次点击或按键，浏览器才允许播放。
- 如果你之后要加图片和音频资源，记得把路径写成相对路径。
- 建议先在手机和电脑上都测试一遍再正式发布。
