<template>
  <div class="home-page min-h-screen bg-[#0b0f17] text-slate-100 font-khmer selection:bg-amber-500 selection:text-black overflow-x-hidden text-center flex flex-col items-center justify-center">

    <!-- Hero Section -->
    <section id="home" class="hero-pattern relative w-full py-28 lg:py-36 px-4 overflow-hidden border-b border-slate-800 flex flex-col items-center justify-center text-center">
      <img v-if="cms.hero.image" :src="cms.hero.image" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none" />

      <!-- Glowing Ambient Spheres -->
      <div class="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-amber-500/20 rounded-full blur-[150px] pointer-events-none animate-pulse-slow"></div>
      <div class="absolute top-10 left-10 w-72 h-72 bg-amber-600/10 rounded-full blur-[100px] pointer-events-none"></div>
      <div class="absolute bottom-10 right-10 w-80 h-80 bg-amber-400/10 rounded-full blur-[120px] pointer-events-none"></div>

      <div class="max-w-4xl mx-auto relative z-10 flex flex-col items-center justify-center text-center">

        <!-- Top Motif -->
        <div class="reveal reveal-down flex items-center justify-center gap-3 mb-6" style="--delay:0ms">
          <svg class="w-7 h-7 text-amber-500 animate-spin-slow filter drop-shadow-[0_0_10px_rgba(245,158,11,0.8)]" viewBox="0 0 100 100" fill="currentColor">
            <path d="M50 0 C58 25 75 42 100 50 C75 58 58 75 50 100 C42 75 25 58 0 50 C25 42 42 25 50 0 Z" />
          </svg>
          <span class="text-xs sm:text-sm tracking-[0.25em] text-amber-400 font-semibold uppercase animate-glow-text">
            រចនាបថ & សិល្បៈវប្បធម៌ខ្មែរ
          </span>
          <svg class="w-7 h-7 text-amber-500 animate-spin-slow filter drop-shadow-[0_0_10px_rgba(245,158,11,0.8)]" viewBox="0 0 100 100" fill="currentColor">
            <path d="M50 0 C58 25 75 42 100 50 C75 58 58 75 50 100 C42 75 25 58 0 50 C25 42 42 25 50 0 Z" />
          </svg>
        </div>

        <!-- Main Title -->
        <h1 class="reveal font-moul text-2xl sm:text-4xl lg:text-5xl mb-6 leading-relaxed tracking-wide text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.8)] text-center" style="--delay:150ms">
          {{ cms.hero.title }}
        </h1>

        <p class="reveal text-slate-300 max-w-2xl mx-auto mb-10 text-base sm:text-lg leading-relaxed text-center" style="--delay:300ms">
          {{ cms.hero.subtitle }}
        </p>

        <!-- CTA Buttons -->
        <div class="reveal flex flex-col sm:flex-row items-center justify-center gap-4 mb-14 w-full sm:w-auto" style="--delay:450ms">
          <a href="#products" class="btn-shine w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-lg transition-all duration-300 transform hover:-translate-y-1.5 shadow-[0_0_25px_rgba(245,158,11,0.5)] hover:shadow-[0_0_40px_rgba(245,158,11,0.8)] text-center">
            ទស្សនាផលិតផល
          </a>
          <a href="#heritage" class="btn-shine w-full sm:w-auto px-8 py-3.5 border border-amber-500/40 hover:border-amber-400 text-slate-200 hover:text-amber-300 font-semibold rounded-lg transition-all duration-300 backdrop-blur-md bg-slate-900/40 hover:bg-amber-500/10 transform hover:-translate-y-1 text-center shadow-lg">
            ស្វែងយល់បន្ថែម
          </a>
        </div>

        <!-- Kbach Khmer Divider -->
        <div class="khmer-divider my-6 flex items-center justify-center gap-4 w-full max-w-lg mx-auto">
          <div class="h-[1px] bg-gradient-to-r from-transparent via-amber-500/80 to-transparent flex-1"></div>
          <div class="text-amber-400 filter drop-shadow-[0_0_12px_rgba(245,158,11,0.9)] animate-float">
            <svg class="w-8 h-8" viewBox="0 0 100 100" fill="currentColor">
              <path d="M50 0 C60 30 70 40 100 50 C70 60 60 70 50 100 C40 70 30 60 0 50 C30 40 40 30 50 0 Z"/>
              <circle cx="50" cy="50" r="12" class="fill-amber-300 animate-ping opacity-75" />
            </svg>
          </div>
          <div class="h-[1px] bg-gradient-to-r from-transparent via-amber-500/80 to-transparent flex-1"></div>
        </div>

      </div>
    </section>

    <!-- Categories Section -->
    <section id="categories" class="py-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center justify-center">
      <div class="reveal mb-14 text-center max-w-2xl mx-auto">
        <h2 class="font-moul text-xl sm:text-2xl text-white mb-3">ប្រភេទសិប្បកម្មចម្បង</h2>
        <p class="text-slate-400 text-sm">រៀបចំឡើងតាមផ្នែកនីមួយៗនៃសិល្បៈប្រពៃណីខ្មែរ</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 justify-center items-center w-full max-w-6xl mx-auto">
        <div
          v-for="(cat, i) in categories"
          :key="cat.id"
          :data-active="selectedCategory?.id === cat.id"
          @click="selectCategory(cat)"
          class="reveal reveal-scale p-8 bg-slate-900/60 border border-slate-800/80 rounded-2xl hover:border-amber-500/60 transition-all duration-500 text-center relative group hover:-translate-y-3 hover:shadow-[0_15px_35px_rgba(245,158,11,0.2)] backdrop-blur-md w-full flex flex-col items-center justify-center mx-auto"
          :style="{ '--delay': i * 120 + 'ms' }"
        >
          <div class="w-16 h-16 bg-amber-500/10 text-amber-400 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-amber-500 group-hover:text-black transition-all duration-500 shadow-inner group-hover:rotate-6 filter drop-shadow-[0_0_8px_rgba(245,158,11,0.4)]">
            <svg class="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
          </div>
          <div class="flex flex-col items-center text-center">
            <h3 class="font-moul text-base text-white mb-3 group-hover:text-amber-400 transition-colors duration-300 text-center">{{ cat.title }}</h3>
            <p class="text-slate-400 text-xs leading-relaxed text-center">{{ cat.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Featured Products Section -->
    <section id="products" class="py-20 w-full bg-slate-950/60 border-t border-slate-800/80 relative text-center flex flex-col items-center justify-center">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex flex-col items-center justify-center">

        <div class="reveal flex flex-col items-center justify-center mb-14 text-center max-w-2xl mx-auto">
          <h2 class="font-moul text-xl sm:text-2xl text-white mb-2">ផលិតផលឆ្នើមៗ</h2>
          <p class="text-slate-400 text-sm mb-4">ស្នាដៃចម្លាក់ ត្បាញដៃ និងគ្រឿងប្រាក់ដែលទទួលបានការពេញនិយមខ្លាំង</p>
          <router-link to="/products" class="text-amber-400 hover:text-amber-300 text-sm font-semibold inline-flex items-center justify-center gap-1 group transition-all">
            មើលផលិតផលទាំងអស់
            <span class="group-hover:translate-x-2 transition-transform duration-300">&rarr;</span>
          </router-link>
        </div>

        <!-- Active category filter banner -->
        <div v-if="selectedCategory" class="flex items-center justify-center gap-3 mb-8 flex-wrap">
          <span class="text-sm text-slate-300">
            ប្រភេទ៖ <span class="text-amber-400 font-bold">{{ selectedCategory.title }}</span>
          </span>
          <button
            @click="selectCategory(selectedCategory)"
            class="px-3 py-1 text-xs rounded-full border border-amber-500/50 text-amber-300 hover:bg-amber-500/10 transition-all"
          >
            ✕ បង្ហាញទាំងអស់
          </button>
        </div>

        <!-- Loading skeleton -->
        <div v-if="productsLoading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full max-w-6xl mx-auto mb-10">
          <div v-for="n in 8" :key="n" class="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden animate-pulse h-80"></div>
        </div>

        <!-- Product grid -->
        <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 justify-center items-stretch w-full max-w-6xl mx-auto mb-10">
          <div
            v-for="(item, idx) in products"
            :key="item.product_id || item.id"
            :style="{ animationDelay: idx * 70 + 'ms' }"
            class="product-card bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden relative group hover:border-amber-500/60 transition-all duration-500 shadow-xl flex flex-col w-full hover:-translate-y-3 hover:shadow-[0_15px_30px_rgba(245,158,11,0.25)] backdrop-blur-md cursor-pointer"
            @click="goToProduct(item)"
          >
            <!-- Corner accents -->
            <div class="top-3 left-3 border-t-2 border-l-2 border-amber-500/60 w-3.5 h-3.5 absolute z-10 transition-all duration-300 group-hover:w-6 group-hover:h-6 group-hover:border-amber-400"></div>
            <div class="top-3 right-3 border-t-2 border-r-2 border-amber-500/60 w-3.5 h-3.5 absolute z-10 transition-all duration-300 group-hover:w-6 group-hover:h-6 group-hover:border-amber-400"></div>

            <!-- Discount badge -->
            <div v-if="getEffectiveDiscountPercent(item) > 0" class="absolute top-3 left-1/2 -translate-x-1/2 z-20">
              <span class="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-lg">
                -{{ getEffectiveDiscountPercent(item) }}%
              </span>
            </div>

            <!-- Product image -->
            <div class="h-44 w-full bg-slate-800 relative overflow-hidden shrink-0">
              <img
                :src="item.image_url || item.image || 'https://via.placeholder.com/300x200?text=No+Image'"
                :alt="item.product_name || item.name || item.title"
                class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                @error="(e) => e.target.src = 'https://via.placeholder.com/300x200?text=No+Image'"
              />
              <div class="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent z-10 opacity-70"></div>
              <!-- Out of stock overlay -->
              <div v-if="Number(item.stock_quantity ?? item.stock ?? 1) === 0"
                class="absolute inset-0 bg-black/60 z-20 flex items-center justify-center">
                <span class="text-white text-xs font-bold bg-red-600/80 px-3 py-1 rounded-full">អស់ស្តុក</span>
              </div>
            </div>

            <!-- Card content -->
            <div class="p-4 w-full flex-1 flex flex-col justify-between items-center text-center relative z-20">
              <div class="flex flex-col items-center text-center w-full">
                <span class="text-[10px] text-amber-400 font-semibold tracking-wider uppercase bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 mb-1.5 group-hover:bg-amber-500 group-hover:text-black transition-colors duration-300">
                  {{ item.category_name || item.category || 'ផលិតផល' }}
                </span>
                <h3 class="font-moul text-xs text-white my-1.5 group-hover:text-amber-400 transition-colors leading-relaxed text-center line-clamp-2">
                  {{ item.product_name || item.name || item.title }}
                </h3>
                <button
                  v-if="getCouponForProduct(item)"
                  type="button"
                  @click.stop="copyCoupon(getCouponForProduct(item).code)"
                  class="mt-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-950/70 text-emerald-300 border border-emerald-500/30"
                  title="ចុចដើម្បីចម្លងកូដ"
                >
                  {{ getCouponForProduct(item).code }} (-{{ getCouponForProduct(item).percent }}%)
                </button>
              </div>

              <div class="flex flex-col items-center gap-2.5 w-full pt-3 border-t border-slate-800/80 mt-2">
                <!-- Price -->
                <div class="text-center">
                  <span class="text-[10px] text-slate-500 block uppercase tracking-wider">តម្លៃ</span>
                  <div class="flex items-center justify-center gap-2">
                    <span class="text-base font-extrabold text-amber-400">
                      ${{ discountedPrice(item) }}
                    </span>
                    <span v-if="getEffectiveDiscountPercent(item) > 0" class="text-xs text-slate-500 line-through">
                      ${{ Number(item.price || 0).toFixed(2) }}
                    </span>
                  </div>
                </div>
                <!-- Buy button -->
                <button
                  @click.stop="buyNow(item)"
                  :disabled="Number(item.stock_quantity ?? item.stock ?? 1) === 0"
                  class="btn-shine w-full px-3 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs rounded-lg transition-all duration-300 shadow-md hover:shadow-[0_0_20px_rgba(245,158,11,0.6)] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {{ Number(item.stock_quantity ?? item.stock ?? 1) === 0 ? 'អស់ស្តុក' : 'ជាវឥឡូវនេះ' }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Empty state -->
        <div v-if="!productsLoading && products.length === 0" class="py-16 text-slate-400 text-sm">
          មិនទាន់មានផលិតផលទេ
        </div>

        <!-- Pagination -->
        <div v-if="totalPages > 1" class="flex items-center justify-center gap-3 mt-4">
          <button
            @click="changePage(currentPage - 1)"
            :disabled="currentPage <= 1"
            class="px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 text-amber-300 text-sm font-bold disabled:opacity-30 hover:border-amber-500/60 hover:bg-slate-700 transition-all"
          >
            ← មុន
          </button>
          <div class="flex items-center gap-1.5">
            <button
              v-for="p in pageNumbers"
              :key="p"
              @click="typeof p === 'number' && changePage(p)"
              :class="[
                'w-9 h-9 rounded-xl text-sm font-bold transition-all',
                p === currentPage
                  ? 'bg-amber-500 text-black shadow-[0_0_12px_rgba(245,158,11,0.5)]'
                  : typeof p === 'number'
                    ? 'bg-slate-800 border border-slate-700 text-amber-300 hover:border-amber-500/60 hover:bg-slate-700'
                    : 'text-slate-500 cursor-default'
              ]"
            >{{ p }}</button>
          </div>
          <button
            @click="changePage(currentPage + 1)"
            :disabled="currentPage >= totalPages"
            class="px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 text-amber-300 text-sm font-bold disabled:opacity-30 hover:border-amber-500/60 hover:bg-slate-700 transition-all"
          >
            បន្ទាប់ &rarr;
          </button>
        </div>
        <p v-if="totalProducts > 0" class="text-slate-500 text-xs mt-3">
          ទំព័រ {{ currentPage }}/{{ totalPages }} · ផលិតផលសរុប {{ totalProducts }}
        </p>

      </div>
    </section>

    <!-- Cultural Heritage Highlight -->
    <section id="heritage" class="py-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center justify-center">
      <div class="reveal reveal-scale bg-gradient-to-b from-amber-500/15 via-slate-900 to-slate-900 border border-amber-500/40 rounded-3xl p-8 lg:p-14 flex flex-col items-center justify-center text-center gap-8 shadow-[0_0_50px_rgba(245,158,11,0.15)] relative overflow-hidden group hover:border-amber-500/70 transition-all duration-500 w-full max-w-4xl mx-auto backdrop-blur-md">

        <div class="max-w-2xl relative z-10 flex flex-col items-center justify-center text-center">
          <span class="text-xs text-amber-400 font-semibold tracking-widest uppercase bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20 mb-3 inline-block">អំពីបេសកកម្ម</span>
          <h2 class="font-moul text-xl sm:text-3xl text-white my-3 leading-relaxed text-center">លើកស្ទួយជីវភាពសិប្បករ និងរក្សាមរតកខ្មែរ</h2>
          <p class="text-slate-300 text-sm sm:text-base leading-relaxed text-center max-w-xl mx-auto">
            រាល់ការគាំទ្រផលិតផលពីសិប្បកម្មខ្មែរ គឺជាផ្នែកមួយយ៉ាងសំខាន់ក្នុងការបង្កើតការងារ គាំទ្រសហគមន៍សិប្បករក្នុងស្រុក និងការផ្ទេរចំណេះដឹងពីជំនាន់មួយទៅជំនាន់មួយទៀត។
          </p>
        </div>

        <div class="shrink-0 text-center relative z-10 flex flex-col items-center justify-center mx-auto">
          <svg class="w-24 h-24 text-amber-400 mx-auto mb-6 filter drop-shadow-[0_0_20px_rgba(245,158,11,0.7)] animate-float group-hover:scale-110 transition-transform duration-500" viewBox="0 0 100 100" fill="currentColor">
            <path d="M50 0 C60 30 70 40 100 50 C70 60 60 70 50 100 C40 70 30 60 0 50 C30 40 40 30 50 0 Z" />
          </svg>
          <a href="#" class="btn-shine inline-block px-7 py-3.5 bg-slate-800 hover:bg-slate-700 text-amber-400 border border-amber-500/50 hover:border-amber-400 rounded-xl text-sm font-semibold transition-all duration-300 shadow-[0_0_20px_rgba(245,158,11,0.25)] hover:shadow-[0_0_30px_rgba(245,158,11,0.5)] transform hover:-translate-y-1 text-center">
            ចូលរួមគាំទ្រជាមួយយើង
          </a>
        </div>
      </div>
    </section>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import { useCartStore } from '@/stores/cart'
import { loadCmsContent, createCmsContent } from '@/services/cmsService'

const router = useRouter()
const cart = useCartStore()
const cms = ref(createCmsContent())

const loadCms = async () => {
  try {
    cms.value = await loadCmsContent()
  } catch (error) {
    console.error('Failed to load homepage CMS content:', error)
  }
}

// ── Categories (from API) ────────────────────────────────────────────────────
const categories = ref([])
const loadCategories = async () => {
  try {
    const res = await api.get('/categories')
    const list = res.data?.data ?? res.data ?? []
    categories.value = list.slice(0, 4).map((c) => ({
      id: c.id,
      title: c.category_name || c.name,
      desc: c.description || 'ផលិតផលខ្មែរដៃធ្វើ'
    }))
  } catch {
    // keep empty — categories section just won't show
  }
}

// ── Products (from API, 8 per page) ────────────────────────────────────────
const PAGE_SIZE = 8
const products = ref([])
const productsLoading = ref(false)
const currentPage = ref(1)
const totalProducts = ref(0)
const activeCoupons = ref([])

const totalPages = computed(() => Math.max(1, Math.ceil(totalProducts.value / PAGE_SIZE)))

// Smart page number list: 1 … 4 5 6 … 12
const pageNumbers = computed(() => {
  const total = totalPages.value
  const cur = currentPage.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = []
  pages.push(1)
  if (cur > 3) pages.push('…')
  for (let p = Math.max(2, cur - 1); p <= Math.min(total - 1, cur + 1); p++) pages.push(p)
  if (cur < total - 2) pages.push('…')
  pages.push(total)
  return pages
})

// រកចំនួនសរុបពី response (ព្យាយាមគ្រប់ទ្រង់ទ្រាយដែលអាចមាន)
const extractTotal = (body) => {
  const t =
    body?.meta?.total ??
    body?.meta?.pagination?.total ??
    body?.pagination?.total ??
    body?.total ??
    body?.count ??
    null
  return t === null || t === undefined ? null : Number(t)
}

// ប្រើពេល API មិនផ្ញើ total → ទាញទាំងអស់មួយដង រួចចែកទំព័រនៅ frontend
let allProductsCache = null
const loadAllProducts = async () => {
  if (allProductsCache) return allProductsCache
  const res = await api.get('/products', { params: { limit: 1000, sort: 'newest' } })
  const body = res.data
  allProductsCache = Array.isArray(body) ? body : (body?.data ?? [])
  return allProductsCache
}

// ── Category filter ──────────────────────────────────────────────────────────
const selectedCategory = ref(null)

const matchCategory = (p, cat) => {
  const pid = p.category_id ?? p.category?.id ?? p.categoryId
  if (pid !== undefined && pid !== null && String(pid) === String(cat.id)) return true
  const name = p.category_name ?? p.category?.category_name ?? p.category?.name ?? p.category
  return typeof name === 'string' && name === cat.title
}

const selectCategory = async (cat) => {
  // ចុចប្រភេទដដែលម្តងទៀត = លុប filter
  selectedCategory.value = selectedCategory.value?.id === cat.id ? null : cat
  await loadProducts(1)
  document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const loadProducts = async (page = 1) => {
  productsLoading.value = true
  try {
    // ករណីមាន filter ប្រភេទ → filter ផលិតផលទាំងអស់ រួចចែកទំព័រ ៨ៗ
    if (selectedCategory.value) {
      const all = await loadAllProducts()
      const filtered = all.filter((p) => matchCategory(p, selectedCategory.value))
      totalProducts.value = filtered.length
      products.value = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
      currentPage.value = page
      return
    }

    const res = await api.get('/products', { params: { page, limit: PAGE_SIZE, sort: 'newest' } })
    const body = res.data
    const data = Array.isArray(body) ? body : (body?.data ?? [])
    const total = extractTotal(body)

    if (total !== null && !Number.isNaN(total)) {
      // Server-side pagination ធម្មតា
      products.value = data.slice(0, PAGE_SIZE)
      totalProducts.value = total
    } else {
      // Fallback: Client-side pagination
      const all = await loadAllProducts()
      totalProducts.value = all.length
      products.value = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    }
    currentPage.value = page
    // scroll back to section smoothly
    if (page !== 1) document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  } catch (err) {
    console.error('Failed to load products:', err)
  } finally {
    productsLoading.value = false
    // ផលិតផលទំព័រថ្មីជា element ថ្មី → ត្រូវ observe ឡើងវិញ បើមិនដូច្នេះនឹងនៅ opacity:0 (ទំព័រទទេ)
    await nextTick()
    observeReveals()
  }
}

const changePage = (p) => {
  if (p < 1 || p > totalPages.value) return
  loadProducts(p)
}

// ── Helpers ──────────────────────────────────────────────────────────────────
const pickNum = (...values) => {
  for (const value of values) {
    const number = Number(value)
    if (value !== null && value !== undefined && value !== '' && Number.isFinite(number)) return number
  }
  return 0
}

const normalizeCoupon = (coupon) => ({
  code: String(coupon.code || '').toUpperCase(),
  percent: pickNum(coupon.value, coupon.percent, coupon.discount_percent, coupon.discount_value),
  minPurchase: pickNum(coupon.min_purchase, coupon.min_order, coupon.min_amount),
  maxDiscount: pickNum(coupon.max_discount, coupon.max_discount_amount),
  usageLimit: pickNum(coupon.usage_limit, coupon.max_uses),
  usedCount: pickNum(coupon.used_count, coupon.times_used),
  startDate: coupon.start_date || coupon.starts_at || null,
  endDate: coupon.end_date || coupon.ends_at || coupon.expires_at || null,
  isActive: coupon.is_active !== false && !['inactive', 'disabled', 'false'].includes(
    String(coupon.status ?? 'active').toLowerCase()
  ),
  applyTo: coupon.apply_to || coupon.applyTo || 'all',
  productIds: Array.isArray(coupon.product_ids)
    ? coupon.product_ids.map((value) => Number(value?.product_id ?? value?.productId ?? value?.id ?? value)).filter(Number.isFinite)
    : []
})

const getCouponForProduct = (item) => {
  const directCode = item?.coupon_code || item?.discount_code || item?.promo_code
  const productId = Number(item?.product_id ?? item?.id)

  const candidates = activeCoupons.value
    .map(normalizeCoupon)
    .filter((coupon) => {
      if (!coupon.code || !coupon.isActive || coupon.percent <= 0) return false
      if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) return false
      const now = new Date()
      if (coupon.startDate && now < new Date(coupon.startDate)) return false
      if (coupon.endDate && now > new Date(coupon.endDate)) return false
      return true
    })
    .filter((coupon) => {
      if (directCode) return coupon.code === String(directCode).toUpperCase()
      if (coupon.applyTo === 'selected' || coupon.productIds.length > 0) {
        return coupon.productIds.includes(productId)
      }
      return coupon.applyTo === 'all' || !coupon.applyTo
    })

  return candidates.sort((a, b) => b.percent - a.percent)[0] || null
}

const getProductDiscountPercent = (item) => {
  const value = Number(item?.discount_percent ?? item?.discountPercent ?? item?.discount ?? 0)
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0
}

const getDirectDiscountPrice = (item) => {
  const price = Number(item.price || 0)
  const disc = getProductDiscountPercent(item)
  if (disc <= 0) return price.toFixed(2)
  return (price * (1 - disc / 100)).toFixed(2)
}

const discountedPrice = (item) => {
  const directPrice = Number(getDirectDiscountPrice(item))
  const coupon = getCouponForProduct(item)
  if (!coupon || directPrice < coupon.minPurchase) return directPrice.toFixed(2)

  let discount = directPrice * (coupon.percent / 100)
  if (coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount)
  return Math.max(0, Math.round((directPrice - discount) * 100) / 100).toFixed(2)
}

const getEffectiveDiscountPercent = (item) => {
  const price = Number(item.price || 0)
  const finalPrice = Number(discountedPrice(item))
  if (price <= 0) return 0
  return Math.round((1 - finalPrice / price) * 100)
}

const copyCoupon = async (code) => {
  try {
    await navigator.clipboard?.writeText(code)
  } catch {
    // Clipboard is optional; the code remains visible on the card.
  }
}

const goToProduct = (item) => {
  const id = item.product_id || item.id
  router.push({ name: 'product-detail', params: { id } })
}

const buyNow = async (item) => {
  if (Number(item.stock_quantity ?? item.stock ?? 1) === 0) return
  await cart.addToCart({
    id: item.product_id || item.id,
    product_id: item.product_id || item.id,
    name: item.product_name || item.name || item.title,
    price: Number(discountedPrice(item)),
    image_url: item.image_url || item.image,
    stock_quantity: item.stock_quantity ?? 1,
    quantity: 1
  })
  router.push('/checkout')
}

const loadActiveCoupons = async () => {
  try {
    const res = await api.get('/discounts/active')
    const list = res?.data?.data ?? res?.data ?? []
    activeCoupons.value = Array.isArray(list) ? list : []
  } catch (err) {
    console.error('Failed to load active coupons:', err)
    activeCoupons.value = []
  }
}

// ── Scroll reveal ─────────────────────────────────────────────────────────────
let observer = null

const cleanup = (el) => {
  const onEnd = (e) => {
    if (e.target !== el || e.propertyName !== 'opacity') return
    el.classList.remove('reveal', 'reveal-down', 'reveal-scale', 'is-visible')
    el.style.removeProperty('--delay')
    el.removeEventListener('transitionend', onEnd)
  }
  el.addEventListener('transitionend', onEnd)
}

const observeReveals = () => {
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            cleanup(entry.target)
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.05, rootMargin: '0px 0px -40px 0px' }
    )
  }
  document
    .querySelectorAll('.home-page .reveal:not(.is-visible)')
    .forEach((el) => observer.observe(el))
}

onMounted(async () => {
  await Promise.all([loadCategories(), loadProducts(1), loadActiveCoupons(), loadCms()])
  await nextTick()
  observeReveals()
})

onBeforeUnmount(() => observer && observer.disconnect())
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap');

.font-moul {
  font-family: 'Moul', cursive, serif;
}

.font-khmer {
  font-family: 'Siemreap', sans-serif;
}

/* ===== Smooth scroll ===== */
:global(html) {
  scroll-behavior: smooth;
}

/* ===== Hero Pattern ===== */
.hero-pattern {
  background-color: #0b0f17;
  background-image:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' fill='%23f59e0b' opacity='0.12'%3E%3Cpath d='M50 0 C60 25 75 40 100 50 C75 60 60 75 50 100 C40 75 25 60 0 50 C25 40 40 25 50 0 Z'/%3E%3C/svg%3E"),
    radial-gradient(rgba(245, 158, 11, 0.25) 1.2px, transparent 1.2px);
  background-size: 30px 50px;
  background-position: center center, 0 0;
  background-repeat: repeat, repeat;
  animation: patternMove 40s linear infinite;
}

@keyframes patternMove {
  to { background-position: center center, 30px 50px; }
}

/* ===== Base Animations ===== */
@keyframes float {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-10px); }
}

@keyframes pulseSlow {
  0%, 100% { opacity: 0.2; transform: translate(-50%, -50%) scale(1); }
  50% { opacity: 0.4; transform: translate(-50%, -50%) scale(1.15); }
}

@keyframes spinSlow {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.animate-float {
  animation: float 4s ease-in-out infinite;
}

.animate-pulse-slow {
  animation: pulseSlow 6s ease-in-out infinite;
}

.animate-spin-slow {
  animation: spinSlow 20s linear infinite;
}

/* ===== Scroll Reveal ===== */
.reveal {
  opacity: 0;
  transform: translateY(40px);
  filter: blur(6px);
  transition:
    opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1) var(--delay, 0ms),
    transform 0.9s cubic-bezier(0.22, 1, 0.36, 1) var(--delay, 0ms),
    filter 0.9s cubic-bezier(0.22, 1, 0.36, 1) var(--delay, 0ms);
  will-change: opacity, transform;
}
.reveal-down  { transform: translateY(-30px); }
.reveal-scale { transform: translateY(40px) scale(0.92); }

.reveal.is-visible {
  opacity: 1;
  transform: none;
  filter: blur(0);
}

/* ===== Product card: animate ពេល render (មិនពឹងលើ observer → ប្តូរទំព័រមិនបាត់) ===== */
.product-card {
  animation: cardIn 0.6s cubic-bezier(0.22, 1, 0.36, 1) backwards;
}
@keyframes cardIn {
  from { opacity: 0; transform: translateY(30px) scale(0.95); }
  to   { opacity: 1; transform: none; }
}

/* ===== Category card: clickable + active state (ប្រើ data-attr កុំប៉ះ class reveal) ===== */
#categories [data-active] {
  cursor: pointer;
}
#categories [data-active="true"] {
  border-color: rgba(245, 158, 11, 0.9);
  box-shadow: 0 0 30px rgba(245, 158, 11, 0.35);
}

/* ===== Shimmer ចំណងជើង ===== */
.shimmer-text {
  background-image: linear-gradient(90deg, #fde68a, #fbbf24, #f59e0b, #fbbf24, #fde68a);
  background-size: 200% auto;
  animation: shimmer 4s linear infinite;
  filter: drop-shadow(0 0 15px rgba(245, 158, 11, 0.5));
}
@keyframes shimmer {
  to { background-position: 200% center; }
}

/* ===== Glow text ===== */
.animate-glow-text {
  animation: glowText 3s ease-in-out infinite;
}
@keyframes glowText {
  0%, 100% { text-shadow: 0 0 6px rgba(245, 158, 11, 0.3); }
  50%      { text-shadow: 0 0 18px rgba(245, 158, 11, 0.9); }
}

/* ===== Ambient spheres រសាត់ថ្មមៗ ===== */
.hero-pattern > div.absolute:nth-of-type(2) { animation: drift1 14s ease-in-out infinite; }
.hero-pattern > div.absolute:nth-of-type(3) { animation: drift2 18s ease-in-out infinite; }
@keyframes drift1 {
  0%, 100% { transform: translate(0, 0); }
  50%      { transform: translate(60px, 40px); }
}
@keyframes drift2 {
  0%, 100% { transform: translate(0, 0); }
  50%      { transform: translate(-70px, -30px); }
}

/* ===== ប៊ូតុង shine ===== */
.btn-shine {
  position: relative;
  overflow: hidden;
}
.btn-shine::after {
  content: '';
  position: absolute;
  top: 0;
  left: -75%;
  width: 50%;
  height: 100%;
  background: linear-gradient(120deg, transparent, rgba(255, 255, 255, 0.45), transparent);
  transform: skewX(-20deg);
  pointer-events: none;
}
.btn-shine:hover::after {
  animation: shine 0.9s ease;
}
@keyframes shine {
  to { left: 130%; }
}

/* ===== Divider លាតចេញពីកណ្តាល ===== */
.khmer-divider > div:first-child,
.khmer-divider > div:last-child {
  transform-origin: center;
  animation: growLine 1.4s cubic-bezier(0.22, 1, 0.36, 1) 0.8s both;
}
@keyframes growLine {
  from { transform: scaleX(0); opacity: 0; }
  to   { transform: scaleX(1); opacity: 1; }
}

/* ===== គោរព user ដែលបិទ animation ===== */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
  .reveal { opacity: 1; transform: none; filter: none; }
}
</style>