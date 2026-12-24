<template>
  <div class="p-6 max-w-7xl mx-auto space-y-6 font-khmer bg-[#0f172a] min-h-screen text-slate-100">
    <!-- Header -->
    <div class="border-b border-slate-800 pb-4">
      <h1 class="text-2xl font-black tracking-wide text-amber-400 flex items-center gap-2">
        <span><img src="https://api.iconify.design/lucide/settings.svg?color=%23ffb800" width="30" alt="" style="display:inline"></span> ការកំណត់ប្រព័ន្ធ (Settings)
      </h1>
      <p class="text-xs text-slate-400 mt-1">កំណត់ព័ត៌មានហាង, គណនី Admin, Payment, និង Shipping Gateway ឱ្យបានត្រឹមត្រូវ</p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <!-- Settings Menu -->
      <div class="bg-slate-900/80 backdrop-blur-md p-4 rounded-2xl border border-slate-800 shadow-xl space-y-2 h-fit">
        <button 
          v-for="s in settingsMenu" 
          :key="s.id"
          @click="activeMenu = s.id"
          class="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 flex items-center gap-3"
          :class="activeMenu === s.id 
            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30 shadow-lg shadow-amber-500/5 font-bold' 
            : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'"
        >
          <img :src="iconUrl(s.icon)" width="20" alt="">
          <span>{{ s.label }}</span>
        </button>
      </div>

      <!-- Settings Content -->
      <div class="md:col-span-2 bg-slate-900/80 backdrop-blur-md p-6 rounded-2xl border border-slate-800 shadow-xl space-y-5">
        <p v-if="settingsLoadError" class="text-xs text-red-400">{{ settingsLoadError }}</p>
        
        <!-- Store Info Section -->
        <div v-if="activeMenu === 'store'" class="space-y-4">
          <h2 class="text-lg font-bold text-amber-400 border-b border-slate-800 pb-3 flex items-center gap-2">
            <img src="https://api.iconify.design/lucide/store.svg?color=%23ffb800" width="20" alt="" style="display:inline"> ព័ត៌មានហាង (Store Info)
          </h2>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1.5">ឈ្មោះហាង</label>
            <input 
              v-model.trim="storeInfo.name"
              type="text" 
              class="w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 focus:outline-none focus:border-amber-500 transition" 
            />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1.5">លេខទូរស័ព្ទទំនាក់ទំនង</label>
            <input 
              v-model.trim="storeInfo.phone"
              type="text" 
              class="w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 focus:outline-none focus:border-amber-500 transition" 
            />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1.5">អាសយដ្ឋាន</label>
            <textarea 
              v-model.trim="storeInfo.address"
              rows="2" 
              class="w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 focus:outline-none focus:border-amber-500 transition"
            ></textarea>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1.5">អ៊ីមែល</label>
            <input v-model.trim="storeInfo.email" type="email" class="w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 focus:outline-none focus:border-amber-500 transition" />
          </div>
          <p v-if="storeMessage" class="text-xs" :class="storeError ? 'text-red-400' : 'text-emerald-400'">{{ storeMessage }}</p>
          <div class="pt-2">
            <button :disabled="storeSaving" @click="saveStoreInfo" class="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold px-6 py-2.5 rounded-xl text-sm hover:from-amber-400 hover:to-amber-500 transition shadow-lg shadow-amber-500/20 disabled:opacity-50">
              {{ storeSaving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកការផ្លាស់ប្តូរ' }}
            </button>
          </div>
        </div>

        <!-- Admin Profile Section -->
        <div v-else-if="activeMenu === 'profile'" class="space-y-4">
          <h2 class="text-lg font-bold text-amber-400 border-b border-slate-800 pb-3">
            <img src="https://api.iconify.design/lucide/user.svg?color=%23ffb800" width="20" alt="" style="display:inline"> ប្រវត្តិរូប Admin
          </h2>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1.5">ឈ្មោះអ្នកប្រើប្រាស់</label>
            <input type="text" value="Ma Ny (Lead PM)" class="w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 focus:outline-none focus:border-amber-500" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1.5">អ៊ីមែល</label>
            <input type="email" value="admin@khmerhandmade.com" class="w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 focus:outline-none focus:border-amber-500" />
          </div>
          <button class="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold px-6 py-2.5 rounded-xl text-sm hover:from-amber-400 transition shadow-lg shadow-amber-500/20">
            អាប់ដេតប្រវត្តិរូប
          </button>
        </div>

        <!-- Roles & Permissions Section -->
        <div v-else-if="activeMenu === 'roles'" class="space-y-4">
          <h2 class="text-lg font-bold text-amber-400 border-b border-slate-800 pb-3">
            <img src="https://api.iconify.design/lucide/key-round.svg?color=%23ffb800" width="20" alt="" style="display:inline"> គ្រប់គ្រងសិទ្ធិប្រើប្រាស់ (Users & Roles)
          </h2>
          <p class="text-xs text-slate-400">ជ្រើសបុគ្គលិក រួចកំណត់ផ្នែកដែលអាចចូលប្រើបាន។ Admin នៅតែមានសិទ្ធិពេញលេញ។</p>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1.5">ជ្រើសរើសបុគ្គលិក</label>
            <select v-model="selectedStaffId" @change="selectStaff" class="w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 focus:outline-none focus:border-amber-500">
              <option value="" disabled>ជ្រើសរើសបុគ្គលិក</option>
              <option v-for="person in staff" :key="person.id" :value="String(person.id)">{{ person.full_name }} · {{ person.email }}</option>
            </select>
          </div>
          <p v-if="!staffLoading && !staff.length" class="text-xs text-slate-400">មិនទាន់មានបុគ្គលិកទេ។ សូមបង្កើតក្នុងផ្នែកគ្រប់គ្រងបុគ្គលិកជាមុន។</p>
          <p v-if="staffLoadError" class="text-xs text-red-400">{{ staffLoadError }}</p>
          <div v-if="selectedStaff" class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label v-for="permission in permissionOptions" :key="permission.id" class="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-sm text-slate-300">
              <input v-model="selectedPermissions" type="checkbox" :value="permission.id" class="rounded border-slate-700 text-amber-500 focus:ring-amber-500 bg-slate-950" />
              {{ permission.label }}
            </label>
          </div>
          <p v-if="roleMessage" class="text-xs" :class="roleError ? 'text-red-400' : 'text-emerald-400'">{{ roleMessage }}</p>
          <button v-if="selectedStaff" :disabled="roleSaving" @click="savePermissions" class="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold px-6 py-2.5 rounded-xl text-sm hover:from-amber-400 transition shadow-lg shadow-amber-500/20 disabled:opacity-50">
            {{ roleSaving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកសិទ្ធិ' }}
          </button>
        </div>

        <!-- Payment Gateway Section -->
        <div v-else-if="activeMenu === 'payment'" class="space-y-4">
          <h2 class="text-lg font-bold text-amber-400 border-b border-slate-800 pb-3">
            <img src="https://api.iconify.design/lucide/credit-card.svg?color=%23ffb800" width="20" alt="" style="display:inline"> ការកំណត់ទូទាត់ប្រាក់ (Payment Gateway)
          </h2>
          <p class="text-xs text-slate-400">ជ្រើសរើសវិធីទូទាត់ដែលអតិថិជនអាចប្រើនៅ Checkout។ ត្រូវបើកយ៉ាងតិចមួយវិធី។</p>
          <div class="space-y-3">
            <label class="flex items-center gap-3 p-4 rounded-xl border border-slate-800 bg-slate-950/40 text-sm text-slate-200">
              <input v-model="paymentMethods.khqr" type="checkbox" class="rounded border-slate-700 text-amber-500 focus:ring-amber-500 bg-slate-950" />
              KHQR Payment
            </label>
            <label class="flex items-center gap-3 p-4 rounded-xl border border-slate-800 bg-slate-950/40 text-sm text-slate-200">
              <input v-model="paymentMethods.cod" type="checkbox" class="rounded border-slate-700 text-amber-500 focus:ring-amber-500 bg-slate-950" />
              Cash on Delivery (COD)
            </label>
          </div>
          <p v-if="paymentMessage" class="text-xs" :class="paymentError ? 'text-red-400' : 'text-emerald-400'">{{ paymentMessage }}</p>
          <button :disabled="paymentSaving || (!paymentMethods.cod && !paymentMethods.khqr)" @click="savePaymentMethods" class="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold px-6 py-2.5 rounded-xl text-sm hover:from-amber-400 transition shadow-lg shadow-amber-500/20 disabled:opacity-50">
            {{ paymentSaving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកការកំណត់' }}
          </button>
        </div>

        <!-- Shipping Gateway Section -->
        <div v-else-if="activeMenu === 'shipping'" class="space-y-4">
          <h2 class="text-lg font-bold text-amber-400 border-b border-slate-800 pb-3">
            <img src="https://api.iconify.design/lucide/truck.svg?color=%23ffb800" width="20" alt="" style="display:inline"> ការកំណត់ដឹកជញ្ជូន (Shipping Gateway)
          </h2>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1.5">ថ្លៃសេវាដឹកជញ្ជូនស្តង់ដារ ($)</label>
            <input v-model.number="shippingFee" type="number" min="0" max="1000" step="0.01" class="w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 focus:outline-none focus:border-amber-500" />
          </div>
          <p v-if="shippingMessage" class="text-xs" :class="shippingError ? 'text-red-400' : 'text-emerald-400'">{{ shippingMessage }}</p>
          <button :disabled="shippingSaving" @click="saveShippingFee" class="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold px-6 py-2.5 rounded-xl text-sm hover:from-amber-400 transition shadow-lg shadow-amber-500/20 disabled:opacity-50">
            {{ shippingSaving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុក' }}
          </button>
        </div>

      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import api from '@/services/api'
import { unwrapList } from '@/services/normalizers'

const activeMenu = ref('store')
const storeInfo = reactive({ name: '', phone: '', email: '', address: '' })
const paymentMethods = reactive({ cod: true, khqr: true })
const storeSaving = ref(false)
const storeMessage = ref('')
const storeError = ref(false)
const paymentSaving = ref(false)
const paymentMessage = ref('')
const paymentError = ref(false)
const staff = ref([])
const staffLoading = ref(false)
const staffLoadError = ref('')
const settingsLoadError = ref('')
const selectedStaffId = ref('')
const selectedPermissions = ref([])
const roleSaving = ref(false)
const roleMessage = ref('')
const roleError = ref(false)
const shippingFee = ref(2)
const shippingSaving = ref(false)
const shippingMessage = ref('')
const shippingError = ref(false)
const selectedStaff = computed(() => staff.value.find((person) => String(person.id) === selectedStaffId.value) || null)
const permissionOptions = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'products', label: 'ផលិតផល' },
  { id: 'categories', label: 'ប្រភេទផលិតផល' },
  { id: 'orders', label: 'ការបញ្ជាទិញ និងដឹកជញ្ជូន' },
  { id: 'customers', label: 'អតិថិជន' },
  { id: 'reviews', label: 'មតិយោបល់' },
  { id: 'promotions', label: 'ប្រូម៉ូសិន' },
  { id: 'cms', label: 'មាតិកាគេហទំព័រ (CMS)' },
  { id: 'settings', label: 'ការកំណត់ប្រព័ន្ធ' },
  { id: 'reports', label: 'របាយការណ៍ និងវិភាគ' }
]
const iconUrl = (name) => `https://api.iconify.design/lucide/${name}.svg?color=%23ffb800`

const settingsMenu = [
  { id: 'store', label: 'ព័ត៌មានហាង (Store Info)', icon: 'store' },
  { id: 'profile', label: 'ប្រវត្តិរូប Admin', icon: 'user' },
  { id: 'roles', label: 'សិទ្ធិប្រើប្រាស់ (Roles)', icon: 'key-round' },
  { id: 'payment', label: 'ការកំណត់ទូទាត់ប្រាក់', icon: 'credit-card' },
  { id: 'shipping', label: 'ការកំណត់ដឹកជញ្ជូន', icon: 'truck' }
]

const loadShippingFee = async () => {
  try {
    const res = await api.get('/admin/settings/shipping')
    const fee = Number(res?.data?.data?.shipping_fee ?? res?.data?.shipping_fee)
    if (Number.isFinite(fee) && fee >= 0) shippingFee.value = fee
  } catch (error) {
    console.error('Failed to load shipping fee:', error)
  }
}

const saveShippingFee = async () => {
  shippingSaving.value = true
  shippingMessage.value = ''
  shippingError.value = false
  try {
    const res = await api.put('/admin/settings/shipping', { shipping_fee: shippingFee.value })
    const fee = Number(res?.data?.data?.shipping_fee ?? res?.data?.shipping_fee)
    if (Number.isFinite(fee)) shippingFee.value = fee
    shippingMessage.value = 'បានរក្សាទុកតម្លៃដឹកជញ្ជូនរួចរាល់'
  } catch (error) {
    shippingError.value = true
    shippingMessage.value = error.response?.data?.message || 'មិនអាចរក្សាទុកតម្លៃដឹកជញ្ជូនបានទេ'
  } finally {
    shippingSaving.value = false
  }
}

const loadSettings = async () => {
  try {
    const res = await api.get('/admin/settings')
    const data = res?.data?.data ?? res?.data
    Object.assign(storeInfo, data.store_info || {})
    Object.assign(paymentMethods, data.payment_methods || {})
  } catch (error) {
    console.error('Failed to load system settings:', error)
    settingsLoadError.value = error.response?.data?.message || 'មិនអាចទាញការកំណត់ប្រព័ន្ធបានទេ'
  }
}

const loadStaff = async () => {
  staffLoading.value = true
  staffLoadError.value = ''
  try {
    staff.value = unwrapList(await api.get('/admin/staff'))
    if (staff.value.length && !selectedStaffId.value) {
      selectedStaffId.value = String(staff.value[0].id)
      selectStaff()
    }
  } catch (error) {
    console.error('Failed to load staff permissions:', error)
    staffLoadError.value = error.response?.data?.message || 'មិនអាចទាញបញ្ជីបុគ្គលិកបានទេ'
  } finally {
    staffLoading.value = false
  }
}

const selectStaff = () => {
  selectedPermissions.value = [...(selectedStaff.value?.permissions || [])]
  roleMessage.value = ''
}

const saveStoreInfo = async () => {
  storeSaving.value = true
  storeMessage.value = ''
  storeError.value = false
  try {
    const res = await api.put('/admin/settings/store', storeInfo)
    Object.assign(storeInfo, res?.data?.data?.store_info ?? storeInfo)
    storeMessage.value = 'បានរក្សាទុកព័ត៌មានហាងរួចរាល់'
  } catch (error) {
    storeError.value = true
    storeMessage.value = error.response?.data?.message || 'មិនអាចរក្សាទុកព័ត៌មានហាងបានទេ'
  } finally {
    storeSaving.value = false
  }
}

const savePaymentMethods = async () => {
  paymentSaving.value = true
  paymentMessage.value = ''
  paymentError.value = false
  try {
    const res = await api.put('/admin/settings/payments', paymentMethods)
    Object.assign(paymentMethods, res?.data?.data?.payment_methods ?? paymentMethods)
    paymentMessage.value = 'បានរក្សាទុកវិធីទូទាត់រួចរាល់'
  } catch (error) {
    paymentError.value = true
    paymentMessage.value = error.response?.data?.message || 'មិនអាចរក្សាទុកវិធីទូទាត់បានទេ'
  } finally {
    paymentSaving.value = false
  }
}

const savePermissions = async () => {
  if (!selectedStaff.value) return
  roleSaving.value = true
  roleMessage.value = ''
  roleError.value = false
  try {
    const res = await api.put(`/admin/staff/${selectedStaff.value.id}`, { permissions: selectedPermissions.value })
    const updated = res?.data?.data ?? res?.data
    const index = staff.value.findIndex((person) => String(person.id) === selectedStaffId.value)
    if (index !== -1) staff.value[index] = updated
    selectedPermissions.value = [...(updated.permissions || [])]
    roleMessage.value = 'បានរក្សាទុកសិទ្ធិបុគ្គលិករួចរាល់'
  } catch (error) {
    roleError.value = true
    roleMessage.value = error.response?.data?.message || 'មិនអាចរក្សាទុកសិទ្ធិបានទេ'
  } finally {
    roleSaving.value = false
  }
}

onMounted(() => {
  loadShippingFee()
  loadSettings()
  loadStaff()
})
</script>