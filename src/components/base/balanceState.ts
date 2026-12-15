import { create } from 'zustand'

/** 余额不足弹窗（API 返回 402 时触发） */
export const useBalanceModal = create<{
  open: boolean
  openModal: () => void
  close: () => void
}>((set) => ({
  open: false,
  openModal: () => set({ open: true }),
  close: () => set({ open: false }),
}))
