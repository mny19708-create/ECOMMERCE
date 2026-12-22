<template>
  <div class="min-h-screen bg-[#0f0d0a] text-amber-50 px-4 py-8 font-khmer">

    <!-- Centered container (spacing uses flex + gap, so it works even if a global CSS reset removes margins) -->
    <div class="page-container max-w-5xl flex flex-col gap-8">

      <!-- Header Title -->
      <header class="flex flex-col gap-1 border-b border-amber-500/20 pb-4 text-center sm:text-left">
        <h1 class="text-2xl sm:text-3xl font-extrabold text-amber-400 flex items-center justify-center sm:justify-start gap-2">
          <span>❖</span> ប្រវត្តិបញ្ជាទិញ &amp; ការតាមដាន <span>❖</span>
        </h1>
        <p class="text-xs sm:text-sm text-amber-200/60">
          មើលរាល់ប្រវត្តិទិញទំនិញ និងទាញយកវិក្កយបត្ររបស់អ្នក
        </p>
      </header>

      <!-- No Orders State -->
      <div
        v-if="orders.length === 0"
        class="flex flex-col items-center gap-4 text-center py-16 bg-[#181511] rounded-3xl border border-amber-500/20"
      >
        <p class="text-amber-200/60 text-base">លោកអ្នកមិនទាន់មានប្រវត្តិបញ្ជាទិញនៅឡើយទេ</p>
        <router-link to="/" class="inline-block bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold px-6 py-2.5 rounded-xl transition">
          ទៅកាន់ទំព័រទិញទំនិញ
        </router-link>
      </div>

      <!-- Orders List -->
      <div v-else class="flex flex-col gap-6">
        <div
          v-if="message.text"
          class="mb-4 p-3.5 rounded-xl text-xs border"
          :class="message.ok ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-red-950/60 border-red-500/40 text-red-300'"
        >
          {{ message.text }}
        </div>

        <div
          v-for="order in orders"
          :key="order.id"
          class="flex flex-col gap-4 bg-[#181511] p-5 sm:p-6 rounded-3xl border border-amber-500/20 shadow-xl relative overflow-hidden"
        >
          <!-- Order Header Meta -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-amber-500/10 pb-4 text-xs sm:text-sm">
            <div class="flex flex-col gap-1">
              <span class="text-amber-200/50">លេខ Order</span>
              <span class="font-bold text-amber-400">#{{ order.order_number }}</span>
            </div>
            <div class="flex flex-col gap-1">
              <span class="text-amber-200/50">កាលបរិច្ឆេទ</span>
              <span class="font-medium text-amber-100/80">{{ order.date }}</span>
            </div>
            <div class="flex flex-col gap-1 items-start">
              <span class="text-amber-200/50">ស្ថានភាព</span>
              <div class="flex flex-wrap items-center gap-1.5">
                <span :class="statusClass(order.status)" class="text-[11px] font-bold px-3 py-1 rounded-full inline-block">
                  {{ translateStatus(order.status) }}
                </span>
                <span
                  :class="isPaid(order)
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'"
                  class="text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-block"
                >
                  {{ isPaid(order) ? 'បានទូទាត់' : 'មិនទាន់ទូទាត់' }}
                </span>
              </div>
            </div>
            <div class="flex flex-col gap-1">
              <span class="text-amber-200/50">តម្លៃសរុប</span>
              <span class="font-black text-amber-400 text-base sm:text-lg">${{ money(order.total_amount) }}</span>
            </div>
          </div>

          <!-- Items in the order -->
          <div class="flex flex-col gap-3">
            <div v-for="(item, idx) in order.items" :key="item.id ?? idx" class="flex items-center gap-4 py-1">
              <div class="relative w-14 h-14 shrink-0 rounded-2xl overflow-hidden border border-amber-500/20 bg-black/40 flex items-center justify-center text-xl">
                <span>🛍️</span>
                <img
                  v-if="item.image"
                  :src="item.image"
                  :alt="item.name"
                  loading="lazy"
                  class="absolute inset-0 w-full h-full object-cover"
                  @error="hideImage"
                />
              </div>
              <div class="flex-1 min-w-0">
                <h5 class="font-bold text-sm text-amber-100 leading-snug">{{ item.name }}</h5>
                <span class="text-xs text-amber-200/50 font-medium">${{ item.price }} × {{ item.qty }}</span>
              </div>
              <div class="text-right font-bold text-sm text-amber-400">
                ${{ money(item.price * item.qty) }}
              </div>
            </div>
          </div>

          <!-- Order Action Button -->
          <div class="pt-4 border-t border-amber-500/10 flex flex-wrap justify-end gap-3">
            <button
              v-if="canCancel(order)"
              @click="cancelOrder(order)"
              :disabled="cancellingId === order.id"
              class="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 active:scale-95 disabled:opacity-50"
            >
              <span>✕</span>
              <span>{{ cancellingId === order.id ? 'កំពុងបោះបង់...' : 'បោះបង់ការបញ្ជាទិញ' }}</span>
            </button>

            <router-link
              v-if="order.tracking"
              :to="`/track/${order.tracking}`"
              class="bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2"
            >
              <span>📦</span>
              <span>តាមដានការដឹកជញ្ជូន</span>
            </router-link>

            <button
              v-if="canPayKhqr(order)"
              @click="checkKhqrOrder(order)"
              :disabled="checkingKhqrId === order.id"
              class="bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/30 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 active:scale-95 disabled:opacity-50"
            >
              <span>🔎</span>
              <span>{{ checkingKhqrId === order.id ? 'កំពុងពិនិត្យ...' : 'ពិនិត្យការបង់' }}</span>
            </button>

            <button
              v-if="canPayKhqr(order)"
              @click="openKhqrForOrder(order)"
              class="bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-110 text-gray-950 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 active:scale-95"
            >
              <span>💳</span>
              <span>បង់ប្រាក់ KHQR</span>
            </button>

            <button
              v-if="isPaid(order)"
              @click="openReceipt(order)"
              class="bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 active:scale-95"
            >
              <span>🧾</span>
              <span>មើលវិក្កយបត្រ (Receipt)</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- KHQR Payment Modal for unpaid KHQR orders -->
    <KhqrPaymentModal
      :visible="showKhqrModal"
      :order-id="khqrTarget?.id != null ? Number(khqrTarget.id) : null"
      :order-number="khqrTarget?.order_number ?? ''"
      :amount="Number(khqrTarget?.total_amount ?? 0)"
      merchant-name="VA MANY"
      @paid="onKhqrOrderPaid"
      @cancel="showKhqrModal = false"
    />

    <!-- Printable Receipt Modal (Only when paid) -->
    <div
      v-if="selectedOrder && isPaid(selectedOrder)"
      class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
      @click.self="selectedOrder = null"
    >
      <div class="bg-[#181511] text-amber-50 rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-amber-500/30 relative max-h-[90vh] overflow-y-auto flex flex-col gap-6">
        <button
          @click="selectedOrder = null"
          class="absolute top-4 right-4 text-amber-200/50 hover:text-amber-400 font-bold text-lg w-8 h-8 rounded-full bg-amber-500/10 flex items-center justify-center"
          aria-label="បិទ"
        >
          ✕
        </button>

        <div id="receipt-content" class="flex flex-col gap-4 font-khmer">
          <div class="flex flex-col items-center text-center gap-1 border-b pb-4">
            <div class="w-12 h-12 bg-amber-500 text-gray-950 rounded-2xl flex items-center justify-center text-xl font-bold">
              🇰🇭
            </div>
            <h2 class="text-xl font-bold text-amber-400">Khmer Handmade</h2>
            <p class="text-xs text-amber-200/60">វិក្កយបត្រទូទាត់ប្រាក់ (Official Receipt)</p>
          </div>

          <div class="flex flex-col gap-2 text-xs text-amber-200/80 border-b pb-3">
            <div class="flex justify-between">
              <span>លេខវិក្កយបត្រ:</span>
              <span class="font-bold text-amber-400">#{{ selectedOrder.order_number }}</span>
            </div>
            <div class="flex justify-between">
              <span>កាលបរិច្ឆេទ:</span>
              <span>{{ selectedOrder.date }}</span>
            </div>
            <div class="flex justify-between">
              <span>វិធីសាស្ត្រទូទាត់:</span>
              <span class="font-bold text-amber-400">{{ paymentLabel(selectedOrder.payment_method) }}</span>
            </div>
          </div>

          <div class="flex flex-col gap-2 border-b pb-3">
            <div v-for="(item, idx) in selectedOrder.items" :key="item.id ?? idx" class="flex justify-between text-xs">
              <div class="flex flex-col gap-1">
                <p class="font-bold text-amber-100">{{ item.name }}</p>
                <p class="text-amber-200/50">{{ item.qty }} x ${{ item.price }}</p>
              </div>
              <span class="font-bold text-amber-400">${{ money(item.price * item.qty) }}</span>
            </div>
          </div>

          <div class="flex flex-col gap-2 text-xs text-amber-200/80 pt-2">
            <div class="flex justify-between">
              <span>សរុបរង:</span>
              <span>${{ money(subtotalOf(selectedOrder)) }}</span>
            </div>
            <div v-if="Number(selectedOrder.discount_amount) > 0" class="flex justify-between text-emerald-500">
              <span>បញ្ចុះតម្លៃ{{ selectedOrder.discount_code ? ' (' + selectedOrder.discount_code + ')' : '' }}:</span>
              <span>-${{ money(selectedOrder.discount_amount) }}</span>
            </div>
            <div class="flex justify-between">
              <span>ថ្លៃដឹកជញ្ជូន:</span>
              <span class="text-amber-400 font-bold">${{ money(shippingOf(selectedOrder)) }}</span>
            </div>
            <div class="flex justify-between text-sm font-black text-amber-400 pt-2 border-t">
              <span>តម្លៃសរុបចុងក្រោយ:</span>
              <span>${{ money(selectedOrder.total_amount) }}</span>
            </div>
          </div>

          <div class="text-center pt-4 border-t">
            <p class="text-xs text-amber-200/50">សូមអរគុណសម្រាប់ការគាំទ្រផលិតផលសិប្បកម្មខ្មែរ!</p>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row gap-3">
          <button
            @click="printReceipt"
            class="flex-1 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold py-3 rounded-xl transition shadow-lg shadow-amber-500/10 text-xs sm:text-sm"
          >
            🖨️ បោះពុម្ពវិក្កយបត្រ
          </button>
          <button
            @click="downloadReceipt(selectedOrder)"
            class="flex-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-bold py-3 rounded-xl transition text-xs sm:text-sm"
          >
            ⬇️ ទាញយក Receipt
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useOrderStore } from '@/stores/order'
import { orderService } from '@/services/orderService'
import api from '@/services/api'
import { paymentService } from '@/services/paymentService'
import KhqrPaymentModal from '@/components/KhqrPaymentModal.vue'

const orderStore = useOrderStore()
const selectedOrder = ref(null)
const orders = ref([])
const cancellingId = ref(null)
const message = ref({ text: '', ok: true })

const showKhqrModal = ref(false)
const khqrTarget = ref(null)
const checkingKhqrId = ref(null)

const isPaid = (o) =>
  String(o?.payment_status ?? o?.pay_status ?? '').toLowerCase() === 'paid'

const canPayKhqr = (o) =>
  String(o?.payment_method || '').toLowerCase() === 'khqr' &&
  !isPaid(o) &&
  o?.status !== 'cancelled'

const canCancel = (o) => ['pending', 'confirmed', 'processing'].includes(o.status)

const cancelOrder = async (o) => {
  if (!confirm(`តើអ្នកពិតជាចង់បោះបង់ការបញ្ជាទិញ #${o.order_number} មែនទេ?`)) return
  cancellingId.value = o.id
  message.value = { text: '', ok: true }
  try {
    const res = await orderService.cancelOrder(o.id)
    o.status = String(res?.data?.order_status ?? 'cancelled').toLowerCase()
    message.value = { text: `បានបោះបង់ការបញ្ជាទិញ #${o.order_number} រួចរាល់`, ok: true }
  } catch (err) {
    message.value = { text: err.response?.data?.message || 'មិនអាចបោះបង់ការបញ្ជាទិញបានទេ!', ok: false }
    await reloadOrders()
  } finally {
    cancellingId.value = null
  }
}

const paymentLabel = (m) => ({ cod: 'Cash on Delivery (COD)', khqr: 'KHQR' }[String(m || '').toLowerCase()] || m || '-')

const mapOrder = (o) => ({
  id: o.order_id ?? o.id,
  order_number: o.order_number ?? o.order_id ?? o.id,
  date: o.created_at ? String(o.created_at).slice(0, 10) : (o.date ?? ''),
  status: String(o.order_status ?? o.status ?? 'pending').toLowerCase(),
  payment_status: String(o.payment_status ?? o.pay_status ?? 'pending').toLowerCase(),
  payment_method: o.payment_method,
  tracking: null,
  shipping_cost: o.shipping_cost,
  subtotal: o.subtotal,
  discount_amount: o.discount_amount,
  discount_code: o.discount_code,
  total_amount: Number(o.total_amount ?? o.total ?? 0),
  items: (o.items ?? []).map((i) => ({
    id: i.order_item_id ?? i.id,
    name: i.name ?? i.product_name,
    price: Number(i.price ?? i.unit_price ?? 0),
    qty: Number(i.qty ?? i.quantity ?? 0),
    image: i.image ?? i.image_url ?? ''
  }))
})

const reloadOrders = async () => {
  await orderStore.fetchMyOrders()
  const list = Array.isArray(orderStore.orders) ? orderStore.orders : []
  orders.value = list.map(mapOrder)
  loadTracking()
}

const checkKhqrOrder = async (order) => {
  if (checkingKhqrId.value !== null) return
  checkingKhqrId.value = order.id
  message.value = { text: '', ok: true }
  try {
    const result = await paymentService.checkKhqr(order.id)
    if (result?.status === 'paid') {
      await reloadOrders()
      const updated = orders.value.find((item) => Number(item.id) === Number(order.id))
      if (updated && isPaid(updated)) selectedOrder.value = updated
      message.value = { text: 'បានផ្ទៀងផ្ទាត់ការទូទាត់ KHQR រួចរាល់។', ok: true }
    } else if (result?.status === 'pending') {
      const responseCode = result.provider_response_code ? ` (Bakong code: ${result.provider_response_code})` : ''
      message.value = { text: `Bakong មិនទាន់បញ្ជាក់ការទូទាត់ទេ${responseCode}។ បើបានកាត់ប្រាក់រួច សូមកុំបង់ម្ដងទៀត។`, ok: false }
    } else {
      message.value = { text: 'មិនអាចផ្ទៀងផ្ទាត់ជាមួយ Bakong បានទេ។ សូមព្យាយាមម្ដងទៀត។', ok: false }
    }
  } catch (err) {
    message.value = { text: err.response?.data?.message || 'មិនអាចពិនិត្យការទូទាត់ KHQR បានទេ!', ok: false }
  } finally {
    checkingKhqrId.value = null
  }
}

onMounted(async () => {
  await reloadOrders()
})

const loadTracking = () => {
  orders.value
    .filter((o) => ['shipped', 'delivered'].includes(o.status))
    .forEach(async (o) => {
      try {
        const res = await api.get(`/orders/${o.id}/shipment`)
        o.tracking = res.data?.data?.tracking_number ?? null
      } catch { /* no shipment */ }
    })
}

const money = (v) => Number(v || 0).toFixed(2)

const shippingOf = (o) => (o.shipping_cost !== undefined && o.shipping_cost !== null ? Number(o.shipping_cost) : 2)
const subtotalOf = (o) => (o.subtotal !== undefined && o.subtotal !== null
  ? Number(o.subtotal)
  : Number(o.total_amount || 0) - shippingOf(o))

const hideImage = (e) => { e.target.style.display = 'none' }

const statusClass = (status) => {
  switch (status) {
    case 'delivered': return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
    case 'processing':
    case 'shipped': return 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
    case 'cancelled': return 'bg-red-500/20 text-red-400 border border-red-500/30'
    default: return 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
  }
}

const translateStatus = (status) => {
  switch (status) {
    case 'delivered': return 'ដឹកជញ្ជូនរួចរាល់'
    case 'shipped': return 'កំពុងដឹកជញ្ជូន'
    case 'processing': return 'កំពុងរៀបចំ'
    case 'confirmed': return 'បានបញ្ជាក់'
    case 'cancelled': return 'បានលុបចោល'
    default: return 'រង់ចាំពិនិត្យ'
  }
}

const openKhqrForOrder = (order) => {
  if (isPaid(order) || order?.status === 'cancelled') return
  khqrTarget.value = order
  showKhqrModal.value = true
}

const onKhqrOrderPaid = async (payload) => {
  if (payload?.status !== 'paid' && payload?.paid !== true) return
  showKhqrModal.value = false
  const target = khqrTarget.value
  khqrTarget.value = null
  await reloadOrders()
  if (target) {
    const updated = orders.value.find((o) => Number(o.id) === Number(target.id))
    if (updated && isPaid(updated)) {
      selectedOrder.value = updated
    }
  }
  message.value = { text: 'ការទូទាត់ KHQR ត្រូវបានបញ្ជាក់ដោយជោគជ័យ!', ok: true }
}

const openReceipt = (order) => {
  if (!isPaid(order)) {
    if (canPayKhqr(order)) openKhqrForOrder(order)
    else message.value = { text: 'Order នេះមិនទាន់បានទូទាត់ ដូច្នេះមិនទាន់អាចបង្ហាញវិក្កយប័ត្របានទេ។', ok: false }
    return
  }
  selectedOrder.value = order
}

const printReceipt = () => {
  const receiptEl = document.getElementById('receipt-content')
  if (!receiptEl || !selectedOrder.value || !isPaid(selectedOrder.value)) return

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'

  document.body.appendChild(iframe)

  const doc = iframe.contentWindow.document
  doc.open()
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Receipt - #${selectedOrder.value.order_number}</title>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;600;700&display=swap">
        <style>
          body { font-family: 'Kantumruy Pro', sans-serif; margin: 0; padding: 20px; background: #fff; color: #000; }
          .receipt-box { max-width: 380px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 12px; }
          .text-center { text-align: center; }
          .font-bold, .font-black { font-weight: 700; }
          .text-xl { font-size: 20px; }
          .text-sm { font-size: 14px; }
          .text-xs { font-size: 12px; }
          .border-b { border-bottom: 1px solid #eee; }
          .border-t { border-top: 1px solid #eee; }
          .pb-3 { padding-bottom: 12px; }
          .pb-4 { padding-bottom: 16px; }
          .pt-2 { padding-top: 8px; }
          .pt-4 { padding-top: 16px; }
          .flex { display: flex; }
          .flex-col { flex-direction: column; }
          .items-center { align-items: center; }
          .justify-between { justify-content: space-between; }
          .gap-1 { gap: 4px; }
          .gap-2 { gap: 8px; }
          .gap-4 { gap: 16px; }
          p, h2 { margin: 0; }
          .w-12 { display: none; }
        </style>
      </head>
      <body>
        <div class="receipt-box">${receiptEl.innerHTML}</div>
      </body>
    </html>
  `)
  doc.close()

  setTimeout(() => {
    iframe.contentWindow.focus()
    iframe.contentWindow.print()
    setTimeout(() => document.body.removeChild(iframe), 1000)
  }, 250)
}

const downloadReceipt = (order) => {
  if (!order || !isPaid(order)) return
  const lines = [
    'Khmer Handmade - Official Receipt',
    `Order: #${order.order_number}`,
    `Date: ${order.date}`,
    `Payment method: ${paymentLabel(order.payment_method)}`,
    'Payment status: PAID',
    '',
    ...order.items.map((item) => `${item.name} x ${item.qty} @ $${money(item.price)} = $${money(item.price * item.qty)}`),
    '',
    `Subtotal: $${money(subtotalOf(order))}`,
    `Discount: -$${money(order.discount_amount)}`,
    `Shipping: $${money(shippingOf(order))}`,
    `Total paid: $${money(order.total_amount)}`,
  ]
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `Receipt-${String(order.order_number || order.id).replace(/[^A-Za-z0-9_-]/g, '-')}.txt`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');

.font-khmer {
  font-family: 'Kantumruy Pro', sans-serif;
}

.page-container {
  margin-left: auto;
  margin-right: auto;
}
</style>