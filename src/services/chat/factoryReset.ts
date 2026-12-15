/**
 * 恢复出厂设置：把应用变回「刚安装好」的状态。
 * 清空范围：localStorage（API Key、设置、人设卡、聊天背景、用量统计等全部键）、
 * sessionStorage、全部 IndexedDB（会话、附件、草稿等）。
 * 调用方负责完成警告与二次确认；确认前必须提醒用户先导出备份，数据清空后不可恢复。
 */
const KNOWN_DBS = ['chat-demo']

export const factoryReset = async (): Promise<void> => {
  try {
    localStorage.clear()
  } catch {
    /* 存储不可用时跳过 */
  }
  try {
    sessionStorage.clear()
  } catch {
    /* 同上 */
  }
  // 删除全部 IndexedDB：优先枚举（Chromium WebView 支持 databases()），失败时用已知库名兜底
  let names: string[] = []
  try {
    const databases = await indexedDB.databases?.()
    names = (databases ?? []).map((database) => database.name ?? '').filter(Boolean)
  } catch {
    /* 不支持枚举时按已知清单删 */
  }
  for (const name of new Set([...names, ...KNOWN_DBS])) {
    await new Promise<void>((resolve) => {
      try {
        const request = indexedDB.deleteDatabase(name)
        request.onsuccess = request.onerror = request.onblocked = () => resolve()
      } catch {
        resolve()
      }
    })
  }
  // 整页刷新：刷新后回到首次启动流程（用户协议 → 填 API Key）
  window.location.reload()
}
