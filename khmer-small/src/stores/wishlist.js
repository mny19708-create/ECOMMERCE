// src/stores/wishlist.js
import { defineStore } from 'pinia'
import * as wishlistApi from '@/services/wishlistService'

const STORAGE_KEY = 'khmer_wishlist_v1'

const service =
  wishlistApi.default ||
  wishlistApi.wishlistService ||
  wishlistApi

function loadLocal() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

function normalizeItem(raw) {
  const p = raw?.product || raw || {}
  const id = p.product_id ?? p.id ?? raw?.product_id ?? raw?.id
  return {
    id,
    product_id: id,
    name: p.product_name || p.name || p.title || 'ផលិតផល',
    description: p.description || '',
    price: Number(p.price ?? 0),
    image:
      p.image_url ||
      p.image ||
      p.thumbnail ||
      (Array.isArray(p.images)
        ? typeof p.images[0] === 'string'
          ? p.images[0]
          : p.images[0]?.url
        : '') ||
      'https://via.placeholder.com/300',
    category:
      p.category_name ||
      p.category?.category_name ||
      p.category?.name ||
      p.category ||
      'ទូទៅ'
  }
}

async function callService(names, ...args) {
  for (const name of names) {
    const fn = service?.[name] ?? wishlistApi?.[name]
    if (typeof fn === 'function') {
      return fn.apply(service, args)
    }
  }
  return null
}

export const useWishlistStore = defineStore('wishlist', {
  state: () => ({
    items: loadLocal(),
    loading: false,
    lastPulseAt: 0
  }),
  getters: {
    totalWishlistCount: (state) => state.items.length,
    isWishlisted: (state) => (productId) =>
      state.items.some((i) => String(i.id) === String(productId))
  },
  actions: {
    saveLocal() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items))
    },
    triggerPulse() {
      this.lastPulseAt = Date.now()
      window.dispatchEvent(new Event('wishlist-changed'))
    },
    async fetchWishlist() {
      const token = localStorage.getItem('token')
      if (!token) return
      this.loading = true
      try {
        const res = await callService(['getAll', 'getWishlist', 'list', 'fetchAll'])
        const list = res?.data?.items ?? res?.data?.wishlist ?? res?.data ?? res ?? []
        if (Array.isArray(list)) {
          this.items = list.map(normalizeItem).filter((i) => i.id != null)
          this.saveLocal()
        }
      } catch (err) {
        console.warn('Wishlist fetch fallback to local:', err?.message || err)
      } finally {
        this.loading = false
      }
    },
    async toggleWishlist(product) {
      const item = normalizeItem(product)
      if (item.id == null) return { added: false, item }

      const exists = this.isWishlisted(item.id)
      const token = localStorage.getItem('token')

      if (exists) {
        this.items = this.items.filter((i) => String(i.id) !== String(item.id))
        this.saveLocal()
        if (token) {
          try {
            await callService(['remove', 'removeItem', 'removeFromWishlist', 'delete'], item.id)
          } catch (e) {
            console.error(e)
          }
        }
        return { added: false, item }
      }

      this.items = [item, ...this.items.filter((i) => String(i.id) !== String(item.id))]
      this.saveLocal()
      this.triggerPulse()

      if (token) {
        try {
          await callService(['add', 'addItem', 'addToWishlist', 'create'], item.id)
        } catch (e) {
          console.error(e)
        }
      }
      return { added: true, item }
    },
    async removeFromWishlist(productId) {
      this.items = this.items.filter((i) => String(i.id) !== String(productId))
      this.saveLocal()
      const token = localStorage.getItem('token')
      if (token) {
        try {
          await callService(['remove', 'removeItem', 'removeFromWishlist', 'delete'], productId)
        } catch (e) {
          console.error(e)
        }
      }
    }
  }
})