# Tongwen (同文)

English | [简体中文](README.zh-CN.md)

An AI chat app built on [DeepSeek's open-source chat-demo](https://github.com/deepseek-ai/chat-demo) (MIT): a web app that connects directly to the API from the browser, plus a Capacitor Android shell for native packaging. BYOK (Bring Your Own Key) — your API key is entered by you, stored locally, and never touches any third-party server.

> This project is a fork of chat-demo with substantial enhancements. The original MIT copyright notice is preserved in [LICENSE](LICENSE).

## Enhancements over upstream

- **Persona card system**: create, edit, import/export character cards, bind per conversation, quick switching from the sidebar
- **EULA gate on startup** (EulaGate) and WebView security guard (WebviewGuard)
- **Balance panel** (BalanceModal)
- **Custom chat backgrounds** (chatbg)
- **DeepSeek history import** (deepseekImport)
- **Factory reset** (factoryReset) and enhanced backup/restore
- **Native Android packaging**: Capacitor + Gradle with a complete release-signing workflow
- Numerous UI theme, layout, and i18n improvements

## Upstream features retained

- Multiple conversations with automatic titles, renaming, and deletion; edit prompts, regenerate replies, and switch between message branches.
- Streaming replies, deep thinking, smart search, link reading, and source citations.
- Upload, paste, or drag-and-drop attachments; voice input and read-aloud replies.
- Markdown, syntax highlighting, KaTeX math, and Mermaid diagrams.
- Simplified Chinese and English, light and dark themes, mobile layouts, and history import/export.

## Running (web)

Install Node.js 22.12+ and pnpm, then run:

```sh
git clone https://github.com/Tumide/tongwen.git
cd tongwen
pnpm install
pnpm dev    # http://localhost:8090
```

To build the static site:

```sh
pnpm build
```

The output is written to `dist/`. The APK packaging uses the BYOK direct-connect variant:

```sh
NODE_ENV=production npx rspack build -c rspack.config.apk.ts
```

## Android packaging

Requires JDK 21 and the Android SDK:

```sh
npx cap copy android     # sync web assets into the Android project
cd android
./gradlew assembleDebug              # debug build, no signing needed
./gradlew assembleRelease            # release build, requires signing config
```

### Signing config (prepare your own, not committed)

Fill in `android/keystore.properties`:

```properties
storeFile=/absolute/path/to/your.jks
storePassword=your_password
keyAlias=your_alias
keyPassword=your_password
```

## Data and privacy

API keys and settings live in WebView localStorage; conversations and attachments live in IndexedDB — all local. No telemetry, no reporting, no built-in proxy; traffic goes directly to api.deepseek.com.

## License

[MIT](LICENSE). Based on [deepseek-ai/chat-demo](https://github.com/deepseek-ai/chat-demo); the original copyright notice is preserved. Modifications are copyright this project's author.
