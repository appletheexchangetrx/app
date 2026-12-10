import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeftIcon } from './Icons'

type HeaderStandaloneProps = {
  title: string
  rightAction?: ReactNode
  fallbackPath?: string
  onBack?: () => void
}

export function HeaderStandalone({
  title,
  rightAction,
  fallbackPath = '/',
  onBack,
}: HeaderStandaloneProps) {
  const navigate = useNavigate()

  const handleBack = () => {
    if (onBack) {
      onBack()
      return
    }

    const historyState = window.history.state as { idx?: number } | null
    const canGoBackInRouter =
      typeof historyState?.idx === 'number' && historyState.idx > 0

    if (canGoBackInRouter) {
      navigate(-1)
    } else if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) {
      navigate(-1)
    } else {
      navigate(fallbackPath, { replace: true })
    }
  }

  return (
    <header className="trx-header trx-header--standalone">
      <button
        type="button"
        className="trx-back-btn"
        onClick={handleBack}
        aria-label="Kembali"
      >
        <ChevronLeftIcon />
        <span>Back</span>
      </button>

      <h1 className="trx-header__standalone-title">{title}</h1>

      <div className="trx-header__right-slot">
        {rightAction ?? null}
      </div>
    </header>
  )
}
