import type { InputHTMLAttributes, ReactNode } from 'react'

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  error?: string
  hint?: string
  rightSlot?: ReactNode
}

export function Input({
  label,
  error,
  hint,
  rightSlot,
  id,
  className = '',
  ...rest
}: InputProps) {
  const inputId = id ?? (label ? `trx-input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined)

  return (
    <div className={`trx-field ${className}`.trim()}>
      {label ? (
        <label className="trx-field__label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <div className={`trx-field__control ${error ? 'trx-field__control--error' : ''}`.trim()}>
        <input id={inputId} className="trx-field__input" {...rest} />
        {rightSlot ? <div className="trx-field__slot">{rightSlot}</div> : null}
      </div>
      {error ? (
        <span className="trx-field__error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="trx-field__hint">{hint}</span>
      ) : null}
    </div>
  )
}
