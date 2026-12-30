/** All money is stored as whole cents. All dates are 'YYYY-MM-DD' strings. */
export type Cents = number
export type ISODate = string

export type AccountType = 'checking' | 'savings' | 'investment' | 'credit' | 'loan'

export interface Account {
  id: string
  name: string
  type: AccountType
  /** For credit cards and loans this is the amount owed, as a positive number. */
  balance: Cents
}

export type CategoryId =
  | 'groceries'
  | 'dining'
  | 'transport'
  | 'shopping'
  | 'health'
  | 'fun'
  | 'home'
  | 'personal'

export type TransactionType = 'expense' | 'bill' | 'income' | 'transfer'

export interface Transaction {
  id: string
  type: TransactionType
  date: ISODate
  description: string
  amount: Cents
  accountId: string
  /** Set on expenses. */
  category?: CategoryId
  /** Set on transfers. */
  toAccountId?: string
  /** The bill or income source that created this entry, and the date it was due. */
  sourceId?: string
  dueDate?: ISODate
}

export type Frequency = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly'

export interface Recurring {
  id: string
  name: string
  amount: Cents
  frequency: Frequency
  nextDate: ISODate
  /** Day of month to return to after short months (31 -> Feb 28 -> Mar 31). */
  anchorDay: number
  accountId: string
}

export interface Bill extends Recurring {
  autopay: boolean
  /** Take an even part of this bill from each pay period instead of all of it when due. */
  split?: boolean
}

export type IncomeSource = Recurring

export interface Goal {
  id: string
  name: string
  kind: 'goal' | 'fund'
  target: Cents
  /** Saved before contributions were tracked here. */
  openingSaved: Cents
  monthlyPlan: Cents
}

export interface Contribution {
  id: string
  goalId: string
  date: ISODate
  amount: Cents
}

export interface Preset {
  id: string
  label: string
  amount: Cents
  category: CategoryId
}

export type PeriodMode = 'pay' | 'month'

export interface Settings {
  periodMode: PeriodMode
  /** Any date a pay period starts on. */
  payAnchor: ISODate
  payLength: 7 | 14 | 28
}

export interface AppState {
  version: 1
  accounts: Account[]
  transactions: Transaction[]
  bills: Bill[]
  income: IncomeSource[]
  /** Monthly envelope limit per category. */
  envelopes: Record<CategoryId, Cents>
  goals: Goal[]
  contributions: Contribution[]
  presets: Preset[]
  /** Carryover amounts set by hand, by period (see carryoverKey). Others are worked out. */
  carryovers?: Record<string, Cents>
  settings: Settings
}

export type View =
  | 'dashboard'
  | 'transactions'
  | 'bills'
  | 'income'
  | 'budget'
  | 'goals'
  | 'accounts'
