/**
 * 用量统计与费用估算（v1）：
 * - 定价基准：DeepSeek 官方峰谷计费（2026-08-17 生效），空闲价格为高峰一半；
 *   高峰时段 = 北京时间周一至周五 9:00-12:00、14:00-18:00，其余为低谷；
 * - 每次回复成功收尾时按当时时段累加进 localStorage（chat-demo:usage-stats）；
 * - 费用为估算值：缓存写入按未命中输入价计，实际以 DeepSeek 账单为准。
 */

import type { MessageUsage } from '../api/types.js'

/** 谷时价格（元 / 百万 tokens）；峰时 = 谷时 × 2 */
export interface ModelPricing {
  cacheHit: number
  cacheMiss: number
  output: number
}

export const PRICING_TABLE: Record<string, ModelPricing> = {
  'deepseek-flash': { cacheHit: 0.05, cacheMiss: 1.5, output: 4.5 },
  'deepseek-v4.1-flash': { cacheHit: 0.05, cacheMiss: 1.5, output: 4.5 },
  'deepseek-v4-pro': { cacheHit: 0.15, cacheMiss: 4.5, output: 13.5 },
}

/**
 * 产品显示名（官方界面命名），设置页与面板展示用；V4-Pro 为独立一代，4.1 系列只有 Flash。
 * 注意：官方 API 现役模型 id 只有 deepseek-flash 与 deepseek-v4-pro 两个，
 * deepseek-flash 对应的官方产品就是 V4.1-Flash（API id 与产品名不同名）；
 * deepseek-v4.1-flash 并非有效 id，仅为存量数据兜底保留条目。
 */
export const MODEL_DISPLAY_NAMES: Record<string, string> = {
  'deepseek-flash': 'DeepSeek V4.1-Flash',
  'deepseek-v4.1-flash': 'DeepSeek V4.1-Flash',
  'deepseek-v4-pro': 'DeepSeek V4-Pro',
}

export const DEFAULT_MODEL = 'deepseek-flash'

/** 高峰判断：北京时间周一至五 9:00-12:00、14:00-18:00（按设备本地时间，面向中国用户） */
export const isPeakNow = (date = new Date()): boolean => {
  const day = date.getDay()
  if (day === 0 || day === 6) {
    return false
  }
  const hour = date.getHours()
  return (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18)
}

interface ModelUsageStats {
  requests: number
  inputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  outputTokens: number
  costPeak: number
  costOffPeak: number
}

export interface UsageStats {
  since: number
  models: Record<string, ModelUsageStats>
}

const STATS_KEY = 'chat-demo:usage-stats'

export const getUsageStats = (): UsageStats => {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    return raw ? (JSON.parse(raw) as UsageStats) : { since: Date.now(), models: {} }
  } catch {
    return { since: Date.now(), models: {} }
  }
}

const saveUsageStats = (stats: UsageStats): void => {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats))
  } catch {
    /* 隐私模式下静默失败 */
  }
}

export const resetUsageStats = (): void => {
  saveUsageStats({ since: Date.now(), models: {} })
}

/** 单次请求的费用估算（元） */
export const estimateCost = (
  model: string,
  usage: MessageUsage,
  peak: boolean,
): number => {
  const pricing = PRICING_TABLE[model] ?? PRICING_TABLE[DEFAULT_MODEL]
  const factor = peak ? 2 : 1
  const input = (usage.input_tokens + usage.cache_creation_input_tokens) * pricing.cacheMiss
  const cacheRead = usage.cache_read_input_tokens * pricing.cacheHit
  const output = usage.output_tokens * pricing.output
  return ((input + cacheRead + output) / 1_000_000) * factor
}

/** 回复成功收尾时调用：按当时时段累加用量与估算费用 */
export const accumulateUsage = (model: string, usage: MessageUsage, peak: boolean): void => {
  const stats = getUsageStats()
  const entry = stats.models[model] ?? {
    requests: 0,
    searchRequests: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: 0,
    costPeak: 0,
    costOffPeak: 0,
  }
  const cost = estimateCost(model, usage, peak)
  entry.requests += 1
  entry.searchRequests = (entry.searchRequests ?? 0) + (usage.server_tool_use?.web_search_requests ?? 0)
  entry.inputTokens += usage.input_tokens
  entry.cacheReadTokens += usage.cache_read_input_tokens
  entry.cacheWriteTokens += usage.cache_creation_input_tokens
  entry.outputTokens += usage.output_tokens
  if (peak) {
    entry.costPeak += cost
  } else {
    entry.costOffPeak += cost
  }
  stats.models[model] = entry
  saveUsageStats(stats)
}
