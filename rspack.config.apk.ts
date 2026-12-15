import { defineConfig } from '@rspack/cli'
import { createConfig } from './rspack.config.ts'

/**
 * APK 构建变体：官方 API 直连（BYOK 模式，用户自填官方 Key）。
 * - 官方地址 + 官方 Anthropic 端点 /anthropic/v1（client.ts 按 origin 自动区分）；
 * - 官方模型名 deepseek-flash（demo 原生模型，支持深度思考与图片输入）；
 * - 产物写入同一 dist，cap sync 后由 gradle 打包；云端网页版继续用 rspack.config.ts（网关同源版）。
 */
export default defineConfig(
  createConfig({
    apiOrigin: 'https://api.deepseek.com',
    chatModel: 'deepseek-flash',
  }),
)
