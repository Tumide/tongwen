import { useState } from 'react'
import { AGREEMENT_TEXT, acceptEula } from '../services/chat/eula.js'
import { useTranslate } from '../i18n/index.js'
import { Button } from '../components/base/Button.js'
import styles from './EulaGate.module.css'

/** 首次启动协议门：滚动到底部才能勾选，同意后进入应用 */
export const EulaGate = ({ onAccept }: { onAccept: () => void }) => {
  const t = useTranslate()
  const [reachedBottom, setReachedBottom] = useState(false)
  const [checked, setChecked] = useState(false)

  return (
    <div className={styles.gate}>
      <div className={styles.card}>
        <div className={styles.title}>{t('agreementModalTitle')}</div>
        <div
          className={styles.body}
          onScroll={(event) => {
            const el = event.currentTarget
            if (el.scrollTop + el.clientHeight >= el.scrollHeight - 12) {
              setReachedBottom(true)
            }
          }}
        >
          <pre className={styles.text}>{AGREEMENT_TEXT}</pre>
          <div className={styles.bottomMark} aria-hidden>
            {t('eulaGateBottom')}
          </div>
        </div>
        <label className={styles.checkRow}>
          <input
            type="checkbox"
            disabled={!reachedBottom}
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
          />
          {t('eulaGateConsent')}
        </label>
        <Button
          variant="primary"
          size="m"
          disabled={!checked}
          onClick={() => {
            acceptEula()
            onAccept()
          }}
        >
          {t('eulaGateAccept')}
        </Button>
      </div>
    </div>
  )
}
