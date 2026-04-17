# YouTube 视频筛选屏蔽器

一款 Chrome 扩展，通过**视频标题**或**频道名**关键词自动屏蔽 YouTube 推荐视频，告别算法反复推送你不想看的内容。

---

## 功能特性

- **标题关键词过滤** — 添加关键词后，标题包含任一关键词的视频将被自动屏蔽
- **频道关键词过滤** — 按频道名屏蔽，一劳永逸拦截某类频道的所有内容
- **两种屏蔽方式** — 支持"完全隐藏"或"模糊处理（悬停可见）"
- **匹配选项** — 可选区分大小写、仅匹配完整词
- **屏蔽统计** — 记录今日及累计屏蔽视频数量
- **配置导入/导出** — 关键词列表可导出为 JSON，方便备份或在多台设备间同步
- **一键开关** — Popup 顶部全局开关，随时暂停/恢复屏蔽

---

## 安装方法

> 尚未上架 Chrome Web Store，需手动加载。

1. 下载或克隆本仓库到本地
   ```bash
   git clone https://github.com/SRC214/Youtube-Video-Filter.git
   ```
2. 打开 Chrome，进入 `chrome://extensions/`
3. 右上角开启**开发者模式**
4. 点击**加载已解压的扩展程序**，选择本仓库根目录
5. 扩展图标出现在工具栏后即可使用

---

## 使用说明

1. 点击工具栏中的扩展图标打开 Popup
2. 在**标题关键词**或**频道关键词**标签页输入关键词并点击**添加**
3. 刷新或打开 YouTube，匹配的视频卡片将立即被屏蔽
4. 在**设置**标签页可调整匹配规则、屏蔽方式，或导出/导入配置

---

## 项目结构

```
├── manifest.json      # 扩展配置（Manifest V3）
├── background.js      # Service Worker
├── content.js         # 页面注入脚本，负责检测并屏蔽视频
├── content.css        # 屏蔽样式（隐藏/模糊）
├── popup.html         # Popup 页面结构
├── popup.js           # Popup 交互逻辑
├── popup.css          # Popup 样式
└── icons/             # 扩展图标
```

---

## 技术栈

- Chrome Extension Manifest V3
- Vanilla JavaScript（无框架依赖）
- Chrome Storage API

---

## License

MIT
