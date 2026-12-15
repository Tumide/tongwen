/**
 * DeepSeek 官方导出链接导入（v1）：
 * - 用户从 DeepSeek App/网页导出后得到华为云 OBS 预签名下载链接（7 天有效）；
 * - OBS 不返回跨域许可头，浏览器里 JS 无法直接 fetch；
 *   - 原生环境（APK）：用 CapacitorHttp 原生桥下载（原生层无 CORS 限制）；
 *   - 网页环境：预留给服务器代理路径（/ds-proxy，当前未部署），暂不可用；
 * - 下载结果包装为 File 后交由既有历史归档导入流程（importHistory，含格式校验与覆盖确认）。
 */

import { CapacitorHttp, Capacitor } from '@capacitor/core'
import { translate } from '../../i18n/index.js'

const ALLOWED_HOST = 'deepseek-chat-history-exports-prod.obs.cn-east-3.myhuaweicloud.com'

/**
 * 演示构建专用额外放行（__DEMO_IMPORT__ 构建参数控制，默认 false）。
 * 仅宣传视频演示机使用：放行自建服务器上的演示导出包直链；
 * 分发版不含任何额外条目，导入链接仍只认官方导出域名。
 */
const EXTRA_ALLOWED: Array<{ protocol: string; hostname: string }> = __DEMO_IMPORT__
  ? [{ protocol: 'http:', hostname: '36.134.83.129' }]
  : []

/** 导入失败时抛出的统一错误，message 可直接展示给用户 */
export class DeepSeekImportError extends Error {}

/** 校验是否为 DeepSeek 官方导出域名的 HTTPS 链接（演示构建额外放行 EXTRA_ALLOWED） */
export const isValidDeepSeekExportUrl = (raw: string): boolean => {
  try {
    const url = new URL(raw.trim())
    if (url.protocol === 'https:' && url.hostname === ALLOWED_HOST) {
      return true
    }
    return EXTRA_ALLOWED.some(
      (item) => url.protocol === item.protocol && url.hostname === item.hostname
    )
  } catch {
    return false
  }
}

/** 从 Content-Disposition 提取文件名；解析失败回退到固定名 */
const fileNameFromDisposition = (header: string | null | undefined): string => {
  const match = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(header ?? '')
  const name = match?.[1]?.trim().replace(/"/g, '')
  return name ? decodeURIComponent(name) : 'deepseek_data.zip'
}

/** 原生环境：经 CapacitorHttp 原生桥下载（不受 CORS 限制） */
const nativeDownload = async (url: string): Promise<{ blob: Blob; disposition: string | null }> => {
  const response = await CapacitorHttp.get({
    url,
    responseType: 'arraybuffer',
    readTimeout: 120000,
    connectTimeout: 30000,
  })
  if (response.status === 404 || response.status === 410) {
    throw new DeepSeekImportError(translate('dsExportExpired'))
  }
  if (response.status !== 200) {
    throw new DeepSeekImportError(translate('dsDownloadFailedStatus', { status: response.status }))
  }
  // 实测（2026-11-20 真机）：CapacitorHttp responseType=arraybuffer 时 data 是 base64 字符串而非 ArrayBuffer，
  // 需按实际类型解码；zipHeader「PK」(0x50,0x4B) 用于最终校验。
  const data = response.data as ArrayBuffer | string
  let bytes: Uint8Array
  if (typeof data === 'string') {
    const binary = atob(data)
    bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
  } else {
    bytes = new Uint8Array(data)
  }
  if (bytes.byteLength < 1024 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new DeepSeekImportError(translate('dsInvalidExportPackage'))
  }
  const disposition =
    response.headers['Content-Disposition'] ?? response.headers['content-disposition']
  return { blob: new Blob([bytes], { type: 'application/zip' }), disposition }
}

/** 经同源代理下载（网页版预留路径） */
const proxiedDownload = async (url: string): Promise<{ blob: Blob; disposition: string | null }> => {
  let response: Response
  try {
    response = await fetch(`/ds-proxy?url=${encodeURIComponent(url)}`)
  } catch {
    throw new DeepSeekImportError(translate('settingsDeepseekImportFailed'))
  }
  if (response.status === 403) {
    throw new DeepSeekImportError(translate('dsLinkNotOfficial'))
  }
  if (response.status === 404 || response.status === 410) {
    throw new DeepSeekImportError(translate('dsExportExpired'))
  }
  if (!response.ok) {
    throw new DeepSeekImportError(translate('dsDownloadFailedStatus', { status: response.status }))
  }
  const blob = await response.blob()
  if (blob.size < 1024 || (blob.type && blob.type !== 'application/zip')) {
    throw new DeepSeekImportError(translate('dsInvalidExportPackage'))
  }
  return { blob, disposition: response.headers.get('Content-Disposition') }
}

/** 下载 DeepSeek 导出包并包装为 File；失败统一抛 DeepSeekImportError */
export const fetchDeepSeekExport = async (raw: string): Promise<File> => {
  const url = raw.trim()
  if (!isValidDeepSeekExportUrl(url)) {
    throw new DeepSeekImportError(translate('dsNotExportLink'))
  }
  if (!Capacitor.isNativePlatform()) {
    // 网页版：/ds-proxy 未部署前不可用；proxiedDownload 保留为后续启用点
    void proxiedDownload
    throw new DeepSeekImportError(translate('dsLinkImportAppOnly'))
  }
  const { blob, disposition } = await nativeDownload(url)
  return new File([blob], fileNameFromDisposition(disposition), { type: 'application/zip' })
}
