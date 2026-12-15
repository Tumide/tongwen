import { Modal } from './Modal.js'
import { Button } from './Button.js'
import { useBalanceModal } from './balanceState.js'

/** API Key 余额不足提示：指向官方充值页，开发者不经手费用 */
export const BalanceModal = () => {
  const open = useBalanceModal((state) => state.open)
  const close = useBalanceModal((state) => state.close)
  if (!open) {
    return null
  }
  return (
    <Modal
      title="余额不足"
      className={undefined}
      onClose={close}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="primary" size="m" onClick={close}>
            我知道了
          </Button>
        </div>
      }
    >
      <div style={{ fontSize: 14, lineHeight: 1.7 }}>
        你的 API Key 余额不足，无法继续生成回复。
        <br />
        请前往 <strong>platform.deepseek.com</strong> 充值后继续使用；充值金额与计费由
        DeepSeek 官方结算，与本应用无关。
      </div>
    </Modal>
  )
}
