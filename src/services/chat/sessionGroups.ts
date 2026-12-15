import { translate } from '../../i18n/index.js'
import { createId } from '../../utils/id.js'
import { monthKey } from '../../utils/format.js'
import type { SessionSummary } from './types.js'

const DAY = 86_400_000

const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0)

/** 分组：今天 / 昨天 / 7 天内 / 30 天内 / 按月 */
export const groupSessions = (sessions: SessionSummary[], now: number, t = translate) => {
  const groups: { key: string; label: string; sessions: SessionSummary[] }[] = []
  for (const session of sessions) {
    const diff = Math.floor((now - startOfDay(session.updatedAt)) / DAY)
    const key =
      diff <= 0
        ? 'sessionHistoryTimelineLabelToday'
        : diff <= 1
          ? 'sessionHistoryTimelineLabelYesterday'
          : diff < 7
            ? 'sessionHistoryTimelineLabel7days'
            : diff < 30
              ? 'sessionHistoryTimelineLabel30days'
              : null
    const groupKey = key ?? monthKey(session.updatedAt) ?? ''
    const last = groups.at(-1)
    if (last?.key === groupKey) {
      last.sessions.push(session)
    } else {
      groups.push({ key: groupKey, label: key ? t(key) : groupKey, sessions: [session] })
    }
  }
  return groups
}

/**
 * 自定义会话分组注册表（存 localStorage）：用户自命名分组，用于把不同角色卡的对话分开。
 * 会话侧只存 groupId（见 Session）；分组删除后残留的 groupId 由界面按未分组展示，无需回写。
 */
export type SessionGroup = { id: string; name: string }

const GROUPS_KEY = 'chat-demo:session-groups'
export const MAX_GROUP_NAME = 20

const readGroups = (): SessionGroup[] => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(GROUPS_KEY) ?? '[]')
    return Array.isArray(parsed)
      ? parsed.filter(
          (group): group is SessionGroup =>
            typeof group === 'object' &&
            group !== null &&
            typeof (group as SessionGroup).id === 'string' &&
            typeof (group as SessionGroup).name === 'string'
        )
      : []
  } catch {
    return []
  }
}

const writeGroups = (groups: SessionGroup[]) => {
  try {
    localStorage.setItem(GROUPS_KEY, JSON.stringify(groups))
  } catch {
    /* 存储不可用时只在内存生效（调用方已持有返回值） */
  }
}

export const listGroups = (): SessionGroup[] => readGroups()

/** 新建分组：名称去空白、限长；同名允许存在（分组以 id 区分）。 */
export const createGroup = (rawName: string): SessionGroup => {
  const groups = readGroups()
  const group: SessionGroup = {
    id: createId(),
    name: rawName.trim().slice(0, MAX_GROUP_NAME) || translate('groupUnnamed'),
  }
  writeGroups([...groups, group])
  return group
}

export const renameGroup = (id: string, rawName: string): SessionGroup[] => {
  const name = rawName.trim().slice(0, MAX_GROUP_NAME)
  if (!name) {
    return readGroups()
  }
  const groups = readGroups().map((group) => (group.id === id ? { ...group, name } : group))
  writeGroups(groups)
  return groups
}

/** 删除分组：注册表移除即可，组内会话的 groupId 变为孤儿 id，界面按未分组展示。 */
export const deleteGroup = (id: string): SessionGroup[] => {
  const groups = readGroups().filter((group) => group.id !== id)
  writeGroups(groups)
  return groups
}
