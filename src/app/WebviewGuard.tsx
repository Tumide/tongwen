import { useTranslate } from '../i18n/index.js'
import styles from './WebviewGuard.module.css'

/** 同文所需的最低 WebView 内核大版本（Capacitor 官方要求 Chrome/60+） */
const WEBVIEW_MIN_MAJOR = 60

/**
 * 从 UA 提取 WebView 内核大版本（如 Chrome/124 → 124）。
 * UA 无 Chrome/ 标记（极个别魔改内核）时返回 null，视为无法判定、不拦截，避免误杀。
 */
export const getWebviewMajorVersion = (): number | null => {
  const match = /Chrome\/(\d+)\./.exec(navigator.userAgent)
  return match ? Number(match[1]) : null
}

/** WebView 版本守卫：内核过旧时阻止进入应用，展示更新引导（避免白屏无从排查） */
export const WebviewGuard = ({ version }: { version: number }) => {
  const t = useTranslate()
  return (
    <div className={styles.gate}>
      <div className={styles.card}>
        <div className={styles.title}>{t('webviewGuardTitle')}</div>
        <div className={styles.body}>{t('webviewGuardBody', { version })}</div>
      </div>
    </div>
  )
}

/** 守卫判定：仅当能解析出版本且低于最低线时拦截 */
export const isWebviewTooOld = (): boolean => {
  const major = getWebviewMajorVersion()
  return major !== null && major < WEBVIEW_MIN_MAJOR
}
