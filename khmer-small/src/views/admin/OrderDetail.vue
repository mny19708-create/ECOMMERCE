<!-- src/views/admin/OrderDetail.vue -->
<template>
  <div class="p-6 max-w-5xl mx-auto space-y-6 font-khmer bg-[#0D0B08] min-h-screen text-amber-50">
    
    <!-- Top Header & Back Button -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-amber-600/20 pb-6">
      <div class="flex items-center gap-3">
        <router-link to="/admin/orders" class="w-10 h-10 rounded-xl bg-[#15120D] border border-amber-600/30 flex items-center justify-center text-amber-400 hover:bg-amber-500/10 transition">
          ←
        </router-link>
        <div>
          <p class="text-xs text-amber-400 tracking-wider mb-1">❖ ប្រតិបត្តិការលក់</p>
          <h1 class="text-2xl font-bold text-white tracking-tight">ព័ត៌មានលម្អិតការបញ្ជាទិញ {{ order.orderNumber ? order.orderNumber : '#' + (order.id || orderId) }}</h1>
        </div>
      </div>

      <!-- Status Updater Dropdown -->
      <div class="flex items-center gap-3">
        <span class="text-xs text-amber-200/70">ស្ថានភាព៖</span>
        <select 
          v-model="order.status" 
          @change="updateStatus"
          class="bg-[#15120D] border border-amber-600/40 rounded-xl px-3 py-2 text-xs font-bold text-amber-300 outline-none cursor-pointer"
        >
          <option value="pending" :disabled="!canMove(prevStatus, 'pending')" class="bg-[#15120D] disabled:text-neutral-600 disabled:line-through">Pending (កំពុងរង់ចាំ)</option>
          <option value="confirmed" :disabled="!canMove(prevStatus, 'confirmed')" class="bg-[#15120D] disabled:text-neutral-600 disabled:line-through">Confirmed (បានបញ្ជាក់)</option>
          <option value="processing" :disabled="!canMove(prevStatus, 'processing')" class="bg-[#15120D] disabled:text-neutral-600 disabled:line-through">Processing (កំពុងរៀបចំ)</option>
          <option value="shipped" :disabled="!canMove(prevStatus, 'shipped')" class="bg-[#15120D] disabled:text-neutral-600 disabled:line-through">Shipped (កំពុងដឹក)</option>
          <option value="delivered" :disabled="!canMove(prevStatus, 'delivered')" class="bg-[#15120D] disabled:text-neutral-600 disabled:line-through">Delivered (បានដឹកដល់)</option>
          <option value="cancelled" :disabled="!canMove(prevStatus, 'cancelled')" class="bg-[#15120D] disabled:text-neutral-600 disabled:line-through">Cancelled (បានបោះបង់)</option>
        </select>
      </div>
    </div>

    <!-- Alert Message -->
    <div v-if="message.text" :class="message.isSuccess ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-red-950/60 border-red-500/40 text-red-300'" class="p-3.5 rounded-xl border text-xs">
      {{ message.text }}
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      
      <!-- Left 2 Cols: Order Items -->
      <div class="md:col-span-2 space-y-6">
        <div class="bg-[#15120D] border border-amber-600/30 p-6 rounded-2xl shadow-xl space-y-4">
          <h2 class="text-base font-bold text-white flex items-center gap-2">
            <span class="text-amber-500 text-xs">❖</span> មុខទំនិញក្នុងបញ្ជាទិញ
          </h2>

          <div class="divide-y divide-amber-600/10">
            <div v-for="item in (order.items || [])" :key="item.id" class="py-3.5 flex items-center justify-between gap-4">
              <div class="flex items-center gap-3">
                <div class="w-12 h-12 rounded-xl bg-amber-950/50 border border-amber-600/20 flex items-center justify-center shrink-0">
                  <img v-if="item.image || item.image_url" :src="item.image || item.image_url" class="w-full h-full object-cover rounded-xl" />
                  <span v-else class="text-amber-400">🛍️</span>
                </div>
                <div>
                  <p class="font-bold text-white text-sm">{{ item.name || item.product_name }}</p>
                  <p class="text-xs text-amber-300/60">ចំនួន៖ {{ item.quantity }} x ${{ Number(item.unitPrice || item.price || 0).toFixed(2) }}</p>
                </div>
              </div>
              <span class="font-bold text-amber-400 text-sm">${{ (item.quantity * Number(item.unitPrice || item.price || 0)).toFixed(2) }}</span>
            </div>
            <div v-if="!order.items || order.items.length === 0" class="py-8 text-center text-amber-300/50 text-xs">
              មិនមានមុខទំនិញ
            </div>
          </div>

          <!-- Total Calculation -->
          <div class="border-t border-amber-600/30 pt-4 space-y-2 text-xs sm:text-sm">
            <div class="flex justify-between text-amber-200/70">
              <span>តម្លៃទំនិញសរុប (Subtotal)</span>
              <span>${{ Number(order.subtotal || 0).toFixed(2) }}</span>
            </div>
            <div v-if="order.discount > 0" class="flex justify-between text-emerald-400">
              <span>បញ្ចុះតម្លៃ{{ order.discountCode ? ' (' + order.discountCode + ')' : '' }}</span>
              <span>-${{ Number(order.discount).toFixed(2) }}</span>
            </div>
            <div class="flex justify-between text-amber-200/70">
              <span>ថ្លៃដឹកជញ្ជូន (Shipping Fee)</span>
              <span>${{ Number(order.shippingCost || 0).toFixed(2) }}</span>
            </div>
            <div class="flex justify-between font-bold text-base text-white pt-2 border-t border-amber-600/20">
              <span>សរុបទឹកប្រាក់ត្រូវបង់ (Total)</span>
              <span class="text-amber-400 text-lg">${{ Number(order.total || order.total_amount || 0).toFixed(2) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Right 1 Col: Customer & Shipping Info -->
      <div class="space-y-6">
        <!-- Shipment -->
        <div class="bg-[#15120D] border border-amber-600/30 p-6 rounded-2xl shadow-xl space-y-3">
          <h3 class="text-sm font-bold text-white flex items-center gap-2 border-b border-amber-600/20 pb-2">
            <span class="text-amber-500 text-xs">❖</span> ការដឹកជញ្ជូន (Shipment)
          </h3>

          <template v-if="shipment">
            <div class="text-xs space-y-1.5 text-amber-100">
              <p><span class="text-amber-300/60">លេខតាមដាន៖</span> <span class="font-bold tracking-wider select-all">{{ shipment.tracking_number }}</span></p>
              <p><span class="text-amber-300/60">ក្រុមហ៊ុនដឹក៖</span> {{ shipment.courier_name }}</p>
              <p><span class="text-amber-300/60">ស្ថានភាព៖</span> <span class="font-bold text-amber-400">{{ shipmentLabel(shipment.status) }}</span></p>
            </div>
            <div class="flex flex-wrap gap-2 pt-1">
              <router-link :to="`/track/${shipment.tracking_number}`" target="_blank" class="px-3 py-1.5 rounded-lg text-xs font-bold border border-amber-600/30 text-amber-300 hover:bg-amber-500/10">ទំព័រតាមដាន ↗</router-link>
              <button v-if="shipment.status === 'shipping' || shipment.status === 'processing'" @click="markDelivered" :disabled="shipBusy" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white disabled:opacity-50">✓ ដឹកដល់ហើយ</button>
            </div>
          </template>

          <template v-else-if="canShip">
            <p class="text-xs text-amber-200/60">មិនទាន់មានការដឹកជញ្ជូនទេ។ ការបង្កើតនឹងប្តូរ Order ទៅ "Shipped" ហើយជូនដំណឹងអតិថិជន។</p>
            <input v-model.trim="courier" maxlength="120" placeholder="ក្រុមហ៊ុនដឹកជញ្ជូន" class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-2.5 text-xs text-amber-50 outline-none focus:border-amber-400" />
            <button @click="createShipment" :disabled="shipBusy" class="w-full px-3 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 disabled:opacity-50">
              {{ shipBusy ? 'កំពុងបង្កើត...' : '📦 បង្កើតការដឹកជញ្ជូន' }}
            </button>
          </template>

          <p v-else class="text-xs text-amber-200/50">Order នេះ ({{ order.status }}) មិនអាចបង្កើតការដឹកជញ្ជូនបានទេ។</p>
        </div>

        <!-- Customer Info -->
        <div class="bg-[#15120D] border border-amber-600/30 p-6 rounded-2xl shadow-xl space-y-3">
          <h3 class="text-sm font-bold text-white flex items-center gap-2 border-b border-amber-600/20 pb-2">
            <span class="text-amber-500 text-xs">❖</span> ព័ត៌មានអតិថិជន
          </h3>
          <div class="text-xs space-y-1.5 text-amber-100">
            <p><span class="text-amber-300/60">ឈ្មោះ៖</span> <span class="font-bold">{{ order.shipping_address?.recipient_name || order.customer || '-' }}</span></p>
            <p><span class="text-amber-300/60">អ៊ីមែល៖</span> {{ order.email || '-' }}</p>
            <p><span class="text-amber-300/60">ទូរស័ព្ទ៖</span> {{ order.shipping_address?.phone || '-' }}</p>
          </div>
        </div>

        <!-- Shipping Address -->
        <div class="bg-[#15120D] border border-amber-600/30 p-6 rounded-2xl shadow-xl space-y-3">
          <h3 class="text-sm font-bold text-white flex items-center gap-2 border-b border-amber-600/20 pb-2">
            <span class="text-amber-500 text-xs">❖</span> អាសយដ្ឋានដឹកជញ្ជូន
          </h3>
          <p class="text-xs text-amber-100 leading-relaxed">
            {{ order.shipping_address?.detailed_address || order.address || 'មិនមានអាសយដ្ឋានលម្អិត' }}
          </p>
        </div>
      </div>

    </div>

  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import api from '@/services/api'
import { toOrder } from '@/services/normalizers'

const route = useRoute()
const orderId = route.params.id || '1089'

const order = ref({ id: orderId, status: 'pending', items: [] })

const message = reactive({ text: '', isSuccess: false })

const fetchOrderDetail = async () => {
  try {
    const res = await api.get(`/orders/${orderId}`)
    if (res && res.data) {
      order.value = toOrder(res.data)
      serverStatus.value = order.value.status
    }
  } catch (err) {
    console.error('Error fetching order detail:', err)
    message.isSuccess = false
    message.text = err.response?.data?.message || 'មិនអាចទាញយកព័ត៌មាន Order បានទេ!'
  }
}

// ---- shipment ----
const shipment = ref(null)
const courier = ref('Khmer Handmade Delivery')
const shipBusy = ref(false)
const canShip = computed(() => ['pending', 'confirmed', 'processing'].includes(order.value.status))
const SHIP_LABELS = { processing: 'កំពុងរៀបចំ', shipping: 'កំពុងដឹកជញ្ជូន', delivered: 'បានដឹកដល់', returned: 'ត្រឡប់មកវិញ' }
const shipmentLabel = (s) => SHIP_LABELS[s] || s

const fetchShipment = async () => {
  try {
    const res = await api.get(`/orders/${orderId}/shipment`)
    shipment.value = res.data?.data ?? null
  } catch (err) {
    shipment.value = null // 404 = no shipment yet
  }
}

const showError = (err, fallback) => {
  message.isSuccess = false
  message.text = err.response?.data?.message || fallback
  setTimeout(() => { message.text = '' }, 4000)
}

const createShipment = async () => {
  shipBusy.value = true
  try {
    await api.post('/shipments', { order_id: Number(orderId), courier_name: courier.value || undefined })
    message.isSuccess = true
    message.text = 'បានបង្កើតការដឹកជញ្ជូន ហើយ Order ប្តូរទៅ Shipped!'
    setTimeout(() => { message.text = '' }, 3000)
  } catch (err) {
    showError(err, 'មិនអាចបង្កើតការដឹកជញ្ជូនបានទេ!')
  } finally {
    await Promise.all([fetchOrderDetail(), fetchShipment()])
    shipBusy.value = false
  }
}

const markDelivered = async () => {
  if (!confirm('បញ្ជាក់ថាទំនិញត្រូវបានដឹកដល់អតិថិជនហើយ?')) return
  shipBusy.value = true
  try {
    await api.put(`/shipments/${shipment.value.id}`, { status: 'delivered' })
  } catch (err) {
    showError(err, 'មិនអាចកែស្ថានភាពបានទេ!')
  } finally {
    await Promise.all([fetchOrderDetail(), fetchShipment()])
    shipBusy.value = false
  }
}

onMounted(() => {
  fetchOrderDetail()
  fetchShipment()
})

// same transitions as the backend (utils/orders.js): impossible moves are greyed out instead of failing with 422
const NEXT = {
  pending: ['confirmed', 'processing', 'cancelled'],
  confirmed: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
}
const canMove = (from, to) => from === to || (NEXT[from] ?? []).includes(to)

// status the server last confirmed (order.status is bound to the dropdown and changes first)
const prevStatus = computed(() => serverStatus.value)
const serverStatus = ref('pending')

const updateStatus = async () => {
  message.text = ''
  try {
    await api.put(`/orders/${orderId}/status`, { status: order.value.status })
    serverStatus.value = order.value.status
    message.isSuccess = true
    message.text = 'បានអាប់ដេតស្ថានភាព Order ដោយជោគជ័យ!'
  } catch (err) {
    console.error('Error updating status:', err)
    message.isSuccess = false
    message.text = err.response?.data?.message || 'មិនអាចអាប់ដេតស្ថានភាពបានទេ!'
    await fetchOrderDetail() // restore the real status in the dropdown
  } finally {
    setTimeout(() => { message.text = '' }, 3000)
  }
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');
.font-khmer {
  font-family: 'Kantumruy Pro', sans-serif;
}
</style>