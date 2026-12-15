import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { App } from './app/App.js'
import { EulaGate } from './app/EulaGate.js'
import { isWebviewTooOld, WebviewGuard, getWebviewMajorVersion } from './app/WebviewGuard.js'
import { setupTheme } from './app/theme.js'
import { ensureKatex } from './services/markdown/katex.js'
import { isEulaAccepted } from './services/chat/eula.js'
import './app/theme.css'
import './app/global.css'

ensureKatex()
setupTheme()

// 首次启动先展示协议（滚动到底并同意后才能进入应用）
const Root = () => {
  const [gate, setGate] = useState(!isEulaAccepted())
  // WebView 版本守卫：内核过旧直接阻断并给更新引导，先于协议门
  if (isWebviewTooOld()) {
    return <WebviewGuard version={getWebviewMajorVersion() ?? 0} />
  }
  return gate ? <EulaGate onAccept={() => setGate(false)} /> : <App />
}

createRoot(document.getElementById('root') as HTMLElement).render(<Root />)
