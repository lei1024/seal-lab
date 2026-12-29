# 印 · Seal Lab

数字篆刻 / 宣纸工作台。把印石、朱砂、宣纸和毛笔放在同一张极简桌面上。所有操作在浏览器本地完成，无需账号、API Key 或后端服务。

**[在线体验 →](https://lei1024.github.io/seal-lab/)**

> 交互研究与独立实现，灵感来源：[Huozhi · Seal](https://huozhi.im/lab/seal)。本站并非原作者作品或官方版本；没有复制其源码、纹理、图像或字体文件。

## 实际界面

<p align="center">
  <img src="docs/desktop.png" width="68%" alt="宣纸与手写、落印实际界面" />
  <img src="docs/mobile.png" width="22%" alt="移动端圆形芙蓉石与米字格" />
</p>

## 操作

- 输入印文（1–8 字），或随机挑选一句。
- 点击印石直接落印；拖进宣纸可以精确放置；长按后上下移动、或鼠标滚轮调整印章尺寸。
- 方印、长印、圆印；阴刻（白文）、阳刻（朱文）；青田、田黄、鸡血、芙蓉四类石料。
- 宣纸、洒金红纸、米字格练习纸；直接在纸上写字，落笔、速度、压力和墨量影响笔触。
- 朱砂、墨条显示消耗，点击补充；双指下滑、N 键或「＋」换纸。
- 缩略图回看历史纸张，撤销 Ctrl/⌘+Z，下载 640×1600 PNG。作品保存在当前浏览器。

## 运行

```bash
python3 -m http.server 8080
```

访问 http://localhost:8080。HTML / CSS / ES modules / Canvas 2D，纯静态站点，无构建步骤。GitHub Pages 可直接发布根目录。第一访问需要加载完整小篆字体（约 21 MB，未对字体进行任何修改）；随后浏览器缓存。

## 实现

- `art.js`：确定性多尺度纸浆纤维、石料云纹、字形剪影、刻槽边缘光、朱砂落印、墨量衰减、速度感应曲线。
- `app.js`：独立作品状态、本地持久化、鼠标和触摸手势、印章尺寸、纸张历史、导出。
- `style.css`：响应式双列布局，移动端自动收缩，无第三方 UI 库。
- 支持常见简体输入，通过 OpenCC 字符字典映射到繁体的小篆字形；生僻、未收字会回退系统字体。它是艺术工具，不是古文字学权威转写系统，也不用于任何单位公章或法律效力证明。

## 许可与致谢

- 原创程序代码：由 lei1024 项目持有；第三方素材按下列各自许可。
- 「崇羲篆體」由王心怡、季旭昇制作，中研院小學堂释出。[官方授权与下载](https://xiaoxue.iis.sinica.edu.tw/chongxi/copyright.htm)：CC BY-ND 3.0 TW or later，遵循署名与禁止改作。所附 OTF 为原始未修改版本；镜像来源 [OpenSmallSealConverter](https://github.com/SEKY443/OpenSmallSealConverter/tree/main/public/fonts)，SHA 对照见 NOTICE。该字体不属于本站 MIT 许可。
- OpenCC 简繁字符字典 [BYVoid/OpenCC](https://github.com/BYVoid/OpenCC) Apache-2.0，见 assets/OpenCC-LICENSE.txt。
- 除以上明确授权材料外，全部可见表面（石、纸、墨、印迹）为程序实时生成。

## 验收记录

- 桌面 1440×900、手机 390×844 的 Chrome 隔离浏览器：布局、点击落印、拖印、书写、三种纸、四种石、三种印面、阴阳刻、自定义印文、补墨、撤销、浏览器持久化。
- 双指下滑创建新纸；PNG 导出实际得到 640×1600 文件。
- GitHub Pages 公开地址返回 HTTP 200，字体与脚本成功加载，并实际完成改字、点击和拖印。
