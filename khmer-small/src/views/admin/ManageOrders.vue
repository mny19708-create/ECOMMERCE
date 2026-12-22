<!-- src/views/admin/Orders.vue -->
<template>
  <div class="p-6 max-w-7xl mx-auto space-y-6 font-khmer bg-[#0D0B08] min-h-screen text-amber-50">

    <!-- Top Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-amber-600/20 pb-6">
      <div>
        <p class="text-xs text-amber-400 tracking-wider mb-1">❖ ប្រតិបត្តិការលក់2</p>
        <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">គ្រប់គ្រងការបញ្ជាទិញ (Manage Orders)</h1>
      </div>
      <div class="text-xs text-amber-300/70 bg-amber-950/40 border border-amber-600/30 px-3.5 py-2 rounded-xl">
        ការបញ្ជាទិញសរុប៖ <span class="font-bold text-amber-400">{{ orders.length }} Orders</span>
      </div>
    </div>

    <!-- Filter & Search Bar -->
    <div class="flex flex-col sm:flex-row gap-3 items-center justify-between">
      <div class="relative w-full sm:max-w-md">
        <input
          v-model.trim="searchQuery"
          type="text"
          placeholder="ស្វែងរកតាម Order ID, លេខកូដ, ទូរស័ព្ទ ឬឈ្មោះ..."
          class="w-full bg-[#15120D] border border-amber-600/30 focus:border-amber-400 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-amber-50 placeholder-amber-900/60 outline-none transition"
        />
      </div>

      <div class="flex gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
        <button
          v-for="status in statusFilters"
          :key="status.value"
          @click="selectedStatus = status.value"
          class="px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition"
          :class="selectedStatus === status.value ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-[#15120D] border border-amber-600/30 text-amber-200/70 hover:text-amber-300'"
        >
          {{ status.label }}
        </button>
      </div>
    </div>

    <!-- Alerts -->
    <div v-if="errorMsg" class="bg-red-950/60 border border-red-500/40 text-red-300 p-3.5 rounded-xl text-xs">
      {{ errorMsg }}
    </div>
    <div v-if="noticeMsg" class="bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 p-3.5 rounded-xl text-xs">
      {{ noticeMsg }}
    </div>

    <!-- Orders Table -->
    <div class="bg-[#15120D] border border-amber-600/30 rounded-2xl shadow-xl overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-amber-950/40 border-b border-amber-600/25 text-[11px] uppercase text-amber-200/70 font-semibold">
              <th class="p-4">លេខកូដ (Order ID)</th>
              <th class="p-4">អតិថិជន</th>
              <th class="p-4">កាលបរិច្ឆេទ</th>
              <th class="p-4">ការទូទាត់</th>
              <th class="p-4">សរុបទឹកប្រាក់</th>
              <th class="p-4">ស្ថានភាព (Status)</th>
              <th class="p-4 text-right">សកម្មភាព</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-amber-600/10 text-xs sm:text-sm text-amber-100">
            <tr v-for="order in filteredOrders" :key="order.id" class="hover:bg-amber-500/5 transition">
              <td class="p-4 font-bold font-mono text-amber-400">
                {{ order.orderNumber || '#' + order.id }}
              </td>
              <td class="p-4">
                <p class="font-bold text-white">{{ order.shipping_address?.recipient_name || order.customer || 'អតិថិជន' }}</p>
                <p class="text-[11px] text-amber-300/60">{{ order.shipping_address?.phone || '-' }}</p>
              </td>
              <td class="p-4 text-amber-300/70 text-xs">{{ formatDate(order.date) }}</td>
              <td class="p-4">
                <div class="flex flex-col gap-1">
                  <span class="text-[11px] uppercase font-bold text-amber-200/80">
                    {{ paymentDisplay(order) }}
                  </span>
                  <span
                    class="w-fit text-[10px] font-bold px-2 py-0.5 rounded-full"
                    :class="order.payment_status === 'paid'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-950 text-amber-300 border border-amber-500/40'"
                  >
                    {{ order.payment_status === 'paid' ? 'PAID' : 'PENDING' }}
                  </span>
                  <span
                    v-if="order.provider_reference"
                    class="text-[10px] font-mono text-amber-200/50 truncate max-w-[140px]"
                    :title="order.provider_reference"
                  >
                    Ref: {{ shortRef(order.provider_reference) }}
                  </span>
                </div>
              </td>
              <td class="p-4 font-bold text-amber-400">
                ${{ Number(order.total || order.total_amount || 0).toFixed(2) }}
              </td>
              <td class="p-4">
                <select
                  :value="order.status"
                  @change="updateOrderStatus(order.id, $event.target.value)"
                  class="bg-[#0D0B08] border border-amber-600/30 rounded-lg px-2.5 py-1 text-xs font-semibold outline-none cursor-pointer"
                  :class="getStatusColorClass(order.status)"
                >
                  <option value="pending" :disabled="!canMove(order, 'pending')" class="bg-[#15120D] text-amber-400">Pending</option>
                  <option value="confirmed" :disabled="!canMove(order, 'confirmed')" class="bg-[#15120D] text-blue-400">Confirmed</option>
                  <option value="processing" :disabled="!canMove(order, 'processing')" class="bg-[#15120D] text-indigo-400">Processing</option>
                  <option value="shipped" :disabled="!canMove(order, 'shipped')" class="bg-[#15120D] text-sky-400">Shipped</option>
                  <option value="delivered" :disabled="!canMove(order, 'delivered')" class="bg-[#15120D] text-emerald-400">Delivered</option>
                  <option value="cancelled" :disabled="!canMove(order, 'cancelled')" class="bg-[#15120D] text-red-400">Cancelled</option>
                </select>
              </td>
              <td class="p-4 text-right whitespace-nowrap space-x-2">
                <button
                  v-if="order.payment_method === 'khqr' && order.payment_status !== 'paid' && order.status !== 'cancelled'"
                  @click="checkKhqrPayment(order)"
                  :disabled="checkingKhqrId === order.id"
                  class="px-2.5 py-1 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/40 text-xs font-bold transition disabled:opacity-50"
                >
                  {{ checkingKhqrId === order.id ? 'កំពុងពិនិត្យ...' : 'ពិនិត្យ KHQR' }}
                </button>
                <button
                  v-if="order.payment_status !== 'paid' && order.status !== 'cancelled'"
                  @click="openDirectPayModal(order)"
                  class="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-bold transition"
                >
                  បង់ផ្ទាល់
                </button>
                <button
                  @click="openReceiptModal(order)"
                  class="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-bold transition"
                >
                  Print Receipt
                </button>
                <button @click="viewOrderDetail(order)" class="text-amber-400 font-semibold hover:underline">
                  លម្អិត →
                </button>
              </td>
            </tr>
            <tr v-if="filteredOrders.length === 0">
              <td colspan="7" class="text-center py-10 text-amber-200/50">មិនរកឃើញការបញ្ជាទិញឡើយ</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- DIRECT PAYMENT MODAL (ពេល User បង់ផ្ទាល់) -->
    <div v-if="directPayOrder" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div class="bg-[#15120D] border border-emerald-500/50 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-amber-50">
        <div class="flex items-center justify-between border-b border-amber-600/20 pb-3">
          <h3 class="font-bold text-lg text-emerald-400">
            កត់ការបង់ប្រាក់ផ្ទាល់ — {{ directPayOrder.orderNumber || '#' + directPayOrder.id }}
          </h3>
          <button @click="directPayOrder = null" class="text-amber-300/60 hover:text-white">✕</button>
        </div>

        <div class="text-xs space-y-3">
          <div class="bg-[#0D0B08] p-3 rounded-xl border border-amber-600/20 flex justify-between">
            <span class="text-amber-200/70">ទឹកប្រាក់ត្រូវបង់:</span>
            <span class="font-black text-amber-400 text-sm">
              ${{ Number(directPayOrder.total || directPayOrder.total_amount || 0).toFixed(2) }}
            </span>
          </div>

          <div>
            <label class="block text-amber-200/80 mb-1">ប្រភេទបង់ផ្ទាល់</label>
            <select
              v-model="directPayForm.channel"
              class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl px-3 py-2 text-amber-50 outline-none"
            >
              <option value="CASH">សាច់ប្រាក់ផ្ទាល់ (Cash)</option>
              <option value="BANK_TRANSFER">ផ្ទេរធនាគារ (Bank Transfer)</option>
              <option value="KHQR_DIRECT">Scan KHQR ផ្ទាល់ជាមួយបុគ្គលិក</option>
            </select>
          </div>

          <div>
            <label class="block text-amber-200/80 mb-1">លេខយោង / Transaction Ref (បើមាន)</label>
            <input
              v-model.trim="directPayForm.transactionRef"
              type="text"
              placeholder="ឧ. TXN-20261219-01"
              class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl px-3 py-2 text-amber-50 outline-none"
            />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button
            @click="directPayOrder = null"
            class="px-4 py-2 rounded-xl text-xs font-semibold border border-amber-600/30 text-amber-200"
          >
            បោះបង់
          </button>
          <button
            :disabled="confirmingDirectPay"
            @click="submitDirectPayment"
            class="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {{ confirmingDirectPay ? 'កំពុងបញ្ជាក់...' : 'បញ្ជាក់ថាបានបង់ (PAID)' }}
          </button>
        </div>
      </div>
    </div>

    <!-- PRINT RECEIPT MODAL (ALL ORDERS) -->
    <div v-if="receiptOrder" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div class="bg-[#181511] border border-amber-500/50 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-amber-600/20 pb-3">
          <h3 class="font-bold text-amber-400">វិក្កយប័ត្រ (All Orders Print)</h3>
          <button @click="receiptOrder = null" class="text-amber-300/60 hover:text-white">✕</button>
        </div>

        <div id="admin-receipt-content" class="space-y-3 text-xs text-amber-100">
          <div class="text-center border-b border-amber-600/20 pb-3">
            <h2 class="text-lg font-bold text-amber-400">Khmer Handmade</h2>
            <p class="text-amber-200/70">
              {{ receiptOrder.payment_status === 'paid' ? 'Official Receipt (PAID)' : 'Order Receipt (UNPAID / PENDING)' }}
            </p>
          </div>
          <div class="flex justify-between">
            <span>Order:</span>
            <span class="font-bold font-mono">{{ receiptOrder.orderNumber || '#' + receiptOrder.id }}</span>
          </div>
          <div class="flex justify-between">
            <span>អតិថិជន:</span>
            <span>{{ receiptOrder.shipping_address?.recipient_name || receiptOrder.customer || '-' }}</span>
          </div>
          <div class="flex justify-between">
            <span>វិធីទូទាត់:</span>
            <span class="uppercase">{{ paymentDisplay(receiptOrder) }}</span>
          </div>
          <div class="flex justify-between">
            <span>ស្ថានភាពទូទាត់:</span>
            <span class="font-bold">{{ receiptOrder.payment_status === 'paid' ? 'PAID' : 'PENDING' }}</span>
          </div>
          <div class="border-t border-amber-600/20 pt-2 space-y-1.5">
            <div v-for="(item, idx) in (receiptOrder.items || [])" :key="item.id ?? idx" class="flex justify-between">
              <span>{{ item.name || 'ផលិតផល' }} × {{ item.quantity || item.qty || 1 }}</span>
              <span>${{ ((item.quantity || item.qty || 1) * Number(item.unitPrice || item.price || 0)).toFixed(2) }}</span>
            </div>
          </div>
          <div class="flex justify-between text-sm font-black text-amber-400 border-t border-amber-600/20 pt-2">
            <span>សរុបចុងក្រោយ:</span>
            <span>${{ Number(receiptOrder.total || receiptOrder.total_amount || 0).toFixed(2) }}</span>
          </div>
        </div>

        <button
          @click="printReceipt"
          class="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
        >
          🖨️ បោះពុម្ពវិក្កយប័ត្រ (Print)
        </button>
      </div>
    </div>

    <!-- ORDER DETAIL MODAL POPUP -->
    <div v-if="selectedOrder" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div class="bg-[#15120D] border border-amber-500/50 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative text-amber-50 space-y-5 max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-amber-600/30 pb-3">
          <h3 class="font-bold text-lg text-amber-400">ព័ត៌មានលម្អិត {{ selectedOrder.orderNumber || '#' + selectedOrder.id }}</h3>
          <button @click="selectedOrder = null" class="text-amber-300/60 hover:text-white text-lg">✕</button>
        </div>

        <div class="space-y-4 text-xs sm:text-sm">
          <div class="bg-[#0D0B08] p-4 rounded-xl border border-amber-600/20 space-y-1.5">
            <h4 class="font-bold text-amber-300 border-b border-amber-600/20 pb-1">ស្ថានភាពទូទាត់</h4>
            <p><span class="text-amber-300/60">វិធីសាស្ត្រ៖</span> <span class="uppercase font-bold">{{ paymentDisplay(selectedOrder) }}</span></p>
            <p>
              <span class="text-amber-300/60">ស្ថានភាព៖</span>
              <span :class="selectedOrder.payment_status === 'paid' ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'">
                {{ selectedOrder.payment_status === 'paid' ? 'PAID' : 'PENDING' }}
              </span>
            </p>
            <p v-if="selectedOrder.provider_reference">
              <span class="text-amber-300/60">Ref / MD5៖</span>
              <span class="font-mono text-xs break-all">{{ selectedOrder.provider_reference }}</span>
            </p>
          </div>

          <div class="bg-[#0D0B08] p-4 rounded-xl border border-amber-600/20 space-y-2">
            <h4 class="font-bold text-amber-300 border-b border-amber-600/20 pb-1">ព័ត៌មានដឹកជញ្ជូន</h4>
            <p><span class="text-amber-300/60">អ្នកទទួល៖</span> {{ selectedOrder.shipping_address?.recipient_name || selectedOrder.customer || '-' }}</p>
            <p><span class="text-amber-300/60">លេខទូរស័ព្ទ៖</span> {{ selectedOrder.shipping_address?.phone || '-' }}</p>
            <p><span class="text-amber-300/60">អាសយដ្ឋាន៖</span> {{ selectedOrder.shipping_address?.detailed_address || selectedOrder.address || '-' }}</p>
          </div>

          <div class="flex justify-between items-center font-bold text-base border-t border-amber-600/30 pt-3">
            <span>ប្រាក់ត្រូវទូទាត់សរុប៖</span>
            <span class="text-amber-400 text-lg">${{ Number(selectedOrder.total || selectedOrder.total_amount || 0).toFixed(2) }}</span>
          </div>
        </div>

        <div class="flex justify-end pt-2">
          <button @click="selectedOrder = null" class="px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40">
            បិទ
          </button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import api from '@/services/api'
import { toOrder, unwrapList } from '@/services/normalizers'

const orders = ref([])
const searchQuery = ref('')
const selectedStatus = ref('all')
const errorMsg = ref('')
const noticeMsg = ref('')
const selectedOrder = ref(null)
const receiptOrder = ref(null)
const directPayOrder = ref(null)
const confirmingDirectPay = ref(false)
const checkingKhqrId = ref(null)

const directPayForm = reactive({
  channel: 'CASH',
  transactionRef: ''
})

const statusFilters = [
  { label: 'ទាំងអស់', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Processing', value: 'processing' },
  { label: 'Shipped', value: 'shipped' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Cancelled', value: 'cancelled' }
]

const normalizeAdminOrder = (raw) => {
  const base = toOrder(raw)
  return {
    ...base,
    orderNumber: raw?.order_number ?? base.orderNumber ?? '',
    payment_id: raw?.payment_id ?? base.payment_id ?? null,
    payment_method: String(raw?.payment_method ?? base.payment_method ?? '').toLowerCase(),
    payment_status: String(raw?.payment_status ?? base.payment_status ?? 'pending').toLowerCase(),
    provider_reference: raw?.provider_reference ?? base.provider_reference ?? '',
    paid_at: raw?.paid_at ?? base.paid_at ?? null
  }
}

const fetchOrders = async () => {
  try {
    errorMsg.value = ''
    let res
    try {
      res = await api.get('/orders/admin')
    } catch (err) {
      if (err?.response?.status === 404) res = await api.get('/orders')
      else throw err
    }
    orders.value = unwrapList(res).map(normalizeAdminOrder)
  } catch (err) {
    orders.value = []
    errorMsg.value = err.response?.data?.message || 'មិនអាចទាញយកការបញ្ជាទិញពី Server បានទេ!'
  }
}

onMounted(fetchOrders)

const checkKhqrPayment = async (order) => {
  if (checkingKhqrId.value !== null) return
  checkingKhqrId.value = order.id
  errorMsg.value = ''
  noticeMsg.value = ''
  try {
    const res = await api.post('/payments/khqr/check', { orderId: order.id })
    const result = res.data?.data ?? res.data
    if (result?.status === 'paid') {
      noticeMsg.value = `បានផ្ទៀងផ្ទាត់ការទូទាត់ KHQR សម្រាប់ ${order.orderNumber || '#' + order.id}`
      await fetchOrders()
    } else if (result?.status === 'pending') {
      const responseCode = result.provider_response_code ? ` (Bakong code: ${result.provider_response_code})` : ''
      noticeMsg.value = `Bakong មិនទាន់បញ្ជាក់ការទូទាត់សម្រាប់ ${order.orderNumber || '#' + order.id} ទេ${responseCode}។`
    } else {
      errorMsg.value = 'មិនអាចផ្ទៀងផ្ទាត់ជាមួយ Bakong បានទេ។ សូមព្យាយាមម្ដងទៀត។'
    }
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'មិនអាចពិនិត្យការទូទាត់ KHQR បានទេ!'
  } finally {
    checkingKhqrId.value = null
  }
}

const filteredOrders = computed(() => {
  return orders.value.filter((o) => {
    const matchesStatus = selectedStatus.value === 'all' || o.status === selectedStatus.value
    const q = searchQuery.value.toLowerCase().trim()
    const matchesSearch = !q ||
      String(o.id).toLowerCase().includes(q) ||
      String(o.orderNumber || '').toLowerCase().includes(q) ||
      String(o.shipping_address?.phone || '').toLowerCase().includes(q) ||
      (o.shipping_address?.recipient_name && o.shipping_address.recipient_name.toLowerCase().includes(q)) ||
      (o.customer && o.customer.toLowerCase().includes(q))
    return matchesStatus && matchesSearch
  })
})

const NEXT = {
  pending: ['confirmed', 'processing', 'cancelled'],
  confirmed: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
}

const canMove = (order, to) => {
  const from = order.status
  if (from === to) return true
  if (!((NEXT[from] ?? []).includes(to))) return false
  if (
    ['shipped', 'delivered'].includes(to) &&
    String(order.payment_method || '').toLowerCase() === 'khqr' &&
    order.payment_status !== 'paid'
  ) {
    return false
  }
  return true
}

const updateOrderStatus = async (orderId, newStatus) => {
  const target = orders.value.find((o) => o.id === orderId)
  const previous = target?.status
  try {
    errorMsg.value = ''
    noticeMsg.value = ''
    try {
      await api.patch(`/orders/${orderId}/status`, { order_status: newStatus })
    } catch (err) {
      if (err?.response?.status === 404) await api.put(`/orders/${orderId}/status`, { status: newStatus })
      else throw err
    }
    if (target) target.status = newStatus
    noticeMsg.value = `បានប្តូរស្ថានភាព Order #${orderId} ទៅ "${newStatus}"`
  } catch (err) {
    if (target) target.status = previous
    errorMsg.value = err.response?.data?.message || 'មិនអាចប្តូរស្ថានភាពបានទេ!'
    await fetchOrders()
  }
}

const openDirectPayModal = (order) => {
  directPayOrder.value = order
  directPayForm.channel = order.payment_method === 'khqr' ? 'KHQR_DIRECT' : 'CASH'
  directPayForm.transactionRef = order.provider_reference || ''
}

const submitDirectPayment = async () => {
  const order = directPayOrder.value
  if (!order || confirmingDirectPay.value) return
  confirmingDirectPay.value = true
  errorMsg.value = ''
  noticeMsg.value = ''

  try {
    const refText = directPayForm.transactionRef
      ? `${directPayForm.channel}:${directPayForm.transactionRef}`
      : directPayForm.channel

    if (order.payment_id) {
      await api.post(`/payments/${order.payment_id}/confirm`, { transaction_ref: refText })
    } else {
      await api.post(`/orders/${order.id}/confirm-payment`, {
        channel: directPayForm.channel,
        transaction_ref: refText
      })
    }

    order.payment_status = 'paid'
    order.provider_reference = refText
    if (order.status === 'pending') order.status = 'confirmed'
    directPayOrder.value = null
    noticeMsg.value = `បានកត់ការបង់ផ្ទាល់ (PAID) សម្រាប់ ${order.orderNumber || '#' + order.id}`
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'មិនអាចបញ្ជាក់ការបង់ផ្ទាល់បានទេ!'
  } finally {
    confirmingDirectPay.value = false
  }
}

const openReceiptModal = (order) => {
  receiptOrder.value = order
}

const printReceipt = () => {
  const el = document.getElementById('admin-receipt-content')
  if (!el || !receiptOrder.value) return
  const win = window.open('', '_blank', 'width=420,height=640')
  if (!win) return
  win.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Receipt - ${receiptOrder.value.orderNumber || receiptOrder.value.id}</title>
        <style>
          body { font-family: sans-serif; padding: 20px; color: #111; }
          .flex { display: flex; justify-content: space-between; margin: 6px 0; }
        </style>
      </head>
      <body>${el.innerHTML}</body>
    </html>
  `)
  win.document.close()
  win.focus()
  win.print()
  win.close()
}

const paymentLabel = (m) => ({ cod: 'COD', khqr: 'KHQR', cash: 'CASH' }[String(m || '').toLowerCase()] || m || '-')

// orders.payment_method only allows 'cod' | 'khqr' (DB CHECK), so when an admin records a manual
// payment the real channel is kept in provider_reference ("CASH", "BANK_TRANSFER:REF", "KHQR_DIRECT:REF").
const CHANNEL_LABEL = { CASH: 'CASH', BANK_TRANSFER: 'BANK TRANSFER', KHQR_DIRECT: 'KHQR (STAFF)' }
const paymentDisplay = (o) => {
  const base = paymentLabel(o?.payment_method)
  if (o?.payment_status !== 'paid') return base
  const channel = String(o?.provider_reference || '').split(':')[0]
  return CHANNEL_LABEL[channel] || base
}
const shortRef = (ref) => (String(ref).length > 12 ? `${String(ref).slice(0, 6)}...${String(ref).slice(-4)}` : String(ref))
const formatDate = (d) => {
  if (!d) return '-'
  const dt = new Date(d)
  return Number.isNaN(dt.getTime()) ? String(d) : dt.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}
const getStatusColorClass = (status) => {
  switch (status) {
    case 'pending': return 'text-amber-400 border-amber-500/40'
    case 'confirmed': return 'text-blue-400 border-blue-500/40'
    case 'processing': return 'text-indigo-400 border-indigo-500/40'
    case 'shipped': return 'text-sky-400 border-sky-500/40'
    case 'delivered': return 'text-emerald-400 border-emerald-500/40'
    case 'cancelled': return 'text-red-400 border-red-500/40'
    default: return 'text-amber-200 border-amber-600/40'
  }
}
const viewOrderDetail = (order) => {
  selectedOrder.value = order
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');
.font-khmer {
  font-family: 'Kantumruy Pro', sans-serif;
}
</style>