import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  IconEditOutline16,
  IconEllipsisOutline16,
  IconPanelLeftOutline16,
  IconSettingsOutline16,
  IconTrashOutline16,
  NewChatIcon,
} from '../base/icons.js'
import { getActiveCardId, listCards, setActiveCard } from '../../services/chat/persona.js'
import { setSiderCollapsed } from '../../services/settings.js'
import {
  createGroup,
  deleteGroup,
  groupSessions,
  listGroups,
  renameGroup,
  type SessionGroup,
} from '../../services/chat/sessionGroups.js'
import {
  newChat,
  removeSession,
  setSessionArchived,
  setSessionGroup,
  useChatStore,
} from '../../services/chat/store.js'
import type { SessionSummary } from '../../services/chat/types.js'
import { Button } from '../base/Button.js'
import { IconButton } from '../base/IconButton.js'
import { Menu } from '../base/Menu.js'
import { Modal } from '../base/Modal.js'
import { showToast } from '../base/toastState.js'
import { openSettings } from '../settings/settingsDialogState.js'
import { closeMobileSider, useMobileSider } from './mobileSiderState.js'
import { SessionItem } from './SessionItem.js'
import styles from './Sider.module.css'

/** 展开的侧边栏：名称与收起按钮、开启新对话、按时间分组的会话列表、底部设置；移动端放在抽屉里，收起按钮关闭抽屉 */
export const Sider = ({ mobile = false }: { mobile?: boolean }) => {
  const t = useTranslate()
  const sessions = useChatStore((state) => state.sessions)
  const activeId = useChatStore((state) => state.activeId)
  const [now, setNow] = useState(Date.now)
  const groups = useMemo(() => groupSessions(sessions, now, t), [sessions, now, t])
  /** 归档会话与数量：主列表已排除，收在底部分区 */
  const archivedSessions = useMemo(() => sessions.filter((session) => session.archived), [sessions])
  const archivedCount = archivedSessions.length
  const [personaPicker, setPersonaPicker] = useState(false)
  const [personaCards, setPersonaCards] = useState(() => listCards())
  const [personaActiveId, setPersonaActiveId] = useState(() => getActiveCardId())
  const [deleting, setDeleting] = useState<SessionSummary | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  // ── 自定义分组与归档 ──
  const [groupRegistry, setGroupRegistry] = useState<SessionGroup[]>(() => listGroups())
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([])
  const [archivedOpen, setArchivedOpen] = useState(false)
  /** 正在移动分组的会话 */
  const [moving, setMoving] = useState<SessionSummary | null>(null)
  const [moveGroupName, setMoveGroupName] = useState('')
  /** 正在重命名的分组 */
  const [renamingGroup, setRenamingGroup] = useState<SessionGroup | null>(null)
  const [renameGroupInput, setRenameGroupInput] = useState('')
  /** 正在确认删除的分组 */
  const [deletingGroup, setDeletingGroup] = useState<SessionGroup | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const refresh = () => {
      clearTimeout(timer)
      const time = Date.now()
      setNow(time)
      const midnight = new Date(time).setHours(24, 0, 0, 0)
      timer = setTimeout(refresh, midnight - time)
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }
    refresh()
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return (
    <div className={clsx(styles.sider, mobile && styles.mobile)}>
      <div className={styles.top}>
        <div className={styles.appName}>{t('appName')}</div>
        <IconButton
          size="m"
          icon={<IconPanelLeftOutline16 />}
          tooltip={t('collapseSiderbarButton')}
          tooltipPlacement="bottom"
          onClick={() => (mobile ? closeMobileSider() : setSiderCollapsed(true))}
        />
      </div>
      <button
        type="button"
        className={styles.newChat}
        onClick={() => {
          newChat()
          closeMobileSider()
        }}
      >
        <span className={styles.newChatIcon}>
          <NewChatIcon />
        </span>
        {t('newChat')}
      </button>
      <div className={styles.listWrap}>
        <div className={styles.list}>
          {/* 自定义分组：分组内会话（折叠状态记忆在本会话内） */}
          {groupRegistry.map((group) => {
            const groupSessionsList = sessions.filter(
              (session) => !session.archived && session.groupId === group.id
            )
            const collapsed = collapsedGroups.includes(group.id)
            return (
              <div key={group.id} className={styles.section}>
                <div className={styles.groupHeader}>
                  <button
                    type="button"
                    className={styles.groupHeaderMain}
                    onClick={() =>
                      setCollapsedGroups((value) =>
                        value.includes(group.id)
                          ? value.filter((id) => id !== group.id)
                          : [...value, group.id]
                      )
                    }
                  >
                    {t('groupCountLabel', { name: group.name, count: groupSessionsList.length })}
                  </button>
                  <Menu
                    options={[
                      {
                        key: 'rename',
                        label: t('groupRenameOption'),
                        icon: <IconEditOutline16 />,
                        onSelect: () => {
                          setRenameGroupInput(group.name)
                          setRenamingGroup(group)
                        },
                      },
                      {
                        key: 'delete',
                        label: t('groupDeleteOption'),
                        icon: <IconTrashOutline16 />,
                        danger: true,
                        onSelect: () => setDeletingGroup(group),
                      },
                    ]}
                  >
                    {({ toggle }) => (
                      <IconButton
                        icon={<IconEllipsisOutline16 />}
                        aria-label={t('sessionItemGroupOptions')}
                        onClick={toggle}
                      />
                    )}
                  </Menu>
                </div>
                {!collapsed &&
                  groupSessionsList.map((session) => (
                    <SessionItem
                      key={session.id}
                      session={session}
                      active={session.id === activeId}
                      onDelete={() => setDeleting(session)}
                      onMove={() => setMoving(session)}
                      onArchive={() => {
                        setSessionArchived(session.id, true)
                        showToast(t('toastArchived'))
                      }}
                    />
                  ))}
                {!collapsed && groupSessionsList.length === 0 ? (
                  <div className={styles.groupEmpty}>{t('groupEmptyHint')}</div>
                ) : null}
              </div>
            )
          })}
          {/* 未分组会话：按时间分组展示 */}
          {groups.map((group) => {
            const ungrouped = group.sessions.filter(
              (session) => !session.archived && (!session.groupId || !groupRegistry.some((g) => g.id === session.groupId))
            )
            if (ungrouped.length === 0) {
              return null
            }
            return (
              <div key={group.key} className={styles.section}>
                <div className={styles.sectionHeader}>{group.label}</div>
                {ungrouped.map((session) => (
                  <SessionItem
                    key={session.id}
                    session={session}
                    active={session.id === activeId}
                    onDelete={() => setDeleting(session)}
                    onMove={() => setMoving(session)}
                    onArchive={() => {
                      setSessionArchived(session.id, true)
                      showToast(t('toastArchived'))
                    }}
                  />
                ))}
              </div>
            )
          })}
          {/* 已归档分区 */}
          {archivedCount > 0 ? (
            <div className={styles.section}>
              <button
                type="button"
                className={styles.groupHeaderMain}
                onClick={() => setArchivedOpen((value) => !value)}
              >
                {t('archivedSectionLabel', { count: archivedCount })}
              </button>
              {archivedOpen &&
                archivedSessions.map((session) => (
                  <SessionItem
                    key={session.id}
                    session={session}
                    active={session.id === activeId}
                    onDelete={() => setDeleting(session)}
                    onArchive={() => {
                      setSessionArchived(session.id, false)
                      showToast(t('toastUnarchived'))
                    }}
                  />
                ))}
            </div>
          ) : null}
        </div>
      </div>
      <div className={styles.bottom}>
        <button
          type="button"
          className={styles.settings}
          onClick={() => {
            setPersonaCards(listCards())
            setPersonaActiveId(getActiveCardId())
            setPersonaPicker(true)
          }}
        >
          <span className={styles.settingsIcon}>
            <IconPanelLeftOutline16 />
          </span>
          <span className={styles.settingsLabel}>
            {t('siderPersonaLabel', { name: personaCards.find((c) => c.id === personaActiveId)?.name ?? t('siderPersonaUnset') })}
          </span>
        </button>
        <button type="button" className={styles.settings} onClick={() => openSettings('general')}>
          <span className={styles.settingsIcon}>
            <IconSettingsOutline16 />
          </span>
          <span className={styles.settingsLabel}>{t('settings')}</span>
        </button>
      </div>
      {personaPicker ? (
        <Modal
          title={t('siderSwitchPersonaTitle')}
          onClose={() => setPersonaPicker(false)}
          footer={
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="outlined" size="m" onClick={() => setPersonaPicker(false)}>
                {t('commonClose')}
              </Button>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 16px' }}>
            {personaCards.length === 0 ? (
              <div style={{ fontSize: 13 }}>
                {t('siderSwitchPersonaEmpty')}
              </div>
            ) : (
              personaCards.map((card) => (
                <Button
                  key={card.id}
                  variant={card.id === personaActiveId ? 'primary' : 'outlined'}
                  size="m"
                  onClick={() => {
                    setActiveCard(card.id)
                    setPersonaActiveId(card.id)
                    setPersonaPicker(false)
                  }}
                >
                  {card.name || t('personaUnnamed')}
                  {card.id === personaActiveId ? '（使用中）' : ''}
                </Button>
              ))
            )}
          </div>
        </Modal>
      ) : null}
      {moving ? (
        <Modal
          title={t('groupMoveModalTitle')}
          onClose={() => {
            setMoving(null)
            setMoveGroupName('')
          }}
          footer={
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant="outlined"
                size="m"
                onClick={() => {
                  setMoving(null)
                  setMoveGroupName('')
                }}
              >
                {t('commonClose')}
              </Button>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 16px' }}>
            {groupRegistry.map((group) => (
              <Button
                key={group.id}
                variant={moving.groupId === group.id ? 'primary' : 'outlined'}
                size="m"
                onClick={() => {
                  setSessionGroup(moving.id, group.id)
                  showToast(t('toastGroupMoved', { name: group.name }))
                  setMoving(null)
                  setMoveGroupName('')
                }}
              >
                {group.name}
                {moving.groupId === group.id ? t('groupMoveCurrent') : ''}
              </Button>
            ))}
            {moving.groupId ? (
              <Button
                variant="outlined"
                size="m"
                onClick={() => {
                  setSessionGroup(moving.id, null)
                  showToast(t('toastGroupMovedOut'))
                  setMoving(null)
                  setMoveGroupName('')
                }}
              >
                {t('groupMoveOut')}
              </Button>
            ) : null}
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <input
                className={styles.moveGroupInput}
                placeholder={t('groupNewPlaceholder')}
                maxLength={20}
                value={moveGroupName}
                onChange={(event) => setMoveGroupName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing && moveGroupName.trim()) {
                    const group = createGroup(moveGroupName)
                    setGroupRegistry(listGroups())
                    setSessionGroup(moving.id, group.id)
                    showToast(t('toastGroupCreated', { name: group.name }))
                    setMoving(null)
                    setMoveGroupName('')
                  }
                }}
              />
              <Button
                variant="primary"
                size="m"
                disabled={!moveGroupName.trim()}
                onClick={() => {
                  const group = createGroup(moveGroupName)
                  setGroupRegistry(listGroups())
                  setSessionGroup(moving.id, group.id)
                  showToast(t('toastGroupCreated', { name: group.name }))
                  setMoving(null)
                  setMoveGroupName('')
                }}
              >
                {t('groupCreateButton')}
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
      {renamingGroup ? (
        <Modal
          title={t('groupRenameModalTitle')}
          onClose={() => setRenamingGroup(null)}
          footer={
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="outlined" size="m" onClick={() => setRenamingGroup(null)}>
                {t('cancel')}
              </Button>
              <Button
                variant="primary"
                size="m"
                disabled={!renameGroupInput.trim()}
                onClick={() => {
                  setGroupRegistry(renameGroup(renamingGroup.id, renameGroupInput))
                  setRenamingGroup(null)
                  showToast(t('toastGroupRenamed'))
                }}
              >
                {t('commonSave')}
              </Button>
            </div>
          }
        >
          <div style={{ padding: '12px 16px' }}>
            <input
              className={styles.moveGroupInput}
              maxLength={20}
              value={renameGroupInput}
              autoFocus
              onFocus={(event) => event.target.select()}
              onChange={(event) => setRenameGroupInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing && renameGroupInput.trim()) {
                  setGroupRegistry(renameGroup(renamingGroup.id, renameGroupInput))
                  setRenamingGroup(null)
                  showToast(t('toastGroupRenamed'))
                }
              }}
            />
          </div>
        </Modal>
      ) : null}
      {deletingGroup ? (
        <Modal
          title={t('groupDeleteModalTitle')}
          className={styles.deleteGroupConfirm}
          onClose={() => setDeletingGroup(null)}
          footer={
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="outlined" size="m" onClick={() => setDeletingGroup(null)}>
                {t('cancel')}
              </Button>
              <Button
                variant="danger"
                size="m"
                onClick={() => {
                  setGroupRegistry(deleteGroup(deletingGroup.id))
                  setCollapsedGroups((value) => value.filter((id) => id !== deletingGroup.id))
                  setDeletingGroup(null)
                  showToast(t('toastGroupDeleted'))
                }}
              >
                {t('groupDeleteButton')}
              </Button>
            </div>
          }
        >
          {t('groupDeleteModalText', { name: deletingGroup.name })}
        </Modal>
      ) : null}
      {deleting ? (
        <Modal
          title={t('deleteSessionModalContentTitle')}
          onClose={() => {
            if (!deletePending) {
              setDeleting(null)
            }
          }}
          footer={
            <>
              <Button variant="outlined" disabled={deletePending} onClick={() => setDeleting(null)}>
                {t('cancel')}
              </Button>
              <Button
                variant="danger"
                disabled={deletePending}
                onClick={async () => {
                  setDeletePending(true)
                  try {
                    if (await removeSession(deleting.id)) {
                      setDeleting(null)
                    } else {
                      showToast({ key: 'sessionDeleteFailed', type: 'error' })
                    }
                  } finally {
                    setDeletePending(false)
                  }
                }}
              >
                {t('delete')}
              </Button>
            </>
          }
        >
          {t('deleteSessionWithFilesDescription')}
        </Modal>
      ) : null}
    </div>
  )
}

/** 移动端抽屉：浮在页面上方，点空白区域关闭。 */
export const MobileSider = () => {
  const open = useMobileSider((state) => state.open)
  if (!open) {
    return null
  }
  return (
    <>
      <div className={styles.drawerMask} onClick={closeMobileSider} />
      <div className={styles.drawer}>
        <Sider mobile />
      </div>
    </>
  )
}
