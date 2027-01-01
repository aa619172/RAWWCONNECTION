import { licenses, products, tracks } from './catalog'
import type { CartItem } from './catalog'

export const maxQuantity = 10
export const storageKey = 'rawwconnection-cart-v3'

export function makeBeatItem(trackId: string, licenseId: string): CartItem | null {
  const track = tracks.find(t => t.id === trackId)
  const license = licenses.find(l => l.id === licenseId)
  if (!track || !license) return null
  return {key: `beat:${track.id}:${license.id}`, name: track.title, variant: license.name, price: license.price, quantity: 1, category: 'Beat'}
}

export function makeMerchItem(productId: string, size: string, color: string, quantity: number): CartItem | null {
  const product = products.find(p => p.id === productId)
  if (!product || !(product.sizes as readonly string[]).includes(size) || !(product.colors as readonly string[]).includes(color) || !Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) return null
  return {key: `merch:${product.id}:${size}:${color}`, name: product.title, variant: `${color} · ${size}`, price: product.price, quantity, category: 'Merch'}
}

// One draft lease per beat. Choosing another tier replaces the existing tier.
export function mergeCart(cart: CartItem[], item: CartItem): CartItem[] {
  if (item.category === 'Beat') {
    const prefix = item.key.split(':').slice(0,2).join(':') + ':'
    const matches = cart.filter(i => i.key.startsWith(prefix))
    if (matches.length) return cart.flatMap((i) => i === matches[0] ? [item] : i.key.startsWith(prefix) ? [] : [i])
    return [...cart,item]
  }
  const old = cart.find(i => i.key === item.key)
  return old ? cart.map(i => i.key === item.key ? {...item, quantity: Math.min(maxQuantity, i.quantity+item.quantity)} : i) : [...cart,item]
}

export function readCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(storageKey) ?? localStorage.getItem('rawwconnection-cart-v2') ?? '[]'
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value.reduce<CartItem[]>((cart, entry) => {
      if (!entry || typeof entry.key !== 'string') return cart
      const parts = entry.key.split(':')
      const item = parts[0] === 'beat' && parts.length === 3 ? makeBeatItem(parts[1],parts[2]) :
        parts[0] === 'merch' && parts.length === 4 ? makeMerchItem(parts[1],parts[2],parts[3],entry.quantity) : null
      return item ? mergeCart(cart,item) : cart
    },[])
  } catch { return [] }
}

// Draft pricing is derived from the catalog, not stored user-entered prices.
export function cartSubtotal(cart: CartItem[]) {
  return cart.reduce((cents,item) => cents+Math.round(item.price*100)*item.quantity,0)/100
}
export function downloadText(filename:string, text:string) {
  const url=URL.createObjectURL(new Blob([text], {type:'text/plain;charset=utf-8'}))
  const anchor=document.createElement('a')
  anchor.href=url;anchor.download=filename;anchor.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
