import { Toaster, toast as sonnerToast } from 'sonner'

export function Toast() {
  return (
    <Toaster
      position="top-right"
      richColors
      closeButton
      duration={4000}
      toastOptions={{
        classNames: {
          toast: 'font-sans text-sm',
        },
      }}
    />
  )
}

export const toast = {
  success: (message: string) => sonnerToast.success(message),
  error: (message: string) => sonnerToast.error(message),
  warning: (message: string) => sonnerToast.warning(message),
  info: (message: string) => sonnerToast.info(message),
  loading: (message: string) => sonnerToast.loading(message),
  dismiss: (id?: string | number) => sonnerToast.dismiss(id),
  /** 버튼 하나 달린 알림 — 넣은 블록 [되돌리기] 처럼 (T-378e) */
  action: (
    message: string,
    action: { label: string; onClick: () => void },
    options: { duration?: number } = {}
  ) => sonnerToast.success(message, { action, duration: options.duration }),
  promise: <T,>(
    promise: Promise<T>,
    messages: { loading: string; success: string; error: string }
  ) =>
    sonnerToast.promise(promise, {
      loading: messages.loading,
      success: messages.success,
      error: messages.error,
    }),
}
