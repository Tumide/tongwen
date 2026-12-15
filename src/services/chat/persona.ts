/**
 * 人设卡（角色卡）多卡管理（v2）：
 * - 多张卡可保存、自定义名称、切换即时生效；默认无卡（不启用角色扮演，回落默认助手）；
 * - 单卡文本上限 6000 字符，卡数量上限 20 张；
 * - 存 localStorage（chat-demo:persona-cards + chat-demo:persona-active）；
 * - 兼容迁移：旧版单卡（persona.card）自动转为一张「默认卡」。
 */

import { translate } from '../../i18n/index.js'

export interface PersonaCard {
  id: string
  name: string
  text: string
}

export const MAX_CARDS = 20
export const MAX_CARD_CHARS = 6000

const CARDS_KEY = 'chat-demo:persona-cards'
const ACTIVE_KEY = 'chat-demo:persona-active'
const LEGACY_KEY = 'persona.card'

const createId = (): string =>
  `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

const readCards = (): PersonaCard[] => {
  try {
    const raw = localStorage.getItem(CARDS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as PersonaCard[]
      return Array.isArray(parsed) ? parsed.filter((c) => c && typeof c.text === 'string') : []
    }
    // 旧版单卡迁移
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const migrated: PersonaCard[] = [
        { id: createId(), name: translate('personaLegacyCardName'), text: legacy.slice(0, MAX_CARD_CHARS) },
      ]
      localStorage.setItem(CARDS_KEY, JSON.stringify(migrated))
      localStorage.setItem(ACTIVE_KEY, migrated[0].id)
      localStorage.removeItem(LEGACY_KEY)
      return migrated
    }
    return []
  } catch {
    return []
  }
}

const writeCards = (cards: PersonaCard[]): boolean => {
  try {
    localStorage.setItem(CARDS_KEY, JSON.stringify(cards))
    return true
  } catch {
    return false
  }
}

/** 全部卡片（按创建顺序） */
export const listCards = (): PersonaCard[] => readCards()

/** 当前生效卡的文本；无卡返回空串（回落默认助手） */
export const getActiveCardText = (): string => {
  const cards = readCards()
  const activeId = localStorage.getItem(ACTIVE_KEY)
  const card = cards.find((c) => c.id === activeId) ?? cards[0]
  return card?.text ?? ''
}

export const getActiveCardId = (): string | null => {
  const cards = readCards()
  const activeId = localStorage.getItem(ACTIVE_KEY)
  return cards.some((c) => c.id === activeId) ? activeId! : (cards[0]?.id ?? null)
}

/** 当前生效卡的名称；无卡返回 null（默认助手）。用于回复标记与提醒快照。 */
export const getActiveCardName = (): string | null => {
  const cards = readCards()
  const activeId = localStorage.getItem(ACTIVE_KEY)
  const card = cards.find((c) => c.id === activeId) ?? cards[0]
  return card?.name ?? null
}

export const setActiveCard = (id: string): void => {
  try {
    localStorage.setItem(ACTIVE_KEY, id)
  } catch {
    /* 静默失败 */
  }
}

/** 新建卡；超上限返回 null */
export const createCard = (name: string, text = ''): PersonaCard | null => {
  const cards = readCards()
  if (cards.length >= MAX_CARDS) {
    return null
  }
  const card: PersonaCard = {
    id: createId(),
    name: (name.trim() || translate('personaDefaultCardName', { number: cards.length + 1 })).slice(0, 30),
    text: text.slice(0, MAX_CARD_CHARS),
  }
  if (!writeCards([...cards, card])) {
    return null
  }
  setActiveCard(card.id)
  return card
}

/** 保存卡内容与名称；文本超上限返回 false */
export const saveCard = (id: string, name: string, text: string): boolean => {
  if (text.length > MAX_CARD_CHARS) {
    return false
  }
  const cards = readCards()
  const card = cards.find((c) => c.id === id)
  if (!card) {
    return false
  }
  card.name = (name.trim() || card.name).slice(0, 30)
  card.text = text
  return writeCards(cards)
}

/** 复制卡（含内容），新卡成为当前卡；超上限返回 null */
export const duplicateCard = (id: string): PersonaCard | null => {
  const cards = readCards()
  const source = cards.find((c) => c.id === id)
  if (!source || cards.length >= MAX_CARDS) {
    return null
  }
  const copy: PersonaCard = {
    id: createId(),
    name: translate('personaCardCopyName', { name: source.name }).slice(0, 30),
    text: source.text,
  }
  if (!writeCards([...cards, copy])) {
    return null
  }
  setActiveCard(copy.id)
  return copy
}

/** 删除卡；删除当前卡时回落到剩余第一张 */
export const deleteCard = (id: string): void => {
  const cards = readCards().filter((c) => c.id !== id)
  writeCards(cards)
  if (getActiveCardId() === null && cards.length > 0) {
    setActiveCard(cards[0].id)
  }
}
