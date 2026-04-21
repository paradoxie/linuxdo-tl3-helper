# LINUX DO TL3 Helper

[![CI](https://github.com/paradoxie/linuxdo-tl3-helper/actions/workflows/ci.yml/badge.svg)](https://github.com/paradoxie/linuxdo-tl3-helper/actions/workflows/ci.yml)

一个帮助你追踪 [linux.do](https://linux.do) 信任级别 3 (TL3) 进度的 Chrome 浏览器扩展。

## ✨ 功能特性

- 从 `connect.linux.do` 同步你的 TL3 进度快照
- 支持页面加载后自动同步
- 数据本地存储在 `chrome.storage.local`，不上传任何信息
- 在 `linux.do` 顶部导航栏嵌入紧凑的 TL3 状态指示器
- 点击指示器展开下拉面板，查看详细进度
- 点击面板外部区域自动收起
- 标红未达标的硬性指标，一目了然
- 数据过期提醒，提示你重新同步
- 支持在弹窗中开关自动同步和 widget 显示

## 📖 使用方法

1. 在任意 `linux.do` 页面打开扩展弹窗
2. 点击「前往同步」，会打开 `connect.linux.do`
3. 进入 TL3 进度页面
4. 等待自动同步，或点击「从当前页面同步」
5. 回到 `linux.do`，顶栏会出现 TL3 状态指示器
6. 点击指示器查看详情；点击外部区域关闭面板

### 状态指示

| 指示器 | 含义 |
|--------|------|
| `TL3 ✓` (绿色) | 已满足所有 TL3 硬性要求 |
| `TL3 ✗2` (黄色) | 还有 2 项未达标 |
| `TL3` (灰色) | 还没有同步数据 |

## 🔒 隐私说明

- 所有数据保留在浏览器本地
- 不会向任何外部服务上传账号数据
- 仅请求 `storage` 和 `tabs` 权限，以及 `linux.do` 和 `connect.linux.do` 的访问权限

## 📦 安装方式

### 开发者模式加载

1. 打开 `chrome://extensions`
2. 开启「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择本项目根目录
5. 修改代码后重新加载扩展即可

## 🛠 开发

```bash
npm install
npm run verify
```

### 可用脚本

| 命令 | 说明 |
|------|------|
| `npm test` | 运行自动化测试套件 |
| `npm run check` | 语法检查源文件 |
| `npm run verify` | 同时运行语法检查和测试 |
| `npm run package` | 打包为 `dist/linuxdo-tl3-helper-v0.4.0.zip` |

### CI

GitHub Actions 在每次 push 和 PR 时自动在 Node 22 上运行 `npm run verify`。push 到 `main` 分支时还会自动打包 zip 并上传为 artifact。

## 📋 发版流程

1. 更新 `manifest.json` 和 `package.json` 中的版本号
2. 运行 `npm run verify` 确保测试通过
3. 运行 `npm run package` 打包
4. 参照 [手动测试清单](docs/manual-smoke-checklist.md)
5. 更新 [CHANGELOG.md](CHANGELOG.md)
6. 在 GitHub 创建 Release，附上 `dist/` 中的 zip 文件

## 📝 更新日志

### v0.4.0

- 将 widget 从右下角浮窗迁移至站点顶部导航栏
- 收起态显示紧凑的状态指示按钮
- 点击展开下拉详情面板
- 点击面板外部自动收起
- 无 header 时自动降级为固定定位
- 新增 GitHub Actions CI 工作流

### v0.3.0

- 新增弹窗设置：自动同步和 widget 显示开关
- 新增数据过期提醒
- 新增页面加载后自动同步
- 新增 CI 自动化和手动测试清单

### v0.2.0

- 强化 TL3 页面解析，支持推断和历史快照兼容
- 用安全的 DOM 渲染替代 `innerHTML`
- 新增扩展图标的活跃/非活跃状态切换
- 扩展自动化测试覆盖范围

## ⚠️ 已知限制

- 扩展显示的是最近一次同步快照，不是实时服务器状态
- 如果 `connect.linux.do` 大幅修改 TL3 页面的 DOM 结构，解析器可能需要更新

## 📄 License

MIT
