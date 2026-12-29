import { useStore } from '../state/store'
import { Field } from './ui'

export function AccountSelect({
  label = 'Account',
  value,
  onChange,
}: {
  label?: string
  value: string
  onChange: (id: string) => void
}) {
  const { state } = useStore()
  const known = state.accounts.some((a) => a.id === value)
  return (
    <Field label={label}>
      {(id) => (
        <select id={id} value={known ? value : ''} onChange={(event) => onChange(event.target.value)} className="field">
          <option value="">No account</option>
          {state.accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}
