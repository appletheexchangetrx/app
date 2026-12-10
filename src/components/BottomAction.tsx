import type { ReactNode } from 'react'

type BottomActionProps = {
  children: ReactNode
  className?: string
}

export function BottomAction({ children, className = '' }: BottomActionProps) {
  return (
    <div className={`trx-bottom-action ${className}`.trim()}>
      {children}
    </div>
  )
}
