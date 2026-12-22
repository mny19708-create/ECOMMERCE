<template>
  <div class="p-6 max-w-7xl mx-auto space-y-6 font-khmer bg-[#0D0B08] min-h-screen text-amber-50">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-amber-600/20 pb-6">
      <div>
        <p class="text-xs text-amber-400 tracking-wider mb-1">❖ ទីផ្សារ</p>
        <h1 class="text-2xl sm:text-3xl font-bold text-white">គ្រប់គ្រងប្រូម៉ូសិន (Manage Promotions)</h1>
        <p class="text-xs text-amber-200/60 mt-1">គ្រប់គ្រងកូដបញ្ចុះតម្លៃ (Coupon) និងកំណត់ផលិតផល</p>
      </div>
      <button @click="openModal()" class="bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-amber-600/20 active:scale-95 transition">
        + បន្ថែម Coupon ថ្មី
      </button>
    </div>

    <div v-if="errorMsg" class="bg-red-950/60 border border-red-500/40 text-red-300 p-3.5 rounded-xl text-xs">{{ errorMsg }}</div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div class="bg-[#15120D] p-5 rounded-2xl border border-amber-600/30">
        <span class="text-xs text-amber-200/60 font-bold">Coupon កំពុងដំណើរការ</span>
        <h2 class="text-2xl font-black text-amber-400 mt-1">{{ activeCount }}</h2>
      </div>
      <div class="bg-[#15120D] p-5 rounded-2xl border border-amber-600/30">
        <span class="text-xs text-amber-200/60 font-bold">Coupon សរុប</span>
        <h2 class="text-2xl font-black text-white mt-1">{{ promotions.length }}</h2>
      </div>
      <div class="bg-[#15120D] p-5 rounded-2xl border border-amber-600/30">
        <span class="text-xs text-amber-200/60 font-bold">ការប្រើប្រាស់ Coupon សរុប</span>
        <h2 class="text-2xl font-black text-emerald-400 mt-1">{{ totalUsed }} ដង</h2>
      </div>
    </div>

    <div class="bg-[#15120D] border border-amber-600/30 rounded-2xl overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-amber-950/40 border-b border-amber-600/25 text-[11px] uppercase text-amber-200/70 font-semibold">
              <th class="p-4">កូដ (Code)</th>
              <th class="p-4">ផលិតផល</th>
              <th class="p-4">បញ្ចុះ</th>
              <th class="p-4">កម្រិតទាប / អតិបរមា</th>
              <th class="p-4">ការប្រើ</th>
              <th class="p-4">រយៈពេល</th>
              <th class="p-4">ស្ថានភាព</th>
              <th class="p-4 text-right">សកម្មភាព</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-amber-600/10 text-xs sm:text-sm text-amber-100">
            <tr v-for="p in promotions" :key="p.id" class="hover:bg-amber-500/5">
              <td class="p-4 font-bold text-white tracking-wider">{{ p.code }}</td>
              <td class="p-4 text-xs max-w-[280px]">
                <span
                  v-if="!isSelectedPromo(p)"
                  class="inline-block px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-600/30 text-amber-200"
                >
                  ទាំងអស់ (All)
                </span>
                <span v-else-if="!promoProductNames(p).length" class="text-amber-200/50">មិនទាន់ជ្រើស</span>
                <div v-else class="flex flex-wrap gap-1.5">
                  <span
                    v-for="(name, i) in promoProductNames(p)"
                    :key="i"
                    class="inline-block px-2 py-0.5 rounded-md bg-amber-950/60 border border-amber-600/30 text-amber-200"
                  >
                    {{ name }}
                  </span>
                </div>
              </td>
              <td class="p-4 font-bold text-amber-400">{{ p.discount_percent }}%</td>
              <td class="p-4 text-xs">
                <div>ទិញយ៉ាងតិច ${{ Number(p.min_order || 0).toFixed(2) }}</div>
                <div class="text-amber-200/60">បញ្ចុះអតិបរមា {{ p.max_discount != null ? '$' + Number(p.max_discount).toFixed(2) : 'គ្មានកំណត់' }}</div>
              </td>
              <td class="p-4">{{ p.used_count }} / {{ p.usage_limit ?? '∞' }}</td>
              <td class="p-4 text-xs">{{ fmt(p.starts_at) || 'ចាប់ពីឥឡូវ' }} → {{ fmt(p.ends_at) || 'គ្មានកំណត់' }}</td>
              <td class="p-4">
                <button @click="toggle(p)" class="px-2.5 py-1 rounded-full text-xs font-medium border"
                  :class="p.is_active ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30' : 'bg-red-950/60 text-red-300 border-red-500/30'">
                  {{ p.is_active ? 'កំពុងដំណើរការ' : 'បានបិទ' }}
                </button>
              </td>
              <td class="p-4 text-right space-x-3 whitespace-nowrap">
                <button @click="openModal(p)" class="text-amber-400 font-semibold hover:underline">កែប្រែ</button>
                <button @click="deletePromo(p)" class="text-red-400 font-semibold hover:underline">លុប</button>
              </td>
            </tr>
            <tr v-if="!promotions.length && !loading">
              <td colspan="8" class="p-10 text-center text-amber-200/50">មិនទាន់មាន Coupon ទេ</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="showModal" class="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" @click.self="showModal = false">
      <form @submit.prevent="save" class="bg-[#15120D] border border-amber-600/30 rounded-2xl p-6 w-full max-w-lg space-y-4 max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between">
          <h3 class="font-bold text-white">{{ editingId ? 'កែប្រែ Coupon' : 'បន្ថែម Coupon ថ្មី' }}</h3>
          <button type="button" @click="showModal = false" class="text-amber-300/60 hover:text-white text-lg">✕</button>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <label class="text-xs text-amber-200/70">កូដ (A-Z, 0-9)
            <input v-model.trim="form.code" required maxlength="50" class="mt-1 w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 uppercase outline-none focus:border-amber-400" placeholder="ANGKOR10" />
          </label>
          <label class="text-xs text-amber-200/70">បញ្ចុះ (%)
            <input v-model.number="form.discount_percent" type="number" min="0.01" max="100" step="0.01" required class="mt-1 w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" />
          </label>
          <label class="text-xs text-amber-200/70">ទិញយ៉ាងតិច ($)
            <input v-model.number="form.min_order" type="number" min="0" step="0.01" class="mt-1 w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" />
          </label>
          <label class="text-xs text-amber-200/70">បញ្ចុះអតិបរមា ($) <span class="text-amber-200/40">(ទទេ = គ្មានកំណត់)</span>
            <input v-model="form.max_discount" type="number" min="0" step="0.01" class="mt-1 w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" />
          </label>
          <label class="text-xs text-amber-200/70">ចំនួនប្រើអតិបរមា <span class="text-amber-200/40">(ទទេ = គ្មានកំណត់)</span>
            <input v-model="form.usage_limit" type="number" min="1" step="1" class="mt-1 w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" />
          </label>
          <label class="text-xs text-amber-200/70">ស្ថានភាព
            <select v-model="form.is_active" class="mt-1 w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400">
              <option :value="true">កំពុងដំណើរការ</option>
              <option :value="false">បិទ</option>
            </select>
          </label>
          <label class="text-xs text-amber-200/70">ចាប់ផ្ដើម
            <input v-model="form.starts" type="date" class="mt-1 w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" />
          </label>
          <label class="text-xs text-amber-200/70">ផុតកំណត់ (ដល់ចុងថ្ងៃ)
            <input v-model="form.ends" type="date" class="mt-1 w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" />
          </label>
        </div>

        <!-- Product Selection -->
        <div class="space-y-2 border-t border-amber-600/20 pt-4">
          <label class="block text-xs text-amber-200/70">អនុវត្តលើផលិតផល</label>
          <select v-model="form.apply_to" class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-xs text-amber-50 outline-none focus:border-amber-400">
            <option value="all">ផលិតផលទាំងអស់ (All Products)</option>
            <option value="selected">ជ្រើសរើសផលិតផលជាក់លាក់ (Selected Products)</option>
          </select>

          <div v-if="form.apply_to === 'selected'" class="space-y-2 pt-1">
            <div class="flex items-center justify-between gap-2">
              <input
                v-model.trim="productSearch"
                type="text"
                placeholder="ស្វែងរកឈ្មោះផលិតផល..."
                class="flex-1 bg-[#0D0B08] border border-amber-600/30 rounded-xl px-3 py-2 text-xs text-amber-50 placeholder-amber-900/60 outline-none focus:border-amber-400"
              />
              <button type="button" @click="selectAllFiltered" class="text-[11px] text-amber-400 hover:underline whitespace-nowrap">ជ្រើសទាំងអស់</button>
              <button type="button" @click="form.product_ids = []" class="text-[11px] text-amber-200/60 hover:underline whitespace-nowrap">សម្អាត</button>
            </div>

            <div class="max-h-44 overflow-y-auto rounded-xl border border-amber-600/25 bg-[#0D0B08] divide-y divide-amber-600/10">
              <label
                v-for="prod in filteredProducts"
                :key="prod.id"
                class="flex items-center justify-between gap-3 px-3 py-2 text-xs cursor-pointer hover:bg-amber-500/5"
              >
                <span class="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    :value="Number(prod.id)"
                    v-model="form.product_ids"
                    class="accent-amber-500 rounded"
                  />
                  <span class="truncate text-amber-50 font-medium">{{ prod.name }}</span>
                </span>
                <span class="text-amber-400 shrink-0">${{ Number(prod.price || 0).toFixed(2) }}</span>
              </label>
              <div v-if="!filteredProducts.length" class="p-4 text-center text-xs text-amber-200/50">
                មិនរកឃើញផលិតផល
              </div>
            </div>
            <p class="text-[11px] text-amber-300/80">បានជ្រើសរើស៖ <b>{{ form.product_ids.length }}</b> ផលិតផល</p>
          </div>
        </div>

        <p v-if="formError" class="text-xs text-red-400">{{ formError }}</p>
        <div class="flex justify-end gap-3">
          <button type="button" @click="showModal = false" class="px-4 py-2.5 rounded-xl font-semibold border border-amber-600/30 text-amber-200 hover:bg-amber-500/10">បោះបង់</button>
          <button :disabled="saving" class="px-4 py-2.5 rounded-xl font-bold bg-amber-500 text-slate-950 disabled:opacity-50">{{ saving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុក' }}</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import api from '@/services/api'
import discountService from '@/services/discountService'
import { toProduct, unwrapList } from '@/services/normalizers'

const promotions = ref([])
const products = ref([])
const productSearch = ref('')
const loading = ref(true)
const errorMsg = ref('')
const showModal = ref(false)
const editingId = ref(null)
const saving = ref(false)
const formError = ref('')

const emptyForm = () => ({
  code: '',
  discount_percent: 10,
  min_order: 0,
  max_discount: '',
  usage_limit: '',
  is_active: true,
  starts: '',
  ends: '',
  apply_to: 'all',
  product_ids: []
})
const form = reactive(emptyForm())

const activeCount = computed(() => promotions.value.filter((p) => p.is_active).length)
const totalUsed = computed(() => promotions.value.reduce((n, p) => n + Number(p.used_count || 0), 0))
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '')
const toInputDate = (d) => (d ? new Date(d).toLocaleDateString('en-CA') : '')

const productMap = computed(() => {
  const map = new Map()
  for (const prod of products.value) map.set(Number(prod.id), prod.name)
  return map
})

const filteredProducts = computed(() => {
  const q = productSearch.value.trim().toLowerCase()
  if (!q) return products.value
  return products.value.filter((prod) => String(prod.name || '').toLowerCase().includes(q))
})

const selectAllFiltered = () => {
  const set = new Set(form.product_ids.map(Number))
  for (const prod of filteredProducts.value) set.add(Number(prod.id))
  form.product_ids = Array.from(set)
}

// ---------- ទាញ product ids ពី Promotion (គាំទ្រទម្រង់ API ច្រើនបែប) ----------
const idFromItem = (x) =>
  Number(x !== null && typeof x === 'object' ? (x.product_id ?? x.productId ?? x.id) : x)

const extractProductIds = (promo) => {
  if (!promo) return []
  const sources = [
    promo.product_ids,
    promo.productIds,
    promo.products,
    promo.discount_products,
    promo.applicable_products,
    promo.items
  ]
  for (let src of sources) {
    if (typeof src === 'string' && src.trim()) {
      try {
        src = JSON.parse(src)
      } catch {
        src = src.split(',').map((s) => s.trim()).filter(Boolean)
      }
    }
    if (Array.isArray(src) && src.length) {
      return src.map(idFromItem).filter((n) => Number.isFinite(n))
    }
  }
  return []
}

const isSelectedPromo = (promo) =>
  promo?.apply_to === 'selected' || extractProductIds(promo).length > 0

const promoProductNames = (promo) =>
  extractProductIds(promo).map((id) => productMap.value.get(id) || `#${id}`)

const formatPromoProducts = (promo) => {
  const ids = extractProductIds(promo)
  if (!isSelectedPromo(promo)) return 'ទាំងអស់ (All)'
  if (!ids.length) return 'មិនទាន់ជ្រើស'
  const names = ids.map((id) => productMap.value.get(id) || `#${id}`)
  if (names.length <= 2) return names.join(', ')
  return `${names.slice(0, 2).join(', ')} (+${names.length - 2})`
}

const loadProducts = async () => {
  try {
    const res = await api.get('/products')
    products.value = unwrapList(res).map(toProduct)
  } catch (err) {
    console.error('Error fetching products for promotions:', err)
    products.value = []
  }
}

const load = async () => {
  try {
    errorMsg.value = ''
    const [promoRes] = await Promise.all([discountService.getAll(), loadProducts()])
    promotions.value = unwrapList(promoRes)
  } catch (err) {
    console.error('Error fetching promotions:', err)
    promotions.value = []
    errorMsg.value = err.response?.data?.message || 'មិនអាចទាញយកបញ្ជី Coupon បានទេ!'
  } finally {
    loading.value = false
  }
}
onMounted(load)

const openModal = async (p = null) => {
  formError.value = ''
  productSearch.value = ''
  editingId.value = p?.id ?? null

  // បើបញ្ជី (list) មិនមាន product ids សាកទាញលម្អិត Coupon តែមួយ
  let src = p
  if (p && p.apply_to === 'selected' && !extractProductIds(p).length) {
    try {
      const res = await api.get(`/discounts/${p.id}`)
      const detail = res?.data?.data ?? res?.data
      if (detail && typeof detail === 'object' && !Array.isArray(detail)) {
        src = { ...p, ...detail }
      }
    } catch (err) {
      console.warn('[Promotions] cannot load discount detail:', err?.message)
    }
  }

  const existingIds = src ? extractProductIds(src) : []
  Object.assign(form, emptyForm(), src && {
    code: src.code,
    discount_percent: Number(src.discount_percent),
    min_order: Number(src.min_order || 0),
    max_discount: src.max_discount ?? '',
    usage_limit: src.usage_limit ?? '',
    is_active: !!src.is_active,
    starts: toInputDate(src.starts_at),
    ends: toInputDate(src.ends_at),
    apply_to: isSelectedPromo(src) ? 'selected' : 'all',
    product_ids: existingIds
  })
  showModal.value = true
}

const numOrNull = (v) => (v === '' || v == null ? null : Number(v))

const save = async () => {
  if (form.apply_to === 'selected' && !form.product_ids.length) {
    formError.value = 'សូមជ្រើសរើសផលិតផលយ៉ាងតិច ១ មុខ!'
    return
  }
  saving.value = true
  formError.value = ''
  try {
    const productIds = form.apply_to === 'selected' ? form.product_ids.map(Number) : []
    const payload = {
      code: form.code,
      discount_percent: form.discount_percent,
      min_order: form.min_order || 0,
      max_discount: numOrNull(form.max_discount),
      usage_limit: numOrNull(form.usage_limit),
      is_active: form.is_active,
      starts_at: form.starts ? new Date(`${form.starts}T00:00:00`).toISOString() : null,
      ends_at: form.ends ? new Date(`${form.ends}T23:59:59`).toISOString() : null,
      apply_to: form.apply_to,
      product_ids: productIds
    }
    const wasEditingId = editingId.value
    if (wasEditingId) await discountService.update(wasEditingId, payload)
    else await discountService.create(payload)
    showModal.value = false
    await load()

    // ពិនិត្យថា backend ពិតជារក្សាទុក/ផ្ញើ product ids មកវិញ
    if (payload.apply_to === 'selected') {
      const saved = promotions.value.find((x) =>
        wasEditingId ? x.id === wasEditingId : String(x.code).toUpperCase() === String(payload.code).toUpperCase()
      )
      if (saved && !extractProductIds(saved).length) {
        errorMsg.value =
          'ប្រុងប្រយ័ត្ន៖ Backend មិនបានរក្សាទុក ឬមិនបានបញ្ជូន product_ids / apply_to មកវិញ (ត្រូវកែ API ផង)។'
      }
    }
  } catch (err) {
    formError.value = err.response?.data?.message || 'មិនអាចរក្សាទុកបានទេ!'
  } finally {
    saving.value = false
  }
}

const toggle = async (p) => {
  try {
    errorMsg.value = ''
    await discountService.update(p.id, { is_active: !p.is_active })
    await load()
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'មិនអាចប្តូរស្ថានភាពបានទេ!'
  }
}

const deletePromo = async (p) => {
  if (!confirm(`តើអ្នកពិតជាចង់លុប Coupon ${p.code} មែនទេ?`)) return
  try {
    errorMsg.value = ''
    await discountService.delete(p.id)
    promotions.value = promotions.value.filter((x) => x.id !== p.id)
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'មិនអាចលុប Coupon បានទេ!'
  }
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');
.font-khmer { font-family: 'Kantumruy Pro', sans-serif; }
</style>