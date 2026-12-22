<!-- src/views/ProductsView.vue — បញ្ជីផលិតផល + Discount % + Promo Code (តាម Admin) + Category filter + Wishlist + Price/Color + Pagination (8/ទំព័រ) -->
<template>
  <div class="w-screen">
    <div class="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 font-['Kantumruy_Pro']">
      <!-- Breadcrumb -->
      <nav class="flex items-center gap-2 text-sm mb-6" aria-label="Breadcrumb">
        <router-link to="/" class="text-teal-500 font-medium hover:text-teal-600 transition-colors">
          ទំព័រដើម
        </router-link>
        <span class="text-gray-400">/</span>
        <router-link v-if="activeCategory" to="/products" class="text-teal-500 hover:text-teal-600 transition-colors">
          ផលិតផលទាំងអស់
        </router-link>
        <span v-if="activeCategory" class="text-gray-400">/</span>
        <span class="text-gray-700">{{ pageTitle }}</span>
      </nav>

      <!-- Header -->
      <div class="mb-6 border-b border-gray-100 pb-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 class="text-2xl md:text-3xl font-bold text-gray-800">{{ pageTitle }}</h1>
          <p class="text-sm text-gray-500 mt-1">
            {{ activeCategory ? `ផលិតផលក្នុងប្រភេទ «${pageTitle}»` : 'ផលិតផលដៃសិប្បកម្មខ្មែរគ្រប់ប្រភេទ' }}
          </p>
        </div>
        <div class="flex items-center gap-3 self-start md:self-auto">
          <button
            v-if="activeCategory"
            type="button"
            @click="clearCategory"
            class="text-xs font-semibold px-3 py-2 rounded-xl border border-amber-300 text-amber-700 bg-amber-50 hover:bg-amber-100 transition-colors"
          >
            មើលទាំងអស់
          </button>
          <div class="text-xs text-gray-500 bg-gray-50 px-4 py-2 rounded-xl border border-gray-100">
            បង្ហាញ៖ <span class="font-bold text-amber-600">{{ paginatedProducts.length }}</span>
            / {{ filteredProducts.length }} ផលិតផល
          </div>
        </div>
      </div>

      <!-- Filter Panel -->
      <div class="mb-6 bg-white border border-gray-100 rounded-2xl p-4 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6">
        <!-- Price Range -->
        <div>
          <div class="flex items-center justify-between mb-2">
            <label class="text-xs font-bold text-gray-700">តម្លៃ (Price)</label>
            <span class="text-xs font-semibold text-amber-600">${{ priceMin }} - ${{ priceMax }}</span>
          </div>
          <div class="space-y-2">
            <div class="flex items-center gap-3">
              <span class="text-[11px] text-gray-400 w-8">Min</span>
              <input
                type="range"
                v-model.number="priceMin"
                min="0"
                :max="maxPrice"
                step="0.5"
                class="w-full accent-amber-600 cursor-pointer"
              />
            </div>
            <div class="flex items-center gap-3">
              <span class="text-[11px] text-gray-400 w-8">Max</span>
              <input
                type="range"
                v-model.number="priceMax"
                min="0"
                :max="maxPrice"
                step="0.5"
                class="w-full accent-amber-600 cursor-pointer"
              />
            </div>
          </div>
        </div>

        <!-- Color Filter -->
        <div>
          <div class="flex items-center justify-between mb-2">
            <label class="text-xs font-bold text-gray-700">ពណ៌ (Color)</label>
            <button
              v-if="selectedColors.length"
              type="button"
              @click="selectedColors = []"
              class="text-[11px] text-gray-400 hover:text-amber-600"
            >
              សម្អាត
            </button>
          </div>
          <div v-if="availableColors.length" class="flex flex-wrap gap-2.5">
            <button
              v-for="c in availableColors"
              :key="c"
              type="button"
              @click="toggleColor(c)"
              :title="c"
              :style="{ backgroundColor: COLOR_MAP[c] || c }"
              :class="selectedColors.includes(c) ? 'ring-2 ring-amber-500 ring-offset-2' : 'border-gray-200'"
              class="w-8 h-8 rounded-full border transition-all active:scale-95"
            ></button>
          </div>
          <p v-else class="text-xs text-gray-400">មិនទាន់មានទិន្នន័យពណ៌</p>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="productStore.loading" class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
        <div v-for="n in 4" :key="n" class="animate-pulse bg-white border border-gray-100 rounded-2xl p-3">
          <div class="bg-gray-200 h-52 rounded-xl mb-3"></div>
          <div class="h-3 bg-gray-200 rounded w-1/3 mb-2"></div>
          <div class="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
          <div class="h-8 bg-gray-200 rounded-xl"></div>
        </div>
      </div>

      <!-- Error -->
      <div v-else-if="productStore.error" class="text-center py-12 bg-red-50 rounded-2xl border border-red-100">
        <p class="text-red-600 font-medium text-sm">មានបញ្ហាក្នុងការទាញយកទិន្នន័យ៖ {{ productStore.error }}</p>
      </div>

      <!-- Empty -->
      <div v-else-if="!filteredProducts.length" class="text-center text-sm text-gray-500 py-10">
        មិនមានផលិតផលត្រូវតាមការត្រងទេ
      </div>

      <!-- Grid (បង្ហាញតែ 8 ក្នុង 1 ទំព័រ) -->
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        <div
          v-for="product in paginatedProducts"
          :key="product.id ?? product._id"
          class="w-full bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all duration-300 p-3 relative group flex flex-col justify-between"
        >
          <div>
            <div
              class="relative w-full h-52 rounded-xl overflow-hidden bg-amber-50 cursor-pointer"
              @click="goToDetail(product)"
            >
              <!-- Badge ភាគរយបញ្ចុះតម្លៃ -->
              <span
                v-if="getDiscountPercent(product) > 0"
                class="absolute top-2.5 left-2.5 z-10 bg-red-600 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow-md"
              >
                -{{ getDiscountPercent(product) }}%
              </span>

              <img
                :src="getImage(product)"
                :alt="product.product_name || product.name || product.title"
                class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />

              <button
                type="button"
                @click.stop="handleToggleWishlist(product)"
                class="absolute top-2.5 right-2.5 w-9 h-9 bg-white/85 backdrop-blur-md rounded-full flex items-center justify-center text-gray-600 hover:text-rose-500 hover:bg-white transition-all shadow-sm active:scale-95"
                :aria-label="wishlistStore.isWishlisted(product.id ?? product._id) ? 'Remove from wishlist' : 'Add to wishlist'"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  :class="wishlistStore.isWishlisted(product.id ?? product._id) ? 'fill-rose-500 text-rose-500 scale-110' : 'fill-none stroke-current'"
                  class="w-5 h-5 transition-all duration-200"
                  viewBox="0 0 24 24"
                  stroke-width="2"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
                  />
                </svg>
              </button>
            </div>

            <div class="mt-3 px-1">
              <span class="text-[11px] font-medium text-amber-600 tracking-wide block mb-0.5">
                {{ product.tag || categoryOf(product) }}
              </span>
              <h3
                @click="goToDetail(product)"
                class="text-base font-bold text-gray-800 line-clamp-1 cursor-pointer hover:text-amber-600 transition-colors"
              >
                {{ product.product_name || product.name || product.title }}
              </h3>

              <!-- Coupon Code Pill (តាមទិន្នន័យ Admin · ចុចដើម្បីចម្លង) -->
              <div v-if="getCouponForProduct(product)" class="mt-1.5 mb-1">
                <button
                  type="button"
                  @click.stop="copyCoupon(getCouponForProduct(product).code)"
                  class="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                  title="ចុចដើម្បីចម្លងកូដ"
                >
                  <span>កូដ:</span>
                  <span class="font-mono underline decoration-dotted">{{ getCouponForProduct(product).code }}</span>
                  <span>(-{{ getCouponForProduct(product).percent }}%)</span>
                </button>
                <p
                  v-if="getCouponForProduct(product).minPurchase > 0 || getCouponForProduct(product).maxDiscount > 0"
                  class="text-[10px] text-gray-400 mt-0.5"
                >
                  <template v-if="getCouponForProduct(product).minPurchase > 0">
                    ទិញយ៉ាងតិច ${{ getCouponForProduct(product).minPurchase }}
                  </template>
                  <template v-if="getCouponForProduct(product).maxDiscount > 0">
                    <template v-if="getCouponForProduct(product).minPurchase > 0"> · </template>
                    បញ្ចុះអតិបរមា ${{ getCouponForProduct(product).maxDiscount }}
                  </template>
                </p>
                <p
                  v-if="getCouponPrice(product) < getFinalPrice(product)"
                  class="text-[11px] font-semibold text-emerald-600 mt-0.5"
                >
                  ប្រើកូដ៖ ${{ getCouponPrice(product).toFixed(2) }}
                </p>
              </div>

              <p class="text-xs text-gray-400 line-clamp-2 mt-0.5 mb-3">{{ product.description }}</p>
            </div>
          </div>

          <div class="border-t border-gray-100 pt-2.5 px-1 flex items-center justify-between mt-2">
            <div class="flex items-baseline gap-1.5">
              <span class="text-lg font-bold text-amber-600">
                ${{ getFinalPrice(product).toFixed(2) }}
              </span>
              <span
                v-if="getDiscountPercent(product) > 0"
                class="text-xs text-gray-400 line-through"
              >
                ${{ Number(product.price || 0).toFixed(2) }}
              </span>
            </div>
            <button
              type="button"
              @click="handleAddToCart(product)"
              class="bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-all shadow-sm hover:shadow"
            >
              + កន្ត្រក
            </button>
          </div>
        </div>
      </div>

      <!-- Pagination: មុន / លេខទំព័រ / បន្ទាប់ -->
      <nav
        v-if="totalPages > 1 && !productStore.loading"
        class="mt-8 flex flex-wrap items-center justify-center gap-2"
        aria-label="Pagination"
      >
        <button
          type="button"
          @click="goToPage(currentPage - 1)"
          :disabled="currentPage === 1"
          class="px-3.5 py-2 text-xs font-semibold rounded-xl border border-gray-200 bg-white text-gray-700 hover:border-amber-400 hover:text-amber-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          ‹ មុន
        </button>

        <button
          v-for="n in totalPages"
          :key="n"
          type="button"
          @click="goToPage(n)"
          :class="n === currentPage
            ? 'bg-amber-600 text-white border-amber-600'
            : 'bg-white text-gray-700 border-gray-200 hover:border-amber-400 hover:text-amber-600'"
          class="w-9 h-9 text-xs font-semibold rounded-xl border transition-all"
        >
          {{ n }}
        </button>

        <button
          type="button"
          @click="goToPage(currentPage + 1)"
          :disabled="currentPage === totalPages"
          class="px-3.5 py-2 text-xs font-semibold rounded-xl border border-gray-200 bg-white text-gray-700 hover:border-amber-400 hover:text-amber-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          បន្ទាប់ ›
        </button>
      </nav>

      <!-- Toast -->
      <transition name="fade">
        <div
          v-if="toastMessage"
          class="fixed bottom-5 right-5 z-50 bg-gray-900/95 text-white text-xs px-4 py-2.5 rounded-xl shadow-xl backdrop-blur-md flex items-center gap-2 border border-amber-500/30"
        >
          <span class="text-rose-400">♥</span> {{ toastMessage }}
        </div>
      </transition>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWishlistStore } from '@/stores/wishlist'
import { useProductStore } from '@/stores/product'
import { useCartStore } from '@/stores/cart'
import categoryService from '@/services/Categoryservice'
import api from '@/services/api'

const route = useRoute()
const router = useRouter()
const wishlistStore = useWishlistStore()
const productStore = useProductStore()
const cartStore = useCartStore()

const toastMessage = ref('')
let toastTimer = null
const categories = ref([])
const activeCoupons = ref([])

const COLOR_MAP = {
  red: '#ef4444', pink: '#ec4899', green: '#22c55e', blue: '#3b82f6',
  yellow: '#eab308', orange: '#f97316', purple: '#a855f7',
  white: '#ffffff', black: '#111827', brown: '#92400e', gold: '#d4a017'
}

const CATEGORY_LABELS = {
  'crafts-krama': 'Crafts & Krama',
  'food-spices': 'Food & Spices',
  'health-beauty': 'Health & Beauty',
  'souvenir-gift-sets': 'Souvenir & Gift Sets'
}

const activeCategory = computed(() => String(route.query.category || '').trim())

const matchedCategoryObj = computed(() => {
  if (!activeCategory.value) return null
  const target = activeCategory.value.toLowerCase()
  return (
    categories.value.find((c) => {
      const id = String(c.id ?? '').toLowerCase()
      const slug = String(c.slug ?? '').toLowerCase()
      return id === target || slug === target
    }) || null
  )
})

const pageTitle = computed(() => {
  if (!activeCategory.value) return 'ផលិតផលទាំងអស់'
  const c = matchedCategoryObj.value
  if (c) return c.category_name || c.name_kh || c.name_km || c.name || activeCategory.value
  return CATEGORY_LABELS[activeCategory.value.toLowerCase()] || activeCategory.value
})

const getCategoryKeys = (p) => {
  const cat = p.category
  const keys = [
    p.category_id,
    p.categoryId,
    p.category_slug,
    p.categorySlug,
    typeof cat === 'object' && cat ? cat.id : cat,
    typeof cat === 'object' && cat ? cat.slug : null,
    typeof cat === 'object' && cat ? cat.category_name || cat.name : null
  ]
  return keys
    .filter((v) => v !== null && v !== undefined && String(v).trim() !== '')
    .map((v) => String(v).trim().toLowerCase())
}

const categoryOf = (p) => {
  if (p.category_name) return p.category_name
  const keys = getCategoryKeys(p)
  for (const k of keys) {
    if (CATEGORY_LABELS[k]) return CATEGORY_LABELS[k]
    const found = categories.value.find(
      (c) => String(c.id ?? '').toLowerCase() === k || String(c.slug ?? '').toLowerCase() === k
    )
    if (found) return found.category_name || found.name_kh || found.name_km || found.name
  }
  const c = p.category
  return (typeof c === 'object' && c ? c.category_name || c.name_kh || c.name : c) || 'ផលិតផល'
}

const getImage = (p) =>
  p.image_url ||
  p.image ||
  p.imageUrl ||
  p.thumbnail ||
  (Array.isArray(p.images) && (typeof p.images[0] === 'string' ? p.images[0] : p.images[0]?.url)) ||
  'https://via.placeholder.com/300'

const getColors = (p) => (Array.isArray(p.colors) ? p.colors : p.color ? [p.color] : [])

// ---------- Product discount helpers ----------
const getDiscountPercent = (p) => {
  const raw = p?.discount_percent ?? p?.discountPercent ?? p?.discount ?? 0
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.min(99, n) : 0
}

const getFinalPrice = (p) => {
  const base = Number(p?.price || 0)
  const pct = getDiscountPercent(p)
  if (pct <= 0) return base
  return Math.max(0, Math.round(base * 100 * (1 - pct / 100)) / 100)
}

// ---------- Coupon helpers (តាមទិន្នន័យ Admin) ----------
const pickNum = (...vals) => {
  for (const v of vals) {
    const n = Number(v)
    if (v !== null && v !== undefined && v !== '' && Number.isFinite(n)) return n
  }
  return 0
}

// ⚠️ បើឈ្មោះ field ក្នុង API ខុសពីនេះ សូមកែត្រង់នេះតែមួយកន្លែង
const normalizeCoupon = (c) => ({
  raw: c,
  code: String(c.code || '').toUpperCase(),
  percent: pickNum(c.value, c.percent, c.discount_percent, c.discount_value),
  minPurchase: pickNum(c.min_purchase, c.min_order, c.min_amount),
  maxDiscount: pickNum(c.max_discount, c.max_discount_amount), // 0 = គ្មានកំណត់
  usageLimit: pickNum(c.usage_limit, c.max_uses),              // 0 = គ្មានកំណត់
  usedCount: pickNum(c.used_count, c.times_used),
  startDate: c.start_date || c.starts_at || c.startDate || null,
  endDate: c.end_date || c.ends_at || c.expires_at || c.endDate || null,
  status: String(
    c.status ??
    (c.is_active === true ? 'active' : c.is_active === false ? 'inactive' : 'active')
  ).toLowerCase(),
  applyTo: c.apply_to || c.applyTo || 'all',
  productIds: Array.isArray(c.product_ids)
    ? c.product_ids.map((v) => Number(v?.product_id ?? v?.productId ?? v?.id ?? v)).filter(Number.isFinite)
    : typeof c.product_ids === 'string'
      ? c.product_ids.split(',').map(Number).filter(Number.isFinite)
      : []
})

const isCouponValidNow = (c) => {
  const active =
    ['active', 'ongoing', 'running', '1', 'true'].includes(c.status) || c.status === 'កំពុងដំណើរការ'
  if (!active || !c.code) return false

  const now = new Date()
  if (c.startDate && now < new Date(c.startDate)) return false
  if (c.endDate) {
    const end = new Date(c.endDate)
    end.setHours(23, 59, 59, 999) // រួមទាំងថ្ងៃផុតកំណត់
    if (now > end) return false
  }
  if (c.usageLimit > 0 && c.usedCount >= c.usageLimit) return false
  return c.percent > 0
}

const getCouponForProduct = (p) => {
  const directCode = p?.coupon_code || p?.discount_code || p?.promo_code
  const pid = Number(p?.id ?? p?._id)

  const candidates = activeCoupons.value
    .map(normalizeCoupon)
    .filter(isCouponValidNow)
    .filter((c) => {
      if (directCode) return c.code === String(directCode).toUpperCase()
      if (c.applyTo === 'selected' || c.productIds.length > 0) return c.productIds.includes(pid)
      return c.applyTo === 'all' || !c.applyTo
    })

  if (!candidates.length) return null
  // យកកូដដែលបញ្ចុះច្រើនជាងគេ
  return candidates.sort((a, b) => b.percent - a.percent)[0]
}

// តម្លៃបន្ទាប់ពីប្រើ coupon (គិត min purchase + max discount)
const getCouponPrice = (p) => {
  const base = getFinalPrice(p)
  const c = getCouponForProduct(p)
  if (!c || base < c.minPurchase) return base
  let off = base * (c.percent / 100)
  if (c.maxDiscount > 0) off = Math.min(off, c.maxDiscount)
  return Math.max(0, Math.round((base - off) * 100) / 100)
}

const copyCoupon = async (code) => {
  try {
    await navigator.clipboard?.writeText(code)
    showToast(`បានចម្លងកូដ "${code}" រួចរាល់!`)
  } catch {
    showToast(`កូដបញ្ចុះតម្លៃ៖ ${code}`)
  }
}

const loadActiveCoupons = async () => {
  try {
    let res
    try {
      res = await api.get('/discounts/active')
    } catch {
      res = await api.get('/discounts')
    }
    const list = res?.data?.data ?? res?.data ?? []
    activeCoupons.value = Array.isArray(list) ? list : []

    // Mock mode can run before a backend database is available.
    if (!activeCoupons.value.length) {
      try {
        const saved = localStorage.getItem('mock_promotions')
        if (saved) {
          const mockList = JSON.parse(saved)
          activeCoupons.value = Array.isArray(mockList) ? mockList : []
        }
      } catch {
        activeCoupons.value = []
      }
    }
  } catch {
    try {
      const saved = localStorage.getItem('mock_promotions')
      const mockList = saved ? JSON.parse(saved) : []
      activeCoupons.value = Array.isArray(mockList) ? mockList : []
    } catch {
      activeCoupons.value = []
    }
  }
}

// ---------- Products / Filters ----------
const baseProducts = computed(() => productStore.products || productStore.items || [])

const maxPrice = computed(() =>
  Math.ceil(Math.max(10, ...baseProducts.value.map((p) => Number(p.price) || 0)))
)
const availableColors = computed(() => [...new Set(baseProducts.value.flatMap(getColors))])

const priceMin = ref(0)
const priceMax = ref(100)
const selectedColors = ref([])

watch(maxPrice, (v) => { priceMax.value = v }, { immediate: true })
watch(priceMin, (v) => { if (v > priceMax.value) priceMax.value = v })
watch(priceMax, (v) => { if (v < priceMin.value) priceMin.value = v })

const toggleColor = (c) => {
  const i = selectedColors.value.indexOf(c)
  if (i === -1) selectedColors.value.push(c)
  else selectedColors.value.splice(i, 1)
}

const filteredProducts = computed(() => {
  const targets = new Set(
    [
      activeCategory.value,
      matchedCategoryObj.value?.id,
      matchedCategoryObj.value?.slug
    ]
      .filter((v) => v !== null && v !== undefined && String(v).trim() !== '')
      .map((v) => String(v).trim().toLowerCase())
  )

  return baseProducts.value.filter((p) => {
    const price = Number(p.price) || 0
    const inPrice = price >= priceMin.value && price <= priceMax.value
    const inColor =
      !selectedColors.value.length || getColors(p).some((c) => selectedColors.value.includes(c))

    if (!targets.size) return inPrice && inColor
    const inCategory = getCategoryKeys(p).some((k) => targets.has(k))
    return inCategory && inPrice && inColor
  })
})

// ---------- Pagination ----------
const perPage = 8
const currentPage = ref(1)
const totalPages = computed(() => Math.max(1, Math.ceil(filteredProducts.value.length / perPage)))

const paginatedProducts = computed(() => {
  const start = (currentPage.value - 1) * perPage
  return filteredProducts.value.slice(start, start + perPage)
})

const goToPage = (n) => {
  if (n < 1 || n > totalPages.value) return
  currentPage.value = n
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const clearCategory = () => {
  const nextQuery = { ...route.query }
  delete nextQuery.category
  router.push({ path: '/products', query: nextQuery })
}

watch([activeCategory, priceMin, priceMax, selectedColors], () => { currentPage.value = 1 }, { deep: true })
watch(totalPages, (t) => { if (currentPage.value > t) currentPage.value = t })

watch(
  activeCategory,
  (category) => {
    if (typeof productStore.fetchProducts === 'function') {
      productStore.fetchProducts(category ? { category } : {})
    }
  },
  { immediate: true }
)

const loadCategories = async () => {
  try {
    const fetcher = categoryService.getAll || categoryService.getCategories || categoryService.list
    if (!fetcher) return
    const res = await fetcher.call(categoryService)
    const list = res?.data?.categories ?? res?.data ?? res ?? []
    categories.value = Array.isArray(list) ? list : []
  } catch (err) {
    console.error('Failed to load categories:', err)
  }
}

const showToast = (msg) => {
  toastMessage.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toastMessage.value = ''), 2200)
}

const goToDetail = (p) => {
  router.push(`/products/${p.id ?? p._id}`)
}

const handleToggleWishlist = async (product) => {
  const res = await wishlistStore.toggleWishlist(product)
  const name = product.product_name || product.name || product.title || 'ផលិតផល'
  showToast(
    res?.added
      ? `បានរក្សាទុក "${name}" ចូលបញ្ជីប្រាថ្នា!`
      : `បានលុប "${name}" ចេញពីបញ្ជីប្រាថ្នា`
  )
}

const handleAddToCart = (product) => {
  cartStore.addToCart(product, 1)
  const name = product.product_name || product.name || product.title || 'ផលិតផល'
  showToast(`បានបន្ថែម "${name}" ចូលកន្ត្រក!`)
}

onMounted(() => {
  loadCategories()
  loadActiveCoupons()
  wishlistStore.fetchWishlist?.()
})
onBeforeUnmount(() => clearTimeout(toastTimer))
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}
body { overflow-x: hidden; }
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
</style>