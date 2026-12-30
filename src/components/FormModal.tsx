import { useState, type ReactNode } from 'react'
import { Modal } from './Modal'
import { Field } from './ui'

/** A modal form. `onSubmit` returns an error message to show, or nothing when it saved. */
export function FormModal({
  title,
  submitLabel = 'Save',
  onSubmit,
  onDelete,
  deleteLabel = 'Delete',
  onClose,
  children,
}: {
  title: string
  submitLabel?: string
  onSubmit: () => string | void
  onDelete?: () => void
  deleteLabel?: string
  onClose: () => void
  children: ReactNode
}) {
  const [error, setError] = useState('')
  return (
    <Modal title={title} onClose={onClose}>
      <form
        noValidate
        className="grid grid-cols-2 gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          const problem = onSubmit()
          if (problem) setError(problem)
          else onClose()
        }}
      >
        {children}
        {error && (
          <p role="alert" className="col-span-2 text-sm font-semibold text-truffle">
            {error}
          </p>
        )}
        <div className="col-span-2 mt-1 flex justify-end gap-2">
          {onDelete && (
            <button
              type="button"
              className="btn mr-auto text-truffle hover:bg-truffle/10"
              onClick={() => {
                onDelete()
                onClose()
              }}
            >
              {deleteLabel}
            </button>
          )}
          <button type="button" className="btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary">
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function TextField({
  label,
  value,
  onChange,
  money = false,
  hint,
  autoFocus,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  money?: boolean
  hint?: string
  autoFocus?: boolean
  placeholder?: string
}) {
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <input
          id={id}
          value={value}
          autoFocus={autoFocus}
          autoComplete="off"
          maxLength={60}
          inputMode={money ? 'decimal' : undefined}
          placeholder={placeholder ?? (money ? '0.00' : undefined)}
          onChange={(event) => onChange(event.target.value)}
          className="field"
        />
      )}
    </Field>
  )
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  options: Record<T, string>
}) {
  return (
    <Field label={label}>
      {(id) => (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value as T)} className="field">
          {(Object.entries(options) as [T, string][]).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}
