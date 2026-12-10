import type { HTMLAttributes, ReactNode } from 'react'

export type CardProps = HTMLAttributes<HTMLDivElement> & {
  padded?: boolean
  children: ReactNode
}

export function Card({
  padded = true,
  className = '',
  children,
  ...rest
}: CardProps) {
  const classes = ['trx-card', padded ? 'trx-card--padded' : '', className]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
