import { useContext } from 'react'
import { OrderContext } from './context'

/** The order-builder hook. Split from the provider so each file keeps a
 * single export kind (React fast-refresh clean, v6 A5). */
export function useOrder() {
  const ctx = useContext(OrderContext)
  if (!ctx) throw new Error('useOrder must be used inside <OrderProvider>')
  return ctx
}
