import { useLayoutEffect, useRef } from 'react'

export function FormulaConfirmation({
  confirm,
  cancel,
}: {
  confirm: () => void
  cancel: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="formula-confirmation panel"
      aria-labelledby="formula-confirmation-title"
      aria-describedby="formula-confirmation-detail"
      onCancel={(event) => {
        event.preventDefault()
        cancel()
      }}
    >
      <h2 id="formula-confirmation-title">Open the formula explanation?</h2>
      <p id="formula-confirmation-detail">
        Your work stays in place. Use Return to My Work to pick up where you left off.
      </p>
      <div className="formula-studio-actions">
        <button className="secondary" autoFocus onClick={cancel}>
          Stay here
        </button>
        <button className="primary" onClick={confirm}>
          Open explanation
        </button>
      </div>
    </dialog>
  )
}
