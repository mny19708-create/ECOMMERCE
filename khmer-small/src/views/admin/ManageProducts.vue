<!-- src/views/admin/ManageProducts.vue -->
<template>
  <div class="p-6 max-w-7xl mx-auto space-y-6 font-khmer bg-[#0D0B08] min-h-screen text-amber-50">
    
    <!-- Top Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-amber-600/20 pb-6">
      <div>
        <p class="text-xs text-amber-400 tracking-wider mb-1">❖ ប្រតិបត្តិការលក់</p>
        <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">គ្រប់គ្រងផលិតផល (Manage Products)</h1>
      </div>
      <button 
        @click="openAddModal"
        class="bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 text-slate-950 px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-amber-600/20 transition active:scale-95 flex items-center justify-center gap-2"
      >
        <span>+ បន្ថែមផលិតផលថ្មី</span>
      </button>
    </div>

    <!-- Filter & Search Bar -->
    <div class="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
      <div class="flex flex-col sm:flex-row gap-3 w-full lg:max-w-2xl">
        <div class="relative w-full sm:flex-1">
          <input 
            v-model.trim="searchQuery" 
            type="text" 
            placeholder="ស្វែងរកឈ្មោះផលិតផល..." 
            class="w-full bg-[#15120D] border border-amber-600/30 focus:border-amber-400 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-amber-50 placeholder-amber-900/60 outline-none transition"
          />
        </div>
        <select
          v-model="selectedCategory"
          class="bg-[#15120D] border border-amber-600/30 focus:border-amber-400 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-amber-50 outline-none transition min-w-[200px]"
        >
          <option value="">ប្រភេទទាំងអស់ (All Categories)</option>
          <option v-for="c in categories" :key="c.id" :value="String(c.id)">
            {{ c.name }}
          </option>
        </select>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <label class="flex items-center gap-2 text-xs text-amber-200/80 cursor-pointer select-none">
          <input type="checkbox" v-model="onlyLow" class="accent-amber-500" />
          ស្តុកទាបតែប៉ុណ្ណោះ ({{ lowCount }})
        </label>
        <div class="text-xs text-amber-300/70 bg-amber-950/40 border border-amber-600/30 px-3.5 py-2 rounded-xl">
          ផលិតផលសរុប៖ <span class="font-bold text-amber-400">{{ filteredProducts.length }} មុខ</span>
        </div>
      </div>
    </div>

    <!-- Alert Message -->
    <div v-if="errorMsg" class="bg-red-950/60 border border-red-500/40 text-red-300 p-3.5 rounded-xl text-xs">
      {{ errorMsg }}
    </div>

    <!-- Products Table -->
    <div class="bg-[#15120D] border border-amber-600/30 rounded-2xl shadow-xl overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-amber-950/40 border-b border-amber-600/25 text-[11px] uppercase text-amber-200/70 font-semibold">
              <th class="p-4">រូបភាព</th>
              <th class="p-4">ឈ្មោះផលិតផល</th>
              <th class="p-4">ប្រភេទ (Category)</th>
              <th class="p-4">តម្លៃ ($)</th>
              <th class="p-4">ស្តុក (Stock)</th>
              <th class="p-4 text-right">សកម្មភាព</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-amber-600/10 text-xs sm:text-sm text-amber-100">
            <tr v-for="p in filteredProducts" :key="p.id" class="hover:bg-amber-500/5 transition">
              <td class="p-4">
                <div class="w-12 h-12 rounded-xl overflow-hidden bg-amber-950/50 border border-amber-600/20 flex items-center justify-center">
                  <img v-if="p.image || p.image_url" :src="p.image || p.image_url" class="w-full h-full object-cover" @error="(e) => e.target.style.display = 'none'" />
                  <span v-else class="text-amber-400 text-lg">🛍️</span>
                </div>
              </td>
              <td class="p-4 font-bold text-white">{{ p.name }}</td>
              <td class="p-4 text-amber-200/80">{{ getCategoryName(p) }}</td>
              <td class="p-4 font-bold text-amber-400">${{ Number(p.price || 0).toFixed(2) }}</td>
              <td class="p-4">
                <span class="px-2.5 py-1 rounded-full text-xs font-medium border" :class="stockClass(p)">
                  {{ p.stock }} {{ p.stock === 0 ? 'អស់ស្តុក' : isLow(p) ? 'ស្តុកទាប' : 'ក្នុងស្តុក' }}
                </span>
              </td>
              <td class="p-4 text-right space-x-3 whitespace-nowrap">
                <button @click="openStockModal(p)" class="text-emerald-400 font-semibold hover:underline">+ ស្តុក</button>
                <button @click="openEditModal(p)" class="text-amber-400 font-semibold hover:underline">កែប្រែ</button>
                <button v-if="auth.isAdmin" @click="deleteProduct(p.id)" class="text-red-400 font-semibold hover:underline">លុប</button>
              </td>
            </tr>
            <tr v-if="filteredProducts.length === 0">
              <td colspan="6" class="text-center py-10 text-amber-200/50">មិនរកឃើញផលិតផលឡើយ</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- PRODUCT ADD/EDIT MODAL -->
    <div v-if="showModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div class="bg-[#15120D] border border-amber-500/50 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative text-amber-50 space-y-5">
        
        <div class="flex items-center justify-between border-b border-amber-600/30 pb-3">
          <h3 class="font-bold text-lg text-amber-400">
            {{ isEditing ? 'កែប្រែព័ត៌មានផលិតផល' : 'បន្ថែមផលិតផលថ្មី' }}
          </h3>
          <button @click="closeModal" class="text-amber-300/60 hover:text-white text-lg">✕</button>
        </div>

        <form @submit.prevent="saveProduct" class="space-y-4 text-xs sm:text-sm">
          <div>
            <label class="block font-medium text-amber-200/80 mb-1">ឈ្មោះផលិតផល *</label>
            <input type="text" v-model.trim="form.name" placeholder="ឧ. កាបូបកំប្លោកខ្មែរ" class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" required />
          </div>

          <div>
            <label class="block font-medium text-amber-200/80 mb-1">ប្រភេទផលិតផល (Category) *</label>
            <select
              v-model="form.category_id"
              class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400"
              required
            >
              <option value="" disabled>-- ជ្រើសរើសប្រភេទ --</option>
              <option v-for="c in categories" :key="c.id" :value="String(c.id)">
                {{ c.name }}
              </option>
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-medium text-amber-200/80 mb-1">តម្លៃ ($) *</label>
              <input type="number" step="0.01" v-model.number="form.price" placeholder="15.00" class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" required />
            </div>
            <div>
              <label class="block font-medium text-amber-200/80 mb-1">ចំនួនស្តុក *</label>
              <input type="number" v-model.number="form.stock" placeholder="50" class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" required />
            </div>
          </div>

          <div>
            <label class="block font-medium text-amber-200/80 mb-1">តំណភ្ជាប់រូបភាព (Image URL)</label>
            <input type="text" v-model.trim="form.image" placeholder="https://example.com/image.jpg" class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" />
          </div>

          <div>
            <label class="block font-medium text-amber-200/80 mb-1">ការពិពណ៌នា</label>
            <textarea v-model.trim="form.description" rows="3" placeholder="ពិពណ៌នាអំពីផលិតផល..." class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400 resize-none"></textarea>
          </div>

          <div class="flex justify-end gap-3 pt-2">
            <button type="button" @click="closeModal" class="px-4 py-2.5 rounded-xl font-semibold border border-amber-600/30 text-amber-200 hover:bg-amber-500/10">បោះបង់</button>
            <button type="submit" :disabled="savingProduct" class="px-5 py-2.5 rounded-xl font-bold bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 hover:brightness-110 disabled:opacity-50">
              {{ savingProduct ? 'កំពុងរក្សាទុក...' : 'រក្សាទុក' }}
            </button>
          </div>
        </form>

      </div>
    </div>

    <!-- Restock Modal -->
    <div v-if="stockModal.open" class="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" @click.self="closeStockModal">
      <div class="bg-[#15120D] border border-amber-600/30 rounded-2xl p-6 w-full max-w-md space-y-4 max-h-[90vh] overflow-y-auto">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 class="font-bold text-white">គ្រប់គ្រងស្តុក</h3>
            <p class="text-xs text-amber-200/70 mt-0.5">{{ stockModal.product?.name }}</p>
          </div>
          <button @click="closeStockModal" class="text-amber-300/60 hover:text-white text-lg">✕</button>
        </div>

        <p class="text-sm">ស្តុកបច្ចុប្បន្ន៖ <span class="font-bold text-amber-400">{{ stockModal.product?.stock }}</span></p>

        <div class="flex rounded-xl overflow-hidden border border-amber-600/30 text-xs font-semibold">
          <button type="button" @click="stockModal.mode = 'add'" class="flex-1 py-2" :class="stockModal.mode === 'add' ? 'bg-emerald-600 text-white' : 'text-amber-200/70'">+ បន្ថែមស្តុក</button>
          <button type="button" @click="stockModal.mode = 'reduce'" class="flex-1 py-2" :class="stockModal.mode === 'reduce' ? 'bg-red-600 text-white' : 'text-amber-200/70'">− កាត់ស្តុក (ខូច/បាត់)</button>
        </div>

        <div>
          <label class="block text-xs text-amber-200/70 mb-1">ចំនួន</label>
          <input type="number" min="1" step="1" v-model.number="stockModal.qty" class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" />
          <p class="text-xs text-amber-300/70 mt-1">ស្តុកក្រោយកែ៖ <span class="font-bold" :class="stockAfter < 0 ? 'text-red-400' : 'text-emerald-400'">{{ stockAfter }}</span></p>
        </div>
        <div>
          <label class="block text-xs text-amber-200/70 mb-1">កំណត់ចំណាំ (មិនបង្ខំ)</label>
          <input type="text" maxlength="300" v-model.trim="stockModal.note" placeholder="ឧ. ទទួលទំនិញពីអ្នកផ្គត់ផ្គង់" class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-amber-50 outline-none focus:border-amber-400" />
        </div>
        <p v-if="stockModal.error" class="text-xs text-red-400">{{ stockModal.error }}</p>

        <div class="flex justify-end gap-3">
          <button type="button" @click="closeStockModal" class="px-4 py-2.5 rounded-xl font-semibold border border-amber-600/30 text-amber-200 hover:bg-amber-500/10">បោះបង់</button>
          <button type="button" @click="submitStock" :disabled="stockModal.saving || !validQty || stockAfter < 0" class="px-4 py-2.5 rounded-xl font-bold bg-amber-500 text-slate-950 disabled:opacity-50">
            {{ stockModal.saving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុក' }}
          </button>
        </div>

        <div class="border-t border-amber-600/20 pt-3">
          <p class="text-xs font-semibold text-amber-200/80 mb-2">ប្រវត្តិស្តុក (ការកែដោយដៃ)</p>
          <p v-if="!stockModal.history.length" class="text-xs text-amber-200/50">មិនទាន់មានប្រវត្តិ</p>
          <ul class="space-y-1.5 max-h-48 overflow-y-auto">
            <li v-for="h in stockModal.history" :key="h.id" class="text-xs flex items-center justify-between gap-3 bg-amber-950/30 rounded-lg px-3 py-2">
              <span>
                <b :class="h.delta > 0 ? 'text-emerald-400' : 'text-red-400'">{{ h.delta > 0 ? '+' : '' }}{{ h.delta }}</b>
                → {{ h.stock_after }}
                <span v-if="h.note" class="text-amber-200/60"> · {{ h.note }}</span>
              </span>
              <span class="text-amber-200/50 whitespace-nowrap">{{ h.user_name || '-' }} · {{ fmtDate(h.created_at) }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import api from '@/services/api'
import { toProduct, unwrapList } from '@/services/normalizers'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

const products = ref([])
const categories = ref([])
const selectedCategory = ref('')
const searchQuery = ref('')
const errorMsg = ref('')
const showModal = ref(false)
const savingProduct = ref(false)
const isEditing = ref(false)
const currentId = ref(null)

const form = reactive({
  name: '',
  category_id: '',
  price: 0,
  stock: 10,
  image: '',
  description: ''
})

const getCategoryId = (p) =>
  p?.category_id ?? p?.categoryId ?? p?.category?.id ?? p?.category?.category_id ?? ''

const categoryMap = computed(() => {
  const map = new Map()
  for (const c of categories.value) {
    map.set(String(c.id), c.name)
  }
  return map
})

const getCategoryName = (p) => {
  const id = getCategoryId(p)
  if (id !== '' && categoryMap.value.has(String(id))) {
    return categoryMap.value.get(String(id))
  }
  return p?.category_name || p?.category?.name || '-'
}

const fetchCategories = async () => {
  try {
    const res = await api.get('/categories')
    const rawList = unwrapList(res)
    categories.value = rawList
      .map((c) => ({
        id: c.id ?? c.category_id,
        name: c.name ?? c.category_name ?? c.title ?? 'គ្មានឈ្មោះ'
      }))
      .filter((c) => c.id != null)
  } catch (err) {
    console.error('Error fetching categories:', err)
    categories.value = []
  }
}

const fetchProducts = async () => {
  try {
    errorMsg.value = ''
    const res = await api.get('/products')
    const rawList = unwrapList(res)
    products.value = rawList.map(toProduct)
  } catch (err) {
    console.error('Error fetching products:', err)
    products.value = []
    errorMsg.value = err.response?.data?.message || 'មិនអាចទាញយកបញ្ជីផលិតផលបានទេ!'
  }
}

onMounted(async () => {
  await fetchCategories()
  await fetchProducts()
})

const onlyLow = ref(false)
const isLow = (p) => p.stock <= (p.lowStockThreshold ?? 5)
const lowCount = computed(() => products.value.filter(isLow).length)
const stockClass = (p) =>
  p.stock === 0
    ? 'bg-red-950/60 text-red-300 border-red-500/30'
    : isLow(p)
      ? 'bg-amber-950/60 text-amber-300 border-amber-500/40'
      : 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'

const filteredProducts = computed(() => {
  const query = searchQuery.value.toLowerCase().trim()
  let list = products.value
  if (onlyLow.value) list = list.filter(isLow)
  if (selectedCategory.value !== '') {
    list = list.filter((p) => String(getCategoryId(p)) === String(selectedCategory.value))
  }
  if (!query) return list
  return list.filter((p) => p.name && p.name.toLowerCase().includes(query))
})

// ---- restock ----
const stockModal = reactive({ open: false, product: null, mode: 'add', qty: 1, note: '', saving: false, error: '', history: [] })
const validQty = computed(() => Number.isInteger(stockModal.qty) && stockModal.qty > 0)
const stockAfter = computed(() => (stockModal.product?.stock ?? 0) + (stockModal.mode === 'add' ? 1 : -1) * (Number(stockModal.qty) || 0))
const fmtDate = (d) => new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

const loadHistory = async (id) => {
  try {
    const res = await api.get(`/admin/products/${id}/stock-history`, { params: { limit: 20 } })
    stockModal.history = res.data?.data ?? []
  } catch {
    stockModal.history = []
  }
}

const openStockModal = (p) => {
  Object.assign(stockModal, { open: true, product: p, mode: 'add', qty: 1, note: '', saving: false, error: '', history: [] })
  loadHistory(p.id)
}
const closeStockModal = () => { stockModal.open = false }

const submitStock = async () => {
  if (!validQty.value || stockModal.saving) return
  stockModal.saving = true
  stockModal.error = ''
  try {
    const delta = (stockModal.mode === 'add' ? 1 : -1) * stockModal.qty
    const res = await api.post(`/admin/products/${stockModal.product.id}/stock`, { delta, note: stockModal.note || undefined })
    const newStock = res.data?.data?.stock_quantity
    const target = products.value.find((x) => x.id === stockModal.product.id)
    if (target && newStock != null) target.stock = Number(newStock)
    stockModal.product = target ?? stockModal.product
    stockModal.qty = 1
    stockModal.note = ''
    await loadHistory(stockModal.product.id)
  } catch (err) {
    stockModal.error = err.response?.data?.message || 'មិនអាចកែស្តុកបានទេ!'
    fetchProducts()
  } finally {
    stockModal.saving = false
  }
}

const openAddModal = () => {
  isEditing.value = false
  currentId.value = null
  form.name = ''
  form.category_id = categories.value[0]?.id != null ? String(categories.value[0].id) : ''
  form.price = 0
  form.stock = 10
  form.image = ''
  form.description = ''
  showModal.value = true
}

const openEditModal = (p) => {
  isEditing.value = true
  currentId.value = p.id
  form.name = p.name
  const catId = getCategoryId(p)
  form.category_id = catId !== '' ? String(catId) : ''
  form.price = p.price
  form.stock = p.stock ?? p.stock_quantity ?? 10
  form.image = p.image || p.image_url || ''
  form.description = p.description || ''
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
}

const saveProduct = async () => {
  if (savingProduct.value) return
  savingProduct.value = true
  try {
    errorMsg.value = ''
    const parsedCatId = form.category_id === '' ? null : Number(form.category_id)
    const payload = {
      product_name: form.name,
      category_id: Number.isNaN(parsedCatId) ? form.category_id : parsedCatId,
      price: Number(form.price),
      stock_quantity: Number(form.stock),
      image_url: form.image,
      description: form.description
    }

    if (isEditing.value) {
      await api.put(`/products/${currentId.value}`, payload)
    } else {
      await api.post('/products', payload)
    }
    closeModal()
    await fetchProducts()
  } catch (err) {
    console.error('Error saving product:', err)
    errorMsg.value = err.response?.data?.message || 'មិនអាចរក្សាទុកផលិតផលបានទេ!'
    closeModal()
  } finally {
    savingProduct.value = false
  }
}

const deleteProduct = async (id) => {
  if (!confirm('តើអ្នកពិតជាចង់លុបផលិតផលនេះមែនទេ?')) return
  try {
    await api.delete(`/products/${id}`)
    products.value = products.value.filter(p => p.id !== id)
  } catch (err) {
    console.error('Error deleting product:', err)
    errorMsg.value = err.response?.data?.message || 'មិនអាចលុបផលិតផលបានទេ!'
  }
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');
.font-khmer {
  font-family: 'Kantumruy Pro', sans-serif;
}
</style>