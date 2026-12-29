# 猫咪品种博物馆 · Felis Museum

**[进入展厅](https://felis-museum.surge.sh/) · [全部品种](https://felis-museum.surge.sh/?view=catalog) · [繁體中文](https://felis-museum.surge.sh/?lang=zh-TW) · [English](https://felis-museum.surge.sh/?lang=en) · [离线下载](https://github.com/yeshan333/cats/releases/latest)**

布偶和伯曼都有蓝眼睛，为什么一眼看上去又不一样？试试把[两张脸并排放大](https://felis-museum.surge.sh/?cat=ragdoll&view=compare&with=birman&focus=face)，先看额头与鼻梁之间的白色，再往下看爪子。

[![布偶猫的蓝眼、围脖和长尾，下面是可以横向翻阅的品种展签](docs/exhibit.webp)](https://felis-museum.surge.sh/)

本馆收录 **48 个品种、144 个观察点、11 个特征主题**。每只猫配有一幅 AI 展览肖像、一尊可转动的 3D 猫像和一张有出处的实拍照片。可以用简体中文、繁體中文或英文参观。收藏和语言偏好保存在本机。

## 从哪里开始看

| 想看什么 | 试一试 |
| --- | --- |
| [缅因猫的耳尖](https://felis-museum.surge.sh/?cat=maine-coon&mode=model) | 拖动转台，点耳尖上的标记，选择「放大细看」。轻点猫身，它会慢慢眨眼。 |
| [孟加拉猫和埃及猫的斑纹](https://felis-museum.surge.sh/?cat=bengal&view=compare&with=egyptian-mau&focus=fur) | 同步切换全身、脸部和被毛。往下看两张实拍照片，再比较斑点的边缘和中心。 |
| [俄罗斯蓝猫和另外三种蓝灰猫](https://felis-museum.surge.sh/?cat=russian-blue&view=map&theme=blue) | 在特征图谱里点一只猫，让它移到中心，看看还有哪些特征能把它与别的品种联系起来。 |
| [中国狸花猫档案](https://felis-museum.surge.sh/?cat=li-hua&profile=1) | 从鱼骨纹看到历史记录。每份档案都能打开对应的参考资料和实拍来源。 |
| [五道识猫题](https://felis-museum.surge.sh/?view=quiz) | 看真实照片作答。每轮结束后，可以点开刚刚见过的猫复习。 |

[![布偶猫与伯曼猫的同步脸部特写](docs/compare.webp)](https://felis-museum.surge.sh/?cat=ragdoll&view=compare&with=birman&focus=face)

按 `⌘ K` 或 `Ctrl K` 搜索，试试「英短」「俄羅斯藍貓」「buou」或「Maine Coon」。在展厅按左右键换猫。聚焦 3D 展台后，方向键控制角度，`+` 和 `-` 缩放，`0` 复位。手机上可双指缩放。链接按钮会保留当前品种、视图、语言和对比特写。

## 看清一根毛

[![缅因猫的程序化 3D 猫像与瓷质展台](docs/model.webp)](https://felis-museum.surge.sh/?cat=maine-coon&mode=model)

- **肖像**着重表现逆光下的毛边、胡须、眼神和被毛层次。点标记可以跳到对应局部，拖动放大镜继续看。原始提示词和逐品种描述保存在 [portraits.json](docs/portraits.json)。
- **3D 猫像**采用艺术化比例。[形体](src/anatomy.ts)决定头脸、耳形、四肢和尾巴，[毛色](src/pigment.ts)决定重点色、虎斑或玫瑰斑。[毛发生成器](src/sculpt.ts)沿三角面分布绒毛，给较长的针毛增加弯曲和收尖，再让尾巴底部的毛贴合瓷台。切换角度时可以看到轮廓、光泽和遮挡一同变化。
- **实拍**来自不同摄影者，保留个体差异。协会对同一品种的名称、历史和毛长划分有时不同。肖像和雕像只呈现其中一个例子。特征图谱按外形组织，不能用于推断血缘。个体的健康和照护问题请咨询兽医。

[![蓝灰被毛主题的特征图谱](docs/atlas.webp)](https://felis-museum.surge.sh/?cat=russian-blue&view=map&theme=blue)

## 下载和 ThreeRT

浏览器使用 [Three.js](https://threejs.org/) 的 WebGPU 渲染器，支持 WebGL 2 回退。无法启用 3D 时显示静态猫像，肖像、图鉴、照片和测验仍可使用。桌面和客户端项目通过 [ThreeRT](https://threert.dev/) 的 hybrid 渲染器运行，支持硬件光线查询的设备可在展台上看到光追阴影。

在 ThreeRT 的 **Add from GitHub** 中粘贴 `https://github.com/yeshan333/cats`，或在已安装客户端的设备打开 `threert://github.com/yeshan333/cats`。客户端根据 [threert.json](threert.json) 读取[运行包清单](https://felis-museum.surge.sh/threert/v1/files.json)。详见 [ThreeRT 的项目格式](https://github.com/meshy-dev/ThreeRT/blob/bac447f4f013fa8500d1282de91352b04f37c230/docs/PROJECTS.md)。

| 1.0.0 | 用法 |
| --- | --- |
| [离线网页版](https://github.com/yeshan333/cats/releases/download/v1.0.0/FelisMuseum-web.zip) | 解压并打开 `index.html`。请保留旁边的脚本和素材目录。访问外部资料需要联网。 |
| [macOS 桌面开发版](https://github.com/yeshan333/cats/releases/download/v1.0.0/FelisMuseum-Desktop-macOS-arm64.zip) | Apple 芯片 Mac，保留完整目录，运行 `FelisMuseum-Desktop/threert-hybrid`。本地签名，未经 Apple 公证。 |
| [ThreeRT 运行包](https://github.com/yeshan333/cats/releases/download/v1.0.0/FelisMuseum-ThreeRT.zip) | 供支持 hybrid 的 ThreeRT 宿主使用，含 `files.json`、脚本、素材和许可声明。 |
| [SHA256SUMS](https://github.com/yeshan333/cats/releases/download/v1.0.0/SHA256SUMS) | 在三个压缩包的同一目录运行 `shasum -a 256 -c SHA256SUMS`。 |

## 本地开发

推荐 Node.js 24。仓库已包含可直接使用的 WebP 和字体，普通网页构建无需 ThreeRT SDK 或图片生成服务。

```sh
npm ci
npm run dev
```

打开 [本地展厅](http://127.0.0.1:4318/)。`npm run build` 重建 `dist/site/` 和 `dist/offline/`。需要发布 ThreeRT 运行包时，请用下方的 `npm run site`。

### 更新内容

1. 在 [data](data) 下的 `breeds-*.json` 修改档案。双语字段按「简体中文|English」保存。调整 [collection.ts](src/collection.ts) 的主题和来源后，运行 `npm run locale` 更新繁体字形和拼音索引。
2. 更新肖像时，将透明 PNG 按品种标识命名，运行 `node scripts/gallery.mjs 原图目录 ragdoll`。一并核对 [标记位置](src/anchors.ts)、[提示词](docs/portraits.json)和实拍[署名表](data/credits.json)。新增品种时也要同步更新馆藏编号、总数、主题与检索测试。
3. 调整 [3D 参数](src/coats.ts) 后，使用本机 Chrome 运行 `npm run portraits` 重建静态预览。`npm run build && node scripts/screenshots.mjs` 从离线版重新截取本页的四张画面。

### 验证

```sh
npm run verify
npx playwright-core install webkit
npm run test:webkit
npm run test:offline
```

`verify` 检查本地化、TypeScript、馆藏数据、图像透明通道、标注落点和 48 尊猫像的实际网格，然后构建并用 Chrome 操作展厅。使用系统 Chrome，或先用 `npx playwright-core install chromium` 安装 Chromium 并设置 `CHANNEL=chromium`。浏览器测试涵盖六种窗口宽度、图像缩放、旋转与复位、搜索、收藏、对比、历史记录、分享地址和测验。Chrome 还会模拟双指从特征标记和猫身同时起手的手势。

### 构建与发布

使用本次构建对应的 [ThreeRT SDK](https://github.com/meshy-dev/ThreeRT/tree/bac447f4f013fa8500d1282de91352b04f37c230)，也可把 `THREERT_ROOT` 指向已有的 SDK 源码目录。macOS 桌面构建还需 Rust 和 Xcode 命令行工具。

```sh
git clone https://github.com/meshy-dev/ThreeRT.git .tools/ThreeRT
git -C .tools/ThreeRT checkout bac447f4f013fa8500d1282de91352b04f37c230
npm --prefix .tools/ThreeRT ci
npm run threert -- check
npm run site
npm run release
npm run test:native
```

- `npm run site` 重建网页和 ThreeRT 包，逐项校验文件大小与 SHA-256，并将运行包放到 `dist/site/threert/v1/`。
- `npm run release` 包含上一步，另在 macOS 构建桌面程序，输出 `dist/release/` 下的三个压缩包和校验表。`npm run test:native` 在隔离副本中操作桌面窗口的真实界面，发布文件保持原样。
- 登录 Surge 后，维护者可运行 `npm run deploy` 部署本站，再运行 `npm run test:live` 逐文件核对线上响应。用 `BASE_URL=https://felis-museum.surge.sh/ npm run test:ui` 检查线上交互。发布新版本时同步更新 `threert.json` 的版本、构建号和下载链接。

## 出处和使用许可

- 档案按品种列出 [CFA](https://cfa.org/breeds/)、[TICA](https://tica.org/ticas-breeds/browse-all-breeds/) 等参考资料。欢迎在 [Issues](https://github.com/yeshan333/cats/issues) 附上品种名和可核对的资料提出勘误。
- 项目代码采用 [MIT](LICENSE)。[实拍照片](assets/photos) 来自 Wikimedia Commons，调整了尺寸并转换为 WebP。每张照片沿用其原许可，详见[作者、原图及许可](data/credits.json)和发布包内的 `NOTICE.txt`。
- 美国卷耳猫的 AI 肖像及缩略图参考 Nickolas Titkov 的 [ACL Pointocurl Fiorentina.jpg](https://commons.wikimedia.org/wiki/File:ACL_Pointocurl_Fiorentina.jpg) 中的耳形，按 [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) 分享。
- [字体](assets/fonts) 为 Noto Serif SC、Fraunces 和 DM Sans 的子集，保留各自的 SIL Open Font License。
