import { defineConfig } from '@rspack/cli'
import { createConfig } from './rspack.config.ts'

/**
 * APK 演示构建变体（仅限演示机安装，不作分发）：
 * 在官方直连 APK 的基础上打开 __DEMO_IMPORT__——「从 DeepSeek 导入（粘贴链接）」
 * 的白名单额外放行 http://36.134.83.129:8088/tongwen-demo.zip（宣传视频演示包直链）。
 * 分发版继续用 rspack.config.apk.ts 构建，不含此白名单；两变体 versionCode 相同，
 * 演示机后续重装标准版可直接覆盖，无版本降级问题。
 */
export default defineConfig(
  createConfig({
    apiOrigin: 'https://api.deepseek.com',
    chatModel: 'deepseek-flash',
    demoImport: true,
  }),
)
