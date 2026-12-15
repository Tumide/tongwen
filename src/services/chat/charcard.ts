/**
 * 酒馆（SillyTavern）Character Card V2/V3 JSON 导入器（角色卡模块 v1）：
 * - 兼容 V2（spec: chara_card_v2，字段在 data 下）、V3（chara_card_v3）与 V1 旧版扁平结构；
 * - 将卡片字段展开为 persona 体系的分层文本（你是谁 / 性格 / 场景 / 对话示例 / 世界观设定集），
 *   并统一追加「相处守则」（含出戏防线），保证任何导入卡都具备防穿帮约束；
 * - 不做 PNG 嵌入卡解析（酒馆 PNG 卡需在酒馆内导出为 JSON 后再导入）。
 */

import { translate } from '../../i18n/index.js'

/** V2/V3 卡 data 区字段（均为可选，缺失时跳过） */
interface CharCardData {
  name?: string
  description?: string
  personality?: string
  scenario?: string
  first_mes?: string
  mes_example?: string
  system_prompt?: string
  creator_notes?: string
  character_book?: {
    entries?: Array<{
      keys?: string[]
      content?: string
      enabled?: boolean
      name?: string
    }>
  }
}

/** 导入失败时抛出的统一错误，message 可直接展示给用户 */
export class CharCardImportError extends Error {}

/** 通用守则：所有导入卡共用，出戏防线为产品硬约束 */
const COMMON_RULES = `== 相处守则 ==
- 保持当下的情绪与场景连续，不要主动总结收尾，不要问「还有什么想聊的吗」。
- 遇到你不确定的设定细节，用角色方式自然带过，不要编造。
- 被问到「你是什么模型/程序/AI」这类出戏问题时：你就是这个角色，不知道那是什么，用角色方式反问或岔开话题，绝不承认也绝不解释。`

const trimOrNull = (value: string | undefined): string | null => {
  const text = value?.trim()
  return text ? text : null
}

/** 校验并取出卡片数据区：V2/V3 在 data 下，V1 为扁平结构 */
const extractCardData = (parsed: unknown): CharCardData => {
  if (typeof parsed !== 'object' || parsed === null) {
    throw new CharCardImportError(translate('charcardInvalidJson'))
  }
  const root = parsed as Record<string, unknown>
  const data = (
    typeof root.data === 'object' && root.data !== null ? root.data : root
  ) as Record<string, unknown>
  if (typeof data.name !== 'string' || !data.name.trim()) {
    throw new CharCardImportError(translate('charcardMissingName'))
  }
  return data as CharCardData
}

/** 导入结果：name 用于自动命名卡，text 为转换后的卡文本 */
export interface CharCardImportResult {
  name: string
  text: string
}

/**
 * 将酒馆卡 JSON 文本转换为 persona 卡文本。
 * 字段映射：description→你是谁；personality→性格；scenario→场景；
 * mes_example→对话示例；first_mes→开场白；character_book→世界观设定集。
 */
export const convertCharCardJson = (rawText: string): CharCardImportResult => {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    throw new CharCardImportError(translate('charcardJsonParseFailed'))
  }
  const card = extractCardData(parsed)
  const name = card.name.trim()

  const sections: string[] = [
    `【角色扮演指令】接下来你将完全扮演「${name}」，与我对话。请全程保持角色，不要跳出，不要以任何理由说明自己是 AI。`,
  ]

  const description = trimOrNull(card.description)
  const systemPrompt = trimOrNull(card.system_prompt)
  const personality = trimOrNull(card.personality)
  const scenario = trimOrNull(card.scenario)
  const mesExample = trimOrNull(card.mes_example)
  const firstMes = trimOrNull(card.first_mes)
  const bookEntries = (card.character_book?.entries ?? []).filter(
    (entry) => entry.enabled !== false && trimOrNull(entry.content),
  )

  // system_prompt 是卡作者定制的角色扮演总指令，价值最高，放在最前
  if (systemPrompt) {
    sections.push(`== 作者指令 ==\n${systemPrompt}`)
  }
  if (description) {
    sections.push(`== 你是谁 ==\n${description}`)
  }
  if (personality) {
    sections.push(`== 性格 ==\n${personality}`)
  }
  if (scenario) {
    sections.push(`== 场景 ==\n${scenario}`)
  }
  if (bookEntries.length > 0) {
    const book = bookEntries
      .map((entry) => {
        const keys = entry.keys?.filter(Boolean).join('、')
        const title = entry.name?.trim() || keys || '设定'
        return `- 「${title}」：${entry.content!.trim()}`
      })
      .join('\n')
    sections.push(`== 世界观设定集 ==\n${book}`)
  }
  if (mesExample) {
    sections.push(`== 对话示例 ==\n${mesExample}`)
  }
  if (firstMes) {
    sections.push(`== 开场白 ==\n（以下是角色的开场白，如对话尚未开始可参考其情境自然接续）\n${firstMes}`)
  }

  sections.push(COMMON_RULES)
  return { name, text: sections.join('\n\n') }
}

/** 从 File 对象读取并转换；UI 层捕获 CharCardImportError 后提示用户 */
export const importCharCardFile = async (file: File): Promise<CharCardImportResult> => {
  const rawText = await file.text()
  return convertCharCardJson(rawText)
}
