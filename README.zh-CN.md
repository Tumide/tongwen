# 同文 (Tongwen)

[English](README.md) | 简体中文

一款基于 [DeepSeek 官方开源 chat-demo](https://github.com/deepseek-ai/chat-demo)（MIT）改造的 AI 聊天应用：Web 版浏览器直连 API，另附 Capacitor 安卓壳打包方案。BYOK（Bring Your Own Key）模式——API Key 由用户自行填写、仅存本地，不经手任何第三方服务器。

> 本项目为 chat-demo 的 fork，在原版基础上做了大量增强。原版 MIT 版权声明见 [LICENSE](LICENSE)。

## 在原版之上新增 / 增强

- **人设卡系统**：创建、编辑、导入/导出角色卡，按会话绑定，侧栏快速切换
- **EULA 启动门控**（EulaGate）与 WebView 安全防护（WebviewGuard）
- **余额查询面板**（BalanceModal）
- **聊天背景自定义**（chatbg）
- **DeepSeek 历史记录导入**（deepseekImport）
- **出厂重置**（factoryReset）与备份恢复增强
- **Android 原生打包**：Capacitor + Gradle，release 签名构建流程完备
- 界面主题、布局、国际化文案多处改进

## 保留的原版能力

- 多会话、自动标题、重命名与删除；编辑提问、重新生成和切换消息分支。
- 流式回答、深度思考、智能搜索、链接阅读与来源引用；支持停止和符合条件的继续生成。
- 附件上传、粘贴与拖拽，语音输入和回复朗读。
- Markdown、代码高亮、KaTeX 公式和 Mermaid 图表。
- 简体中文与英文、浅色与深色主题、移动端布局、历史导入导出。

## 运行（Web 版）

准备 Node.js 22.12+ 和 pnpm：

```sh
git clone https://github.com/Tumide/tongwen.git
cd tongwen
pnpm install
pnpm dev    # http://localhost:8090
```

生成静态产物：

```sh
pnpm build
```

产物位于 `dist/`。APK 打包用的是 BYOK 直连变体：

```sh
NODE_ENV=production npx rspack build -c rspack.config.apk.ts
```

## Android 打包

依赖 JDK 21 与 Android SDK：

```sh
npx cap copy android     # 将前端产物同步进 Android 工程
cd android
./gradlew assembleDebug              # debug 包，无需签名
./gradlew assembleRelease            # release 包，需要签名配置
```

### 签名配置（自行准备，不入库）

在 `android/keystore.properties` 中填写：

```properties
storeFile=/absolute/path/to/your.jks
storePassword=your_password
keyAlias=your_alias
keyPassword=your_password
```

## 数据

API Key 和设置保存在浏览器 WebView 的 localStorage，会话及附件原件保存在 IndexedDB，全部本地存储。无遥测、无上报、无内置中转，流量直达 api.deepseek.com。

## 许可证

[MIT](LICENSE)。基于 [deepseek-ai/chat-demo](https://github.com/deepseek-ai/chat-demo) 修改，保留原版权声明；修改部分版权归本项目作者所有。
