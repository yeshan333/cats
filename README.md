# 猫咪品种博物馆 · Felis Museum

**[进入展厅](https://felis-museum.surge.sh/) · [3D 面部特写](https://felis-museum.surge.sh/?cat=maine-coon&mode=model&focus=face) · [12 秒转台](https://felis-museum.surge.sh/turntable.mp4) · [全部品种](https://felis-museum.surge.sh/?view=catalog) · [繁體中文](https://felis-museum.surge.sh/?lang=zh-TW) · [English](https://felis-museum.surge.sh/?lang=en) · [离线下载](https://github.com/yeshan333/cats/releases/latest)**

布偶和伯曼都有蓝眼睛，为什么一眼看上去又不一样？试试把[两张脸并排放大](https://felis-museum.surge.sh/?cat=ragdoll&view=compare&with=birman&focus=face)，先看额头与鼻梁之间的白色，再往下看爪子。

[![布偶猫的蓝眼、围脖和长尾，下面是可以横向翻阅的品种展签](docs/exhibit.webp)](https://felis-museum.surge.sh/)

本馆收录 **48 个品种、144 个观察点、11 个特征主题**。每只猫配有一幅 AI 展览肖像、一尊可转动的 3D 猫像和一张有出处的实拍照片。可以用简体中文、繁體中文或英文参观。收藏和语言偏好保存在本机。

## 从哪里开始看

| 想看什么 | 试一试 |
| --- | --- |
| [布偶猫的蓝眼睛](https://felis-museum.surge.sh/?cat=ragdoll&mode=model&focus=face) | 拖到侧面看角膜的弧度，再选一只英短，比较眼眶、脸颊和鼻梁。点「查看全身」回到展台。 |
| [缅因猫的耳尖](https://felis-museum.surge.sh/?cat=maine-coon&mode=model) | 拖动转台，点耳尖上的标记，选择「放大细看」。轻点猫身，它会慢慢眨眼。 |
| [孟加拉猫和埃及猫的斑纹](https://felis-museum.surge.sh/?cat=bengal&view=compare&with=egyptian-mau&focus=fur) | 同步切换全身、脸部和被毛。往下看两张实拍照片，再比较斑点的边缘和中心。 |
| [俄罗斯蓝猫和另外三种蓝灰猫](https://felis-museum.surge.sh/?cat=russian-blue&view=map&theme=blue) | 在特征图谱里点一只猫，让它移到中心，看看还有哪些特征能把它与别的品种联系起来。 |
| [中国狸花猫档案](https://felis-museum.surge.sh/?cat=li-hua&profile=1) | 从鱼骨纹看到历史记录。每份档案都能打开对应的参考资料和实拍来源。 |
| [五道识猫题](https://felis-museum.surge.sh/?view=quiz) | 看真实照片作答。每轮结束后，可以点开刚刚见过的猫复习。 |

[![布偶猫与伯曼猫的同步脸部特写](docs/compare.webp)](https://felis-museum.surge.sh/?cat=ragdoll&view=compare&with=birman&focus=face)

按 `⌘ K` 或 `Ctrl K` 搜索，试试「英短」「俄羅斯藍貓」「buou」或「Maine Coon」。在展厅按左右键换猫。聚焦 3D 展台后，方向键控制角度，`+` 和 `-` 缩放，`F` 切换面部特写，`0` 复位。手机上可双指缩放，点眼睛图标靠近猫脸。特写默认收起标记，可以用右侧的标注按钮打开。切换品种时保留面部视角。链接按钮会保留当前品种、视图、语言和特写模式。

## 近看三维猫像

试试在[英国短毛猫](https://felis-museum.surge.sh/?cat=british-shorthair&mode=model)的肖像和 3D 猫像间切换，再看[暹罗猫](https://felis-museum.surge.sh/?cat=siamese&mode=model)。英短的胸廓更圆，后腿从前爪两侧露出来。暹罗猫的前腿细长，肘下留有更多空隙。

[![英短、布偶、缅因、孟加拉豹猫和暹罗猫的肖像、两版全身预览与新版侧面](docs/figures.webp)](https://felis-museum.surge.sh/figures.webp)

[坐姿对照图](https://felis-museum.surge.sh/figures.webp)中间两列采用 1.1.1 和 1.1.2 的全身预览，画框一样大。把猫像与各自的肖像折算到相同高度，孟加拉豹猫的肩胸宽度从肖像的 81% 增至约 97%，布偶猫的后腿区域从 85% 增至 97%。这些数字只描述画面轮廓。

在[转台短片](https://felis-museum.surge.sh/turntable.mp4)中，布偶、缅因和孟加拉豹猫先转一圈，随后镜头移到眼睛。下面的[版本对照图](https://felis-museum.surge.sh/sculptures.webp)左列取自 1.0 的实际预览，其余三列由 1.1.2 的网格直接渲染。

[![四个品种的初版全身、新版全身、侧面与面部特写](docs/sculptures.webp)](https://felis-museum.surge.sh/?cat=bengal&mode=model)

[1.1.0 与 1.1.1 的侧脸对照](docs/profiles.webp)使用相同机位和同一张肖像，依次展示孟加拉豹猫的颊纹、缅因猫的颈毛、俄罗斯蓝猫的毛流，以及折耳和卷耳的轮廓。

### 模型怎样生成

[![缅因猫的程序化 3D 猫像与瓷质展台](docs/model.webp)](https://felis-museum.surge.sh/?cat=maine-coon&mode=model)

- **肖像**着重表现逆光下的毛边、胡须、眼神和被毛层次。点标记可以跳到对应局部，拖动放大镜继续看。原始提示词和逐品种描述保存在 [portraits.json](docs/portraits.json)。
- **形体**来自每只猫的[解剖标记](src/specimens.ts)。双眼的位置和鼻头共同确定面部纹理的方向与尺度。程序结合 11 套[头脸比例](src/proportions.ts)和每张肖像上的轮廓、耳尖、下颌、肘腕位置，生成[颅面、眼球、眼睑](src/skull.ts)与[耳廓](src/ears.ts)。[躯干](src/trunk.ts)把肩胸、前腿、臀部和脚趾融合为一张连续曲面，头、耳和尾巴可独立活动。
- **坐姿**还参考逐幅[测得的轮廓](data/contours.json)。两颊、胸廓和双侧后腿分别控制脸宽、前胸厚度和落座宽度。利用远侧前爪外露出的后腿估计坐姿角度，让头部转回肖像的视线方向。[镜头](src/display.ts)根据耳尖、毛束、尾巴和底座在一圈旋转中的投影范围取景。
- **被毛**沿曲面生长。[毛发生成器](src/sculpt.ts)按三角形面积分配毛根，用逐渐收细的毛束表现绒毛和针毛。头部和颈部共用一套[细绒毛纹理](src/down.ts)，眼角的条纹沿脸颊向后收窄。卷毛沿螺旋曲线生长，光泽跟着毛流变化。孟加拉豹猫的[玫瑰斑](src/rosettes.ts)沿身体表面分布。无毛猫单独计算肩颈和膝部褶皱。
- **还原范围**以每个品种的一幅 AI 肖像为依据。头部深度、背部斑纹和遮挡区域由程序推算，没有采集活体三维扫描数据。
- **实拍**来自不同摄影者，保留个体差异。协会对同一品种的名称、历史和毛长划分有时不同。肖像和雕像只呈现其中一个例子。特征图谱按外形组织，不能用于推断血缘。个体的健康和照护问题请咨询兽医。

[![蓝灰被毛主题的特征图谱](docs/atlas.webp)](https://felis-museum.surge.sh/?cat=russian-blue&view=map&theme=blue)

## 下载和 ThreeRT

浏览器使用 [Three.js](https://threejs.org/) 的 WebGPU 渲染器，支持 WebGL 2 回退。无法启用 3D 时显示静态猫像，肖像、图鉴、照片和测验仍可使用。桌面和客户端项目通过 [ThreeRT](https://threert.dev/) 的 hybrid 渲染器运行，支持硬件光线查询的设备可在展台上看到光追阴影。

在 ThreeRT 的 **Add from GitHub** 中粘贴 `https://github.com/yeshan333/cats`，或在已安装客户端的设备打开 `threert://github.com/yeshan333/cats`。客户端根据 [threert.json](threert.json) 读取[运行包清单](https://felis-museum.surge.sh/threert/v1/files.json)。详见 [ThreeRT 的项目格式](https://github.com/meshy-dev/ThreeRT/blob/bac447f4f013fa8500d1282de91352b04f37c230/docs/PROJECTS.md)。

| 1.1.2 | 用法 |
| --- | --- |
| [离线网页版](https://github.com/yeshan333/cats/releases/download/v1.1.2/FelisMuseum-web.zip) | 解压并打开 `index.html`。请保留旁边的脚本和素材目录。访问外部资料需要联网。 |
| [macOS 桌面开发版](https://github.com/yeshan333/cats/releases/download/v1.1.2/FelisMuseum-Desktop-macOS-arm64.zip) | Apple 芯片 Mac，保留完整目录，运行 `FelisMuseum-Desktop/threert-hybrid`。本地签名，未经 Apple 公证。 |
| [ThreeRT 运行包](https://github.com/yeshan333/cats/releases/download/v1.1.2/FelisMuseum-ThreeRT.zip) | 供支持 hybrid 的 ThreeRT 宿主使用，含 `files.json`、脚本、素材和许可声明。 |
| [SHA256SUMS](https://github.com/yeshan333/cats/releases/download/v1.1.2/SHA256SUMS) | 在三个压缩包的同一目录运行 `shasum -a 256 -c SHA256SUMS`。 |

## 本地开发

推荐 Node.js 24。仓库已包含可直接使用的 WebP 和字体，普通网页构建无需 ThreeRT SDK 或图片生成服务。

```sh
npm ci
npm run dev
```

打开 [本地展厅](http://127.0.0.1:4318/)。`npm run build` 重建 `dist/site/` 和 `dist/offline/`。需要发布 ThreeRT 运行包时，请用下方的 `npm run site`。

### 小红书小工具

运行 `npm ci` 后，在仓库根目录准备小红书的打包审计脚本。以下命令使用本版验证过的 `minitool-zip-builder` 1.11.1，需要 `curl`、`shasum`、`zip` 和 `unzip`。下载文件和解压目录仅保留在本地。

```sh
set -e
mkdir -p .codex/skills
skill=.codex/minitool-zip-builder-1.11.1.skill
curl -fsSL https://fe-static.xhscdn.com/minitool/20261117152455/minitool-zip-builder-1.11.1.skill -o "$skill"
echo "b9e7ba8265963ed19301084e3f73d3a26ba21dcec0cea9e4dc127abc2b928ed7  $skill" | shasum -a 256 -c -
unzip -oq "$skill" -d .codex/skills
npm run build:minitool
```

上传包为 `dist/FelisMuseum-minitool.zip`。构建会压缩图片、简化 3D 网格，并审计静态目录和最终 ZIP。收藏和语言偏好通过小工具缓存保存，缓存不可用时只在当前会话生效。分享按钮调用平台的小工具卡片分享。

用本机 Chrome 运行 `npm run test:minitool`。安装 Playwright WebKit 后可运行 `npm run test:minitool -- --webkit`。两项测试均解压实际 ZIP，在本地模拟容器接口。提交前请用同一份 ZIP 在创服平台模拟器和 Android、iOS 真机上复核，重点检查收藏恢复、全屏分享和 3D 显示。

### 更新内容

1. 在 [data](data) 下的 `breeds-*.json` 修改档案。双语字段按「简体中文|English」保存。调整 [collection.ts](src/collection.ts) 的主题和来源后，运行 `npm run locale` 更新繁体字形和拼音索引。
2. 更新肖像时，将透明 PNG 按品种标识命名，运行 `node scripts/gallery.mjs 原图目录 ragdoll`。一并核对[解剖标记和毛色采样区](src/specimens.ts)、[观察点](src/anchors.ts)、[提示词](docs/portraits.json)和实拍[署名表](data/credits.json)。调整肖像或眼睛、地面位置后，运行 `npm run contours` 重算轮廓。新增品种时也要同步更新馆藏编号、总数、主题与检索测试。
3. 更新轮廓或调整 [3D 参数](src/coats.ts) 后，使用本机 Chrome 运行 `npm run portraits` 重建静态预览。`npm run build && node scripts/screenshots.mjs` 从离线版重新截取本页的四张界面截图。
4. 用 `node scripts/portraits.mjs --preview --lids ragdoll bengal` 在 `.artifacts/poses/` 生成多角度和眨眼预览。执行 `npm run showcase` 重建对照图，需要本地有 `v1.0.0` 标签。用 `npm run showcase -- --figures` 对照 `v1.1.1` 和当前全身预览。用 `npm run showcase -- --profiles` 读取 `v1.1.0` 和 `v1.1.1` 的模型代码，重建历史侧脸对照。用 `npm run showcase -- --film` 生成 12 秒无声 MP4，需要支持 libx264 的 FFmpeg，可用 `FFMPEG` 指定路径。

### 验证

```sh
npm run verify
npx playwright-core install webkit
npm run test:webkit
npm run test:offline
npm run test:models
npm run test:models -- --mobile
```

`verify` 检查本地化、TypeScript、馆藏数据、图像透明通道、标注落点和 48 尊猫像的实际网格，然后构建并用 Chrome 操作展厅。使用系统 Chrome，或先用 `npx playwright-core install chromium` 安装 Chromium 并设置 `CHANNEL=chromium`。浏览器测试涵盖六种窗口宽度、图像缩放、旋转与复位、搜索、收藏、对比、历史记录、分享地址和测验。Chrome 还会模拟双指从特征标记和猫身同时起手的手势。HTTP 测试会延迟和中断单张贴图请求，检查换猫和失败恢复。浏览器测试均在无头模式运行。

`verify` 中的 [`test:silhouettes`](tests/silhouettes.mjs) 直接渲染 48 尊猫像，移去底座和投影，以眼线到地面的距离划分肩胸（26% 至 41%）、躯干（45% 至 62%）和后腿（64% 至 80.5%）。逐行求外轮廓宽度，在各区间取平均，再除以各自的全身高度。这样能分别检查体型和取景。输出中的 `frame` 比较猫在各自画框中所占的高度，页面上的实际比例还取决于视口大小。

`test:models` 在同一个渲染器中依次切换 48 个品种，检查全身、面部画面和标记点击位置。面部特写会检查暹罗猫的两只耳朵是否都绘制出来。每个全身画面都与 48 张独立预览进行匹配，检查最接近的参考图是否属于该品种。默认检查离线包，设置 `BASE_URL` 可检查线上站点。`--mobile` 使用 320 像素宽的模拟视口。

### 构建与发布

使用本次构建对应的 [ThreeRT SDK](https://github.com/meshy-dev/ThreeRT/tree/bac447f4f013fa8500d1282de91352b04f37c230)，也可把 `THREERT_ROOT` 指向已有的 SDK 源码目录。macOS 桌面构建还需 Rust 和 Xcode 命令行工具。

```sh
git clone https://github.com/meshy-dev/ThreeRT.git .tools/ThreeRT
git -C .tools/ThreeRT checkout bac447f4f013fa8500d1282de91352b04f37c230
npm --prefix .tools/ThreeRT ci
npm run threert -- check
npm run site
npm run release
npm run test:offscreen
```

- `npm run site` 重建网页和 ThreeRT 包，逐项校验文件大小与 SHA-256，并将运行包放到 `dist/site/threert/v1/`。
- `npm run release` 包含上一步，另在 macOS 构建桌面程序，输出 `dist/release/` 下的三个压缩包和校验表。
- `npm run test:offscreen` 用 ThreeRT 的 `--sequence` 离屏渲染三个分辨率，逐帧检查旋转、复位、面部特写、换猫和特征放大。它不创建窗口，覆盖原生 GPU 输出与脚本逻辑。单独的 `npm run test:native` 会打开桌面窗口，用于验证 WKWebView 覆盖层和交互桥接。
- 登录 Surge 后，维护者可运行 `npm run deploy` 部署本站，再运行 `npm run test:live` 逐文件核对线上响应。用 `BASE_URL=https://felis-museum.surge.sh/ npm run test:ui` 检查线上交互。发布新版本时同步更新 `threert.json` 的版本、构建号和下载链接。

## 出处和使用许可

- 档案按品种列出 [CFA](https://cfa.org/breeds/)、[TICA](https://tica.org/ticas-breeds/browse-all-breeds/) 等参考资料。欢迎在 [Issues](https://github.com/yeshan333/cats/issues) 附上品种名和可核对的资料提出勘误。
- 项目代码采用 [MIT](LICENSE)。[实拍照片](assets/photos) 来自 Wikimedia Commons，调整了尺寸并转换为 WebP。每张照片沿用其原许可，详见[作者、原图及许可](data/credits.json)和发布包内的 `NOTICE.txt`。
- 美国卷耳猫的 AI 肖像参考 Nickolas Titkov 的 [ACL Pointocurl Fiorentina.jpg](https://commons.wikimedia.org/wiki/File:ACL_Pointocurl_Fiorentina.jpg) 中的耳形。肖像、缩略图、三维毛色贴图和该猫的渲染图按 [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) 分享。
- [字体](assets/fonts) 为 Noto Serif SC、Fraunces 和 DM Sans 的子集，保留各自的 SIL Open Font License。
