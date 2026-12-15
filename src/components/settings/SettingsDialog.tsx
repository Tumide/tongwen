import clsx from 'clsx'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  IconDarkOutline16,
  IconDataOutline16,
  IconDownloadOutline16,
  IconFollowsystemOutline16,
  IconLightOutline16,
  IconSettingsOutline16,
  IconUploadOutline14,
} from '../base/icons.js'
import {
  BackupError,
  clearHistory,
  exportHistory,
  importHistory,
  saveExportBlob,
} from '../../services/chat/backup.js'
import { useIsMobile } from '../../app/viewport.js'
import { useChatStore } from '../../services/chat/store.js'
import {
  setAutoSpeak,
  setContextMode,
  setFontScale,
  setLocale,
  setShowCardTag,
  setThemePreference,
  setTtsVoice,
  useSettings,
  type ContextMode,
  type FontScale,
  type ThemePreference,
} from '../../services/settings.js'
import type { TtsVoice } from '../../services/api/speech.js'
import { useTranslate, type TranslationKey, type TranslationMessage } from '../../i18n/index.js'
import { Button } from '../base/Button.js'
import { Modal } from '../base/Modal.js'
import { Select } from '../base/Select.js'
import { showToast } from '../base/toastState.js'
import { ApiKeyConfirm, ApiKeyField, useApiKeyEditor } from './ApiKeyField.js'
import {
  MAX_CARDS,
  MAX_CARD_CHARS,
  createCard,
  deleteCard,
  duplicateCard,
  getActiveCardId,
  listCards,
  saveCard,
  setActiveCard,
} from '../../services/chat/persona.js'
import { CharCardImportError, importCharCardFile, type CharCardImportResult } from '../../services/chat/charcard.js'
import { DeepSeekImportError, fetchDeepSeekExport } from '../../services/chat/deepseekImport.js'
import { getSelectedModel, setSelectedModel, getThinkingLevel, setThinkingLevel, type ThinkingLevel } from '../../services/chat/store.js'
import {
  MODEL_DISPLAY_NAMES,
  PRICING_TABLE,
  getUsageStats,
  resetUsageStats,
} from '../../services/chat/pricing.js'
import { closeSettings, useSettingsDialog, type SettingsSection } from './settingsDialogState.js'
import { AGREEMENT_TEXT } from '../../services/chat/eula.js'
import { factoryReset } from '../../services/chat/factoryReset.js'
import { ACCENTS, getAccent, setAccent, type AccentId } from '../../app/accent.js'
import { applyChatBg, clearChatBg, getChatBg, setChatBgFrom } from '../../services/chat/chatbg.js'
import styles from './Settings.module.css'

/**
 * 设置弹窗：分「通用设置」（主题、语言、朗读音色、位置）与「数据管理」（API Key、导入、导出、删除）。
 * 桌面端为居中弹窗、左侧导航；移动端为底部弹层、导航横排在内容上方
 */
export const SettingsDialog = () => {
  const open = useSettingsDialog((state) => state.open)
  return open ? <SettingsContent /> : null
}

const sections: { value: SettingsSection; label: TranslationKey; icon: ReactNode }[] = [
  {
    value: 'general',
    label: 'settingDialogAsideGeneralOptionLabel',
    icon: <IconSettingsOutline16 />,
  },
  { value: 'data', label: 'settingDialogAsideDataOptionLabel', icon: <IconDataOutline16 /> },
]

const SettingsContent = () => {
  const t = useTranslate()
  const isMobile = useIsMobile()
  // 打开时按调用方指定的分组选中，之后在弹窗内切换
  const [section, setSection] = useState(() => useSettingsDialog.getState().section)
  // 切换分组不丢失正在输入的 API Key 与导入状态
  const apiKeyEditor = useApiKeyEditor()
  const historyImport = useHistoryImport()
  const historyDelete = useHistoryDelete()
  const replacingHistory = useChatStore((state) => state.importingHistory)
  const historyBusy = historyImport.busy || historyDelete.busy || replacingHistory
  return (
    <>
      <Modal
        title={t('settings')}
        closable
        className={styles.dialog}
        mainClassName={styles.dialogMain}
        onClose={() => {
          if (!historyDelete.busy) {
            closeSettings()
          }
        }}
      >
        <div role="tablist" className={styles.navigation}>
          {sections.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={section === item.value}
              className={clsx(styles.navItem, section === item.value && styles.navItemActive)}
              onClick={() => setSection(item.value)}
            >
              {item.icon}
              {t(item.label)}
            </button>
          ))}
        </div>
        <div role="tabpanel" className={styles.content}>
          {section === 'general' ? (
            <>
              <ThemeSetting />
              <AccentSetting />
              <LocaleSetting />
              <FontSizeSetting />
              <ModelSetting />
              <ThinkingLevelSetting />
              <ContextModeSetting />
              <TtsVoiceSetting />
              <AutoSpeakSetting />
              <ShowCardTagSetting />
              <ChatBgSetting />
              <PersonaSetting />
              <AgreementSetting />
              <UsagePanel />
            </>
          ) : (
            <>
              <ApiKeyField editor={apiKeyEditor} />
              <ImportDeepSeekLink historyImport={historyImport} disabled={historyBusy} />
              <ImportHistory historyImport={historyImport} disabled={historyBusy} />
              <ExportHistory disabled={historyBusy} />
              <UploadNotice />
              <SettingCell
                label={t('deleteAllSessions')}
                status={null}
                action={
                  <Button
                    variant="dangerOutlined"
                    size="m"
                    className={styles.cellButton}
                    disabled={historyBusy}
                    onClick={historyDelete.open}
                  >
                    {t('delete')}
                  </Button>
                }
              />
              <FactoryResetCell />
              {isMobile ? <ApiKeyConfirm editor={apiKeyEditor} /> : null}
            </>
          )}
        </div>
      </Modal>
      {historyImport.file ? <ImportConfirm historyImport={historyImport} /> : null}
      {historyDelete.opened ? <DeleteAllConfirm historyDelete={historyDelete} /> : null}
    </>
  )
}

/** 删除确认保留在设置之上；失败可重试，成功只关闭确认弹窗。 */
const DeleteAllConfirm = ({
  historyDelete,
}: {
  historyDelete: ReturnType<typeof useHistoryDelete>
}) => {
  const t = useTranslate()
  return (
    <Modal
      title={t('deleteAllSessionsModalTitle')}
      className={styles.deleteConfirm}
      onClose={historyDelete.cancel}
      footer={
        <div className={styles.deleteActions} aria-busy={historyDelete.busy}>
          <Button
            variant="outlined"
            autoFocus
            disabled={historyDelete.busy}
            onClick={historyDelete.cancel}
          >
            {t('cancel')}
          </Button>
          <Button
            variant="danger"
            disabled={historyDelete.busy}
            onClick={() => void historyDelete.confirm()}
          >
            {t(historyDelete.busy ? 'historyDeleting' : 'deleteAllSessions')}
          </Button>
        </div>
      }
    >
      {t('deleteAllSessionsModalDescription')}
    </Modal>
  )
}

const useHistoryDelete = () => {
  const [opened, setOpened] = useState(false)
  const [busy, setBusy] = useState(false)
  const deleting = useRef(false)

  const confirm = async () => {
    if (deleting.current) {
      return
    }
    deleting.current = true
    setBusy(true)
    try {
      await clearHistory()
      setOpened(false)
      showToast({ key: 'historyDeleted' })
    } catch {
      showToast({ key: 'historyDeleteFailed', type: 'error' })
    } finally {
      deleting.current = false
      setBusy(false)
    }
  }

  return {
    opened,
    busy,
    open: () => setOpened(true),
    cancel: () => {
      if (!deleting.current) {
        setOpened(false)
      }
    },
    confirm,
  }
}

/**
 * 恢复出厂设置：三步防护。
 * ①警告页提醒先导出备份，「确认恢复出厂」按钮显示 5 秒倒计时后才可点；
 * ②点后进入最终确认页，再点一次「确认清空全部数据」才执行；
 * ③执行时清空全部本地数据并整页刷新回首装状态。
 */
const RESET_COUNTDOWN_SECONDS = 5

const useFactoryReset = () => {
  const [opened, setOpened] = useState(false)
  const [stage, setStage] = useState<'warning' | 'final'>('warning')
  const [countdown, setCountdown] = useState(RESET_COUNTDOWN_SECONDS)
  const [busy, setBusy] = useState(false)
  const resetting = useRef(false)

  const open = () => {
    setStage('warning')
    setCountdown(RESET_COUNTDOWN_SECONDS)
    setOpened(true)
  }

  // 警告页 5 秒倒计时：归零前「确认恢复出厂」不可点
  useEffect(() => {
    if (!opened || stage !== 'warning') {
      return
    }
    setCountdown(RESET_COUNTDOWN_SECONDS)
    const timer = window.setInterval(() => {
      setCountdown((value) => (value > 0 ? value - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [opened, stage])

  const confirmFinal = async () => {
    if (resetting.current) {
      return
    }
    resetting.current = true
    setBusy(true)
    try {
      await factoryReset()
      // factoryReset 会整页刷新，正常不会执行到这里
      setOpened(false)
    } catch {
      setBusy(false)
      showToast({ key: 'historyDeleteFailed', type: 'error' })
    } finally {
      resetting.current = false
    }
  }

  return {
    opened,
    stage,
    countdown,
    busy,
    open,
    cancel: () => {
      if (!busy) {
        setOpened(false)
      }
    },
    toFinal: () => {
      if (countdown === 0 && !busy) {
        setStage('final')
      }
    },
    confirmFinal,
  }
}

const FactoryResetCell = () => {
  const t = useTranslate()
  const factoryResetState = useFactoryReset()
  return (
    <>
      <SettingCell
        label={t('factoryResetLabel')}
        status={null}
        action={
          <Button
            variant="dangerOutlined"
            size="m"
            className={styles.cellButton}
            onClick={factoryResetState.open}
          >
            {t('factoryResetAction')}
          </Button>
        }
        description={t('factoryResetDescription')}
      />
      {factoryResetState.opened ? <FactoryResetConfirm factoryReset={factoryResetState} /> : null}
    </>
  )
}

const FactoryResetConfirm = ({
  factoryReset: reset,
}: {
  factoryReset: ReturnType<typeof useFactoryReset>
}) => {
  const t = useTranslate()
  return reset.stage === 'warning' ? (
    <Modal
      title={t('factoryResetLabel')}
      className={styles.deleteConfirm}
      onClose={reset.cancel}
      footer={
        <div className={styles.deleteActions} aria-busy={reset.busy}>
          <Button variant="outlined" autoFocus disabled={reset.busy} onClick={reset.cancel}>
            {t('cancel')}
          </Button>
          <Button
            variant="danger"
            disabled={reset.countdown > 0 || reset.busy}
            onClick={reset.toFinal}
          >
            {reset.countdown > 0
              ? t('factoryResetCountdown', { seconds: reset.countdown })
              : t('factoryResetConfirmButton')}
          </Button>
        </div>
      }
    >
      <div className={styles.importConfirmText}>{t('factoryResetWarning')}</div>
    </Modal>
  ) : (
    <Modal
      title={t('factoryResetFinalTitle')}
      className={styles.deleteConfirm}
      onClose={reset.cancel}
      footer={
        <div className={styles.deleteActions} aria-busy={reset.busy}>
          <Button variant="outlined" autoFocus disabled={reset.busy} onClick={reset.cancel}>
            {t('cancel')}
          </Button>
          <Button variant="danger" disabled={reset.busy} onClick={() => void reset.confirmFinal()}>
            {reset.busy ? t('factoryResetBusy') : t('factoryResetFinalButton')}
          </Button>
        </div>
      }
    >
      <div className={styles.importConfirmText}>{t('factoryResetFinalText')}</div>
    </Modal>
  )
}


const LocaleSetting = () => {
  const t = useTranslate()
  const locale = useSettings((state) => state.locale)
  return (
    <SettingCell
      label={t('settingsLocalePreference')}
      description={t('settingsLocaleHint')}
      status={null}
      action={
        <Select
          ariaLabel={t('settingsLocalePreference')}
          value={locale}
          options={[
            { value: 'zh-CN', label: t('settingsLocaleZhCN'), lang: 'zh-CN' },
            { value: 'en-US', label: t('settingsLocaleEnUS'), lang: 'en' },
          ]}
          onChange={setLocale}
        />
      }
    />
  )
}

/**
 * 模型选择：可选集合由构建变体决定（官方直连=flash/pro 两个，网关=渠道名+兜底两个）。
 * 官方 API 现役 id 只有 deepseek-flash（即产品 V4.1-Flash）与 deepseek-v4-pro；
 * deepseek-v4.1-flash 不是有效 id，不得出现在选项里。
 */
const MODEL_OPTIONS = [
  ...new Set([__CHAT_MODEL__ as string, 'deepseek-flash', 'deepseek-v4-pro']),
].map((id) => ({
  value: id,
  label: MODEL_DISPLAY_NAMES[id] ?? id,
}))

/** 各模型的简短价格/性能说明（官方 pricing：Flash 输入 1.5 / 输出 4.5，V4-Pro 4.5 / 13.5 元每百万 tokens） */
const MODEL_DESC_KEYS: Partial<Record<string, TranslationKey>> = {
  'deepseek-flash': 'settingsModelDescFlash',
  'deepseek-v4-pro': 'settingsModelDescPro',
}

/** 对话模型：请求携带的模型名，全部新会话即时生效 */
const ModelSetting = () => {
  const t = useTranslate()
  const [model, setModelState] = useState(() => getSelectedModel())
  const descKey = MODEL_DESC_KEYS[model]
  return (
    <SettingCell
      label={t('settingsModelLabel')}
      description={descKey ? t(descKey) : undefined}
      status={null}
      action={
        <Select
          value={model}
          options={MODEL_OPTIONS}
          onChange={(value) => {
            setModelState(value)
            setSelectedModel(value)
          }}
        />
      }
    />
  )
}

/** 格式化 token 数 */
const fmtTokens = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n)

/** 聊天背景：自定义图片（画布压缩后存本地），可清除 */
const ChatBgSetting = () => {
  const t = useTranslate()
  const [has, setHas] = useState(() => getChatBg() !== '')
  const [hint, setHint] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <SettingCell
      label={t('settingsChatBgLabel')}
      status={null}
      action={
        <>
          <Button
            variant="outlined"
            size="m"
            className={styles.cellButton}
            onClick={() => inputRef.current?.click()}
          >
            {has ? t('settingsChatBgChange') : t('settingsChatBgUpload')}
          </Button>
          {has ? (
            <Button
              variant="outlined"
              size="m"
              className={styles.cellButton}
              onClick={() => {
                clearChatBg()
                setHas(false)
                setHint(null)
              }}
            >
              {t('settingsChatBgClear')}
            </Button>
          ) : null}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (!file) return
              setChatBgFrom(file)
                .then(() => {
                  setHas(true)
                  setHint(null)
                })
                .catch(() => setHint(t('settingsChatBgSaveFailed')))
            }}
          />
        </>
      }
      description={hint ?? (has ? t('settingsChatBgHas') : t('settingsChatBgNone'))}
    />
  )
}

/** 主题颜色：番茄小说式多主色，点击圆点即时切换（青碧默认） */
const AccentSetting = () => {
  const [accent, setAccentState] = useState(() => getAccent())
  return (
    <SettingCell
      label="主题颜色"
      status={null}
      action={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {ACCENTS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              title={item.label}
              onClick={() => {
                setAccentState(item.id as AccentId)
                setAccent(item.id as AccentId)
              }}
              style={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                background: item.color,
                border: accent === item.id ? '2px solid var(--dsw-alias-label-primary, #fff)' : '2px solid transparent',
                cursor: 'pointer',
                padding: 0,
              }}
            />
          ))}
        </div>
      }
    />
  )
}

/** 思考强度：控制深度思考的预算（标准=现状默认），简短档省钱，深入档想得更细 */
const ThinkingLevelSetting = () => {
  const t = useTranslate()
  const [level, setLevelState] = useState(() => getThinkingLevel())
  return (
    <SettingCell
      label={t('settingsThinkingLabel')}
      status={null}
      action={
        <Select
          value={level}
          options={[
            { value: 'standard', label: t('settingsThinkingStandard') },
            { value: 'brief', label: t('settingsThinkingBrief') },
            { value: 'deep', label: t('settingsThinkingDeep') },
          ]}
          onChange={(value) => {
            setLevelState(value as ThinkingLevel)
            setThinkingLevel(value as ThinkingLevel)
          }}
        />
      }
      description={t('settingsThinkingDescription')}
    />
  )
}

/** 界面字号：标准 / 大 / 超大，作用于正文与界面基础字号 */
const FONT_SCALE_OPTIONS: { value: FontScale; labelKey: TranslationKey }[] = [
  { value: 'm', labelKey: 'settingsFontStandard' },
  { value: 'l', labelKey: 'settingsFontLarge' },
  { value: 'xl', labelKey: 'settingsFontXl' },
]

const FontSizeSetting = () => {
  const t = useTranslate()
  const fontScale = useSettings((state) => state.fontScale)
  return (
    <SettingCell
      label={t('settingsFontLabel')}
      status={null}
      action={
        <Select
          value={fontScale}
          options={FONT_SCALE_OPTIONS.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
          }))}
          onChange={(value) => setFontScale(value as FontScale)}
        />
      }
      description={t('settingsFontDescription')}
    />
  )
}

/** 上下文模式：控制随消息一起发送的历史对话量 */
const CONTEXT_MODE_OPTIONS: { value: ContextMode; labelKey: TranslationKey }[] = [
  { value: 'auto', labelKey: 'settingsContextAuto' },
  { value: 'standard', labelKey: 'settingsContextStandard' },
  { value: 'max', labelKey: 'settingsContextMax' },
]

const ContextModeSetting = () => {
  const t = useTranslate()
  const contextMode = useSettings((state) => state.contextMode)
  return (
    <SettingCell
      label={t('settingsContextLabel')}
      status={null}
      action={
        <Select
          value={contextMode}
          options={CONTEXT_MODE_OPTIONS.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
          }))}
          onChange={(value) => setContextMode(value as ContextMode)}
        />
      }
      description={t('settingsContextDescription')}
    />
  )
}

/** 朗读音色：海星（女声）/ 暗潮（男声），手动与自动朗读共用 */
const TTS_VOICE_OPTIONS: { value: TtsVoice; labelKey: TranslationKey }[] = [
  { value: 'stella', labelKey: 'settingsTtsVoiceStella' },
  { value: 'tide', labelKey: 'settingsTtsVoiceTide' },
]

const TtsVoiceSetting = () => {
  const t = useTranslate()
  const ttsVoice = useSettings((state) => state.ttsVoice)
  return (
    <SettingCell
      label={t('settingsTtsVoice')}
      status={null}
      action={
        <Select
          value={ttsVoice}
          options={TTS_VOICE_OPTIONS.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
          }))}
          onChange={(value) => setTtsVoice(value as TtsVoice)}
        />
      }
      description={t('settingsTtsVoiceDescription')}
    />
  )
}

/** 自动朗读：回复完成后自动朗读正文（方案B） */
const AutoSpeakSetting = () => {
  const t = useTranslate()
  const autoSpeak = useSettings((state) => state.autoSpeak)
  return (
    <SettingCell
      label={t('settingsAutoSpeakLabel')}
      status={null}
      action={
        <Select
          value={autoSpeak ? 'on' : 'off'}
          options={[
            { value: 'off', label: t('settingsOff') },
            { value: 'on', label: t('settingsOn') },
          ]}
          onChange={(value) => setAutoSpeak(value === 'on')}
        />
      }
      description={t('settingsAutoSpeakDescription')}
    />
  )
}

/** 回复所用角色卡标记：每条回复下方显示生成时使用的人设卡名称 */
const ShowCardTagSetting = () => {
  const t = useTranslate()
  const showCardTag = useSettings((state) => state.showCardTag)
  return (
    <SettingCell
      label={t('settingsShowCardTagLabel')}
      status={null}
      action={
        <Select
          value={showCardTag ? 'on' : 'off'}
          options={[
            { value: 'off', label: t('settingsOff') },
            { value: 'on', label: t('settingsOn') },
          ]}
          onChange={(value) => setShowCardTag(value === 'on')}
        />
      }
      description={t('settingsShowCardTagDescription')}
    />
  )
}

/** 文件上传说明：支持的格式、模型差异与限制 */
const UploadNotice = () => {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  return (
    <>
      <SettingCell
        label={t('uploadNoticeLabel')}
        status={null}
        action={
          <Button
            variant="outlined"
            size="m"
            className={styles.cellButton}
            onClick={() => setOpen(true)}
          >
            {t('uploadNoticeView')}
          </Button>
        }
      />
      {open ? (
        <Modal
          title={t('uploadNoticeTitle')}
          className={styles.dialog}
          closable
          onClose={() => setOpen(false)}
          mainClassName={styles.dialogMain}
        >
          <div className={clsx(styles.description, styles.personaNoticeText)}>
            {t('uploadNoticeText')}
          </div>
          <div className={styles.eulaActions}>
            <Button variant="primary" size="m" onClick={() => setOpen(false)}>
              {t('commonClose')}
            </Button>
          </div>
        </Modal>
      ) : null}
    </>
  )
}

/** 用户协议：随时重看全文 */
const AgreementSetting = () => {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  return (
    <>
      <SettingCell
        label={t('settingsAgreementLabel')}
        status={null}
        action={
          <Button
            variant="outlined"
            size="m"
            className={styles.cellButton}
            onClick={() => setOpen(true)}
          >
            {t('settingsAgreementView')}
          </Button>
        }
      />
      {open ? (
        <Modal
          title={t('agreementModalTitle')}
          className={styles.dialog}
          closable
          onClose={() => setOpen(false)}
          mainClassName={clsx(styles.dialogMain, styles.eulaMain)}
        >
          <pre className={styles.eulaText}>{AGREEMENT_TEXT}</pre>
          <div className={clsx(styles.description)}>{t('agreementOfficialHint')}</div>
          <div className={styles.eulaActions}>
            <Button
              variant="outlined"
              size="m"
              onClick={() => window.open('https://www.deepseek.com/', '_blank', 'noopener')}
            >
              {t('agreementDeepseekSite')}
            </Button>
            <Button
              variant="outlined"
              size="m"
              onClick={() => window.open('https://platform.deepseek.com/', '_blank', 'noopener')}
            >
              {t('agreementDeepseekPlatform')}
            </Button>
          </div>
          <div className={styles.eulaActions}>
            <Button variant="primary" size="m" onClick={() => setOpen(false)}>
              {t('commonClose')}
            </Button>
          </div>
        </Modal>
      ) : null}
    </>
  )
}

/** 用量与费用：本地累计的 token 用量、按官方峰谷价的估算费用与计费表 */
const UsagePanel = () => {
  const t = useTranslate()
  const [stats, setStats] = useState(getUsageStats)
  const modelEntries = Object.entries(stats.models)
  const totalCost = modelEntries.reduce((sum, [, s]) => sum + s.costPeak + s.costOffPeak, 0)
  const since = new Date(stats.since).toLocaleString('zh-CN', { hour12: false })

  return (
    <div className={clsx(styles.cell, styles.persona)}>
      <div className={styles.label}>{t('settingsUsageLabel')}</div>
      {modelEntries.length === 0 ? (
        <div className={clsx(styles.description)}>{t('settingsUsageEmpty')}</div>
      ) : (
        modelEntries.map(([model, s]) => (
          <div key={model} className={clsx(styles.description)}>
            {t('settingsUsageModelLine', {
              name: MODEL_DISPLAY_NAMES[model] ?? model,
              requests: s.requests,
              input: fmtTokens(s.inputTokens),
              cache: fmtTokens(s.cacheReadTokens),
              output: fmtTokens(s.outputTokens),
            })}
            <br />
            {t('settingsUsageCostLine', {
              peak: s.costPeak.toFixed(3),
              off: s.costOffPeak.toFixed(3),
            })}
          </div>
        ))
      )}
      {modelEntries.length > 0 ? (
        <div className={clsx(styles.description)}>
          {t('settingsUsageTotal', { total: totalCost.toFixed(3), since })}
        </div>
      ) : null}
      <div className={styles.personaActions}>
        <Button
          variant="outlined"
          size="m"
          disabled={modelEntries.length === 0}
          onClick={() => {
            resetUsageStats()
            setStats(getUsageStats())
          }}
        >
          {t('settingsUsageReset')}
        </Button>
      </div>
      <div className={clsx(styles.description)}>
        {t('settingsUsagePricingHeader')}
        {Object.entries(PRICING_TABLE).map(([model, p]) => (
          <div key={model}>
            {t('settingsUsagePricingModel', {
              name: MODEL_DISPLAY_NAMES[model] ?? model,
              cacheHit: p.cacheHit,
              cacheHitPeak: p.cacheHit * 2,
              miss: p.cacheMiss,
              missPeak: p.cacheMiss * 2,
              out: p.output,
              outPeak: p.output * 2,
            })}
          </div>
        ))}
        {t('settingsUsagePricingNote')}
      </div>
    </div>
  )
}

/**
 * 人设卡多卡管理（角色卡模块 v2）：
 * - 多张卡自定义名称，切换即时生效；单卡上限 6000 字，卡数上限 20 张；
 * - 导入酒馆卡 JSON 自动按卡名命名；导入/清空内容需手动保存。
 */
const PersonaSetting = () => {
  const t = useTranslate()
  const [cards, setCards] = useState(() => listCards())
  const [activeId, setActiveIdState] = useState(() => getActiveCardId())
  const active = cards.find((c) => c.id === activeId) ?? cards[0]
  const [name, setName] = useState(() => active?.name ?? '')
  const [text, setText] = useState(() => active?.text ?? '')
  const [hint, setHint] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  /** 有未保存修改时被拦下的动作：确认弹窗（保存/放弃/取消）处理后继续执行 */
  type PendingCardAction =
    | { type: 'switch'; id: string }
    | { type: 'new' }
    | { type: 'copy'; sourceId: string }
    | { type: 'import'; result: CharCardImportResult }
  const [pending, setPending] = useState<PendingCardAction | null>(null)

  const dirty = active ? name !== active.name || text !== active.text : name !== '' || text !== ''
  const overLimit = text.length > MAX_CARD_CHARS

  /** 载入目标卡（不做未保存检查；守卫在 switchCard） */
  const loadCard = (id: string) => {
    setActiveCard(id)
    setActiveIdState(id)
    const card = listCards().find((c) => c.id === id)
    setName(card?.name ?? '')
    setText(card?.text ?? '')
    setHint(null)
  }

  /** 切换卡：有未保存修改时先询问是否保存 */
  const switchCard = (id: string) => {
    if (id === active?.id) {
      return
    }
    if (dirty) {
      setPending({ type: 'switch', id })
      return
    }
    loadCard(id)
  }

  const refresh = () => setCards(listCards())

  /** 新建空卡（不做未保存检查；守卫在按钮 onClick） */
  const createNewCard = () => {
    if (listCards().length >= MAX_CARDS) {
      showToast(t('personaLimitToast', { max: MAX_CARDS }))
      return
    }
    const card = createCard(t('personaDefaultCardName', { number: listCards().length + 1 }))
    if (!card) {
      setHint(t('personaCreateFailedLimit', { max: MAX_CARDS }))
      return
    }
    refresh()
    loadCard(card.id)
    if (listCards().length >= MAX_CARDS) {
      showToast(t('personaLimitToast', { max: MAX_CARDS }))
    }
  }

  /** 应用导入结果（不做未保存检查；守卫在 handleImportFile） */
  const applyImport = (result: CharCardImportResult) => {
    if (result.text.length > MAX_CARD_CHARS) {
      setHint(t('personaImportTooLong', { count: result.text.length, max: MAX_CARD_CHARS }))
      return
    }
    const card = createCard(result.name, result.text)
    if (!card) {
      setHint(t('personaImportLimitReached', { max: MAX_CARDS }))
      return
    }
    refresh()
    loadCard(card.id)
    setHint(t('personaImportedEnabled', { name: card.name }))
    if (listCards().length >= MAX_CARDS) {
      showToast(t('personaLimitToast', { max: MAX_CARDS }))
    }
  }

  /** 先保存当前修改（有卡存卡；无卡按「保存为新卡」创建），再继续被拦下的动作 */
  const saveCurrentThen = (next: () => void) => {
    if (active) {
      const ok = saveCard(active.id, name, text)
      setHint(ok ? t('personaSaved') : t('personaSaveFailedLimit'))
      if (ok) refresh()
    } else if (text.trim() || name.trim()) {
      const card = createCard(
        name.trim() || t('personaDefaultCardName', { number: listCards().length + 1 }),
        text
      )
      if (!card) {
        setHint(t('personaCreateFailedLimit', { max: MAX_CARDS }))
        return
      }
      refresh()
      setActiveIdState(card.id)
      setName(card.name)
      setHint(t('personaCreated', { name: card.name }))
    }
    next()
  }

  /** 放弃当前修改（编辑区还原为当前卡内容，无卡则清空），再继续被拦下的动作 */
  const discardCurrentThen = (next: () => void) => {
    setName(active?.name ?? '')
    setText(active?.text ?? '')
    next()
  }

  /** 确认弹窗选择后执行被拦下的动作 */
  const runPending = (saveFirst: boolean) => {
    const action = pending
    setPending(null)
    if (!action) {
      return
    }
    if (saveFirst) {
      saveCurrentThen(() => executePending(action))
    } else {
      discardCurrentThen(() => executePending(action))
    }
  }

  const executePending = (action: PendingCardAction) => {
    switch (action.type) {
      case 'switch':
        loadCard(action.id)
        return
      case 'new':
        createNewCard()
        return
      case 'copy':
        {
          const copy = duplicateCard(action.sourceId)
          if (copy) {
            refresh()
            loadCard(copy.id)
          }
        }
        return
      case 'import':
        applyImport(action.result)
        return
    }
  }

  const handleImportFile = async (file: File) => {
    try {
      const result = await importCharCardFile(file)
      if (dirty) {
        setPending({ type: 'import', result })
        return
      }
      applyImport(result)
    } catch (error) {
      setHint(
        error instanceof CharCardImportError
          ? `${t('personaImportFailedPrefix')}${error.message}`
          : t('personaImportReadError')
      )
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className={clsx(styles.cell, styles.persona)}>
      <div className={styles.label}>{t('settingsPersonaLabel')}</div>
      {cards.length > 0 ? (
        <div className={styles.personaActions}>
          <Select
            value={active?.id ?? ''}
            options={cards.map((c) => ({
              value: c.id,
              label:
                (c.name || t('personaUnnamed')) + (c.id === active?.id ? t('personaInUse') : ''),
            }))}
            onChange={switchCard}
          />
        </div>
      ) : (
        <div className={clsx(styles.description)}>{t('settingsPersonaEmpty')}</div>
      )}
      <input
        className={styles.deepseekImportInput}
        value={name}
        maxLength={30}
        placeholder={active ? t('personaNamePlaceholder') : t('personaNamePlaceholderNew')}
        spellCheck={false}
        onChange={(event) => setName(event.target.value)}
      />
      <textarea
        className={styles.personaTextarea}
        value={text}
        spellCheck={false}
        placeholder={t('personaTextPlaceholder')}
        onChange={(event) => setText(event.target.value)}
      />
      <div className={clsx(styles.description, overLimit && styles.error)}>
        {t('personaCountText', { count: text.length, max: MAX_CARD_CHARS })}
        {overLimit ? t('personaCountOver') : ''}
      </div>
      <div className={styles.personaActions}>
        <Button
          variant="outlined"
          size="m"
          disabled={cards.length >= MAX_CARDS}
          onClick={() => {
            // 有未保存修改时先询问（保存后无卡场景会把已输入内容建成卡）
            if (dirty) {
              setPending({ type: 'new' })
              return
            }
            createNewCard()
          }}
        >
          {t('personaNewCard')}
        </Button>
        <Button
          variant="outlined"
          size="m"
          disabled={!active || cards.length >= MAX_CARDS}
          onClick={() => {
            if (!active) return
            if (dirty) {
              setPending({ type: 'copy', sourceId: active.id })
              return
            }
            const copy = duplicateCard(active.id)
            if (copy) {
              refresh()
              loadCard(copy.id)
            }
          }}
        >
          {t('personaDuplicateCard')}
        </Button>
        <Button
          variant="outlined"
          size="m"
          disabled={!active}
          onClick={() => setDeleteOpen(true)}
        >
          {t('personaDeleteCard')}
        </Button>
        <Button
          variant="outlined"
          size="m"
          disabled={cards.length >= MAX_CARDS}
          onClick={() => {
            if (cards.length >= MAX_CARDS) {
              showToast(t('personaLimitToast', { max: MAX_CARDS }))
              return
            }
            fileInputRef.current?.click()
          }}
        >
          {t('personaImportCard')}
        </Button>
        <Button variant="outlined" size="m" onClick={() => setNoticeOpen(true)}>
          {t('personaNoticeButton')}
        </Button>
        {noticeOpen ? (
          <Modal
            title={t('personaNoticeTitle')}
            className={styles.dialog}
            closable
            onClose={() => setNoticeOpen(false)}
            mainClassName={styles.dialogMain}
          >
            <div className={clsx(styles.description, styles.personaNoticeText)}>
              {t('personaNoticeText')}
            </div>
            <div className={styles.eulaActions}>
              <Button variant="primary" size="m" onClick={() => setNoticeOpen(false)}>
                {t('commonClose')}
              </Button>
            </div>
          </Modal>
        ) : null}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void handleImportFile(file)
          }}
        />
        <Button
          variant="primary"
          size="m"
          disabled={overLimit || (active ? !dirty && hint === null : false)}
          onClick={() => {
            // 无卡时保存 = 创建第一张卡（用填写的名称与内容）；有卡时保存到当前卡
            if (!active) {
              if (!text.trim() && !name.trim()) {
                setHint(t('personaNeedContent'))
                return
              }
              const card = createCard(
                name.trim() || t('personaDefaultCardName', { number: cards.length + 1 }),
                text
              )
              if (!card) {
                setHint(t('personaCreateFailedLimit', { max: MAX_CARDS }))
                return
              }
              refresh()
              setActiveIdState(card.id)
              setName(card.name)
              setHint(t('personaCreated', { name: card.name }))
              return
            }
            const ok = saveCard(active.id, name, text)
            setHint(ok ? t('personaSaved') : t('personaSaveFailedLimit'))
            if (ok) refresh()
          }}
        >
          {active ? t('personaSaveChanges') : t('personaSaveAsNew')}
        </Button>
      </div>
      <div className={clsx(styles.description)}>
        {hint ??
          (dirty
            ? t('personaStatusUnsaved')
            : t('personaStatusActive'))}
      </div>
      <div className={clsx(styles.description)}>
        {t('personaInfo', { max: MAX_CARD_CHARS, cards: MAX_CARDS })}
      </div>
      {pending ? (
        <Modal
          title={t('personaUnsavedTitle')}
          className={styles.deleteConfirm}
          onClose={() => setPending(null)}
          footer={
            <div className={styles.deleteActions}>
              <Button variant="outlined" autoFocus onClick={() => setPending(null)}>
                {t('cancel')}
              </Button>
              <Button variant="dangerOutlined" onClick={() => runPending(false)}>
                {t('personaUnsavedDiscard')}
              </Button>
              <Button variant="primary" onClick={() => runPending(true)}>
                {t('personaUnsavedSave')}
              </Button>
            </div>
          }
        >
          <div className={styles.importConfirmText}>{t('personaUnsavedText')}</div>
        </Modal>
      ) : null}
      {deleteOpen && active ? (
        <Modal
          title={t('personaDeleteTitle')}
          className={styles.deleteConfirm}
          onClose={() => setDeleteOpen(false)}
          footer={
            <div className={styles.deleteActions}>
              <Button variant="outlined" autoFocus onClick={() => setDeleteOpen(false)}>
                {t('cancel')}
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  deleteCard(active.id)
                  refresh()
                  const next = getActiveCardId()
                  setActiveIdState(next)
                  const card = listCards().find((c) => c.id === next)
                  setName(card?.name ?? '')
                  setText(card?.text ?? '')
                  setDeleteOpen(false)
                  setHint(t('personaDeletedNamed', { name: active.name || t('personaUnnamed') }))
                }}
              >
                {t('personaDeleteConfirmButton')}
              </Button>
            </div>
          }
        >
          <div className={styles.importConfirmText}>
            {t('personaDeleteConfirmText', { name: active.name || t('personaUnnamed') })}
            {active.id === getActiveCardId() ? t('personaDeleteActiveNote') : ''}
          </div>
        </Modal>
      ) : null}
    </div>
  )
}


/** 覆盖导入的二次确认，叠在设置弹窗上 */
const ImportConfirm = ({
  historyImport,
}: {
  historyImport: ReturnType<typeof useHistoryImport>
}) => {
  const t = useTranslate()
  return (
    <Modal
      title={t('historyImportConfirmTitle')}
      className={styles.importConfirm}
      onClose={historyImport.cancel}
      footer={
        <>
          <Button variant="outlined" size="m" autoFocus onClick={historyImport.cancel}>
            {t('cancel')}
          </Button>
          <Button variant="dangerOutlined" size="m" onClick={() => void historyImport.confirm()}>
            {t('historyImportConfirm')}
          </Button>
        </>
      }
    >
      <div className={styles.importConfirmText}>{t('historyImportConfirmDescription')}</div>
    </Modal>
  )
}

const themeOptions: { value: ThemePreference; label: TranslationKey; icon: ReactNode }[] = [
  {
    value: 'light',
    label: 'avatarMenuSettingsDialogThemeSelectLightOption',
    icon: <IconLightOutline16 />,
  },
  {
    value: 'dark',
    label: 'avatarMenuSettingsDialogThemeSelectDarkOption',
    icon: <IconDarkOutline16 />,
  },
  {
    value: 'system',
    label: 'avatarMenuSettingsDialogThemeSelectSystemOption',
    icon: <IconFollowsystemOutline16 />,
  },
]

/**
 * 主题项：标题下方浅色 / 深色 / 跟随系统三个选块。
 * 与下方语言选项连续排列。
 */
const ThemeSetting = () => {
  const t = useTranslate()
  const themePreference = useSettings((state) => state.themePreference)
  const label = t('avatarMenuSettingsDialogThemeItemLabel')
  return (
    <div className={styles.theme}>
      {label}
      <div role="radiogroup" aria-label={label} className={styles.themeOptions}>
        {themeOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={themePreference === option.value}
            className={clsx(
              styles.themeOption,
              themePreference === option.value && styles.themeOptionSelected
            )}
            onClick={() => setThemePreference(option.value)}
          >
            {option.icon}
            {t(option.label)}
          </button>
        ))}
      </div>
    </div>
  )
}

/** `reason` 为失败原因的文案 key，展示时按当前语言翻译后填入 `message` 参数。 */
type Status = (TranslationMessage & { error?: boolean; reason?: TranslationKey }) | null

/** 导出失败附带原因：预期的错误用对应文案作原因，其他错误用错误信息。 */
const errorStatus = (key: TranslationKey, error: unknown): Status => ({
  key,
  ...(error instanceof BackupError
    ? { reason: error.key }
    : { params: { message: error instanceof Error ? error.message : String(error) } }),
  error: true,
})

const SettingCell = ({
  label,
  description,
  status,
  action,
  className,
}: {
  label: string
  description?: string
  status: Status
  action: ReactNode
  className?: string
}) => {
  const t = useTranslate()
  return (
    <div className={clsx(styles.cell, styles.row, className)}>
      <div className={styles.text}>
        <div className={styles.label}>{label}</div>
        {status || description ? (
          <div className={clsx(styles.description, status?.error && styles.error)}>
            {status
              ? t(status.key, status.reason ? { message: t(status.reason) } : status.params)
              : description}
          </div>
        ) : null}
      </div>
      {action}
    </div>
  )
}

/** 选文件后先提示覆盖；确认后才检查文件并执行导入，任何错误都提示导入失败。 */
const useHistoryImport = () => {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  const importing = useRef(false)

  const confirm = async () => {
    if (!file || importing.current) {
      return
    }
    importing.current = true
    setFile(null)
    setBusy(true)
    setStatus(null)
    try {
      const count = await importHistory(file)
      setStatus({ key: count === 1 ? 'historyImportedOne' : 'historyImported', params: { count } })
    } catch {
      setStatus({ key: 'historyImportFailed', error: true })
    } finally {
      importing.current = false
      setBusy(false)
    }
  }

  return { file, busy, status, select: setFile, cancel: () => setFile(null), confirm }
}

/**
 * 从 DeepSeek 导入（粘贴链接）：用户在 DeepSeek 导出后复制下载链接粘贴进来，
 * 原生环境经 CapacitorHttp 直接下载，转换后走与手动导入相同的确认与导入流程。
 */
const ImportDeepSeekLink = ({
  historyImport,
  disabled,
}: {
  historyImport: ReturnType<typeof useHistoryImport>
  disabled: boolean
}) => {
  const t = useTranslate()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState<{ text: string; error: boolean } | null>(null)

  const submit = async () => {
    const link = url.trim()
    if (!link || busy || disabled) {
      return
    }
    setBusy(true)
    setHint(null)
    try {
      const file = await fetchDeepSeekExport(link)
      historyImport.select(file)
      setUrl('')
      setHint({ text: t('settingsDeepseekImportDownloaded'), error: false })
    } catch (error) {
      setHint({
        text:
          error instanceof DeepSeekImportError
            ? error.message
            : t('settingsDeepseekImportFailed'),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={clsx(styles.cell, styles.deepseekImport)}>
      <div className={styles.label}>{t('settingsDeepseekImportLabel')}</div>
      <div className={styles.deepseekImportRow}>
        <input
          className={styles.deepseekImportInput}
          type="url"
          placeholder={t('settingsDeepseekImportPlaceholder')}
          value={url}
          spellCheck={false}
          disabled={disabled || busy}
          onChange={(event) => setUrl(event.target.value)}
        />
        <Button
          variant="outlined"
          size="m"
          disabled={disabled || busy || !url.trim()}
          onClick={() => void submit()}
        >
          {busy ? t('settingsDeepseekImportDownloading') : t('settingsDeepseekImportButton')}
        </Button>
      </div>
      {hint ? (
        <div className={clsx(styles.description, hint.error && styles.error)}>
          {hint.text}
        </div>
      ) : (
        <div className={clsx(styles.description)}>
          {t('settingsDeepseekImportHint')}
        </div>
      )}
    </div>
  )
}

/** 导入 = 覆盖：用选中文件替换本地全部会话与附件。 */
const ImportHistory = ({
  historyImport,
  disabled,
}: {
  historyImport: ReturnType<typeof useHistoryImport>
  disabled: boolean
}) => {
  const t = useTranslate()
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <SettingCell
      label={t('historyImport')}
      description={t('historyImportDescription')}
      status={historyImport.status}
      action={
        <>
          <Button
            variant="outlined"
            size="m"
            className={clsx(styles.cellButton, styles.uploadButton)}
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            <IconUploadOutline14 />
            {t('upload')}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) {
                historyImport.select(file)
              }
            }}
          />
        </>
      }
    />
  )
}

/** 将全部会话及图片导出为 ZIP 文件并下载 */
const ExportHistory = ({ disabled }: { disabled: boolean }) => {
  const t = useTranslate()
  const empty = useChatStore((state) => state.sessions.length === 0)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status>(null)

  const onExport = async () => {
    setBusy(true)
    setStatus(null)
    try {
      const { name, blob } = await exportHistory()
      const savedPath = await saveExportBlob(name, blob)
      showToast(t('exportSavedPath', { path: savedPath }))
    } catch (error) {
      setStatus(errorStatus('historyExportFailed', error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SettingCell
      label={t('exportAllLabel')}
      description={t('historyExportDescription')}
      status={status}
      action={
        <Button
          variant="outlined"
          size="m"
          className={styles.cellButton}
          disabled={disabled || busy || empty}
          onClick={() => void onExport()}
        >
          <IconDownloadOutline16 />
          {t('exportAllDownload')}
        </Button>
      }
    />
  )
}
