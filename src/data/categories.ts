import {
  Car,
  Clapperboard,
  HeartPulse,
  House,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import type { CategoryId } from '../types'

/**
 * `color` is set on the four categories that get their own donut slice. It is
 * tied to the category, not its rank, so a colour never changes meaning between
 * periods. The rest share the "Everything else" slice.
 */
export const CATEGORIES: Record<CategoryId, { label: string; icon: LucideIcon; color?: string }> = {
  groceries: { label: 'Groceries', icon: ShoppingBasket, color: 'var(--color-ink)' },
  dining: { label: 'Eating out', icon: Utensils, color: 'var(--color-flame)' },
  transport: { label: 'Transport', icon: Car, color: 'var(--color-truffle)' },
  shopping: { label: 'Shopping', icon: ShoppingBag, color: 'var(--color-steel)' },
  health: { label: 'Health', icon: HeartPulse },
  fun: { label: 'Fun', icon: Clapperboard },
  home: { label: 'Home', icon: House },
  personal: { label: 'Personal care', icon: Sparkles },
}

export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[]
