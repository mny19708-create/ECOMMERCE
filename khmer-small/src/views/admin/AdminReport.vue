<script setup>
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import axios from 'axios'

// ⚠️ កែ ៣ ចំណុចនេះឱ្យត្រូវនឹង project របស់អ្នក
const ORDERS_PATH = '/orders' // API ដែលត្រឡប់ order ទាំងអស់
const TOKEN_KEY = 'token' // ឈ្មោះ token ក្នុង localStorage
const CANCELLED = ['cancelled', 'canceled'] // status ដែលមិនគិតជាចំណូល

const orders = ref([])
const loading = ref(false)
const error = ref('')
const from = ref('')
const to = ref('')

const getTotal = (o) => Number(o.totalAmount ?? o.totalPrice ?? o.total ?? 0)
const getStatus = (o) => String(o.status ?? 'unknown').toLowerCase()
const getDate = (o) => o.createdAt ?? o.created_at ?? o.orderDate ?? o.order_date ?? o.date
const getCustomer = (o) =>
  o.user?.name ?? o.customer?.name ?? o.customerName ?? o.customer_name ?? o.user_name ??
  o.full_name ?? o.shippingAddress?.fullName ?? o.shipping_name ?? o.user?.email ?? o.email ?? '-'
const getId = (o) => o._id ?? o.id
const money = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// ថ្ងៃតាមម៉ោងក្នុងស្រុក (YYYY-MM-DD)
const day = (value) => {
  const d = new Date(value)
  if (isNaN(d)) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    const base = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
    const { data } = await axios.get(base + ORDERS_PATH, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    console.log('orders response:', JSON.stringify(data).slice(0, 1500))
    const list = [data, data?.data, data?.orders, data?.data?.orders, data?.data?.data, data?.data?.items]
      .find(Array.isArray)
    if (!list) throw new Error('ទម្រង់ទិន្នន័យមិនត្រូវ')
    orders.value = list
  } catch (e) {
    error.value = e.response?.data?.message ?? e.message
  } finally {
    loading.value = false
  }
}

const filtered = computed(() =>
  orders.value.filter((o) => {
    const d = day(getDate(o))
    return (!from.value || d >= from.value) && (!to.value || d <= to.value)
  }),
)
const valid = computed(() => filtered.value.filter((o) => !CANCELLED.includes(getStatus(o))))
const revenue = computed(() => valid.value.reduce((sum, o) => sum + getTotal(o), 0))
const average = computed(() => (valid.value.length ? revenue.value / valid.value.length : 0))

const daily = computed(() => {
  const map = {}
  for (const o of valid.value) {
    const d = day(getDate(o))
    if (d) map[d] = (map[d] ?? 0) + getTotal(o)
  }
  const rows = Object.entries(map).sort(([a], [b]) => a.localeCompare(b)).slice(-14)
  const max = Math.max(1, ...rows.map(([, v]) => v))
  return rows.map(([date, total]) => ({ date, total, width: (total / max) * 100 }))
})

const topProducts = computed(() => {
  const map = {}
  for (const o of valid.value) {
    for (const item of o.items ?? o.orderItems ?? o.order_items ?? []) {
      const name = item.product?.name ?? item.name ?? 'មិនស្គាល់'
      map[name] = (map[name] ?? 0) + Number(item.quantity ?? item.qty ?? 1)
    }
  }
  return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5)
})

function exportCsv() {
  // ការពារ Excel មិនឱ្យអានអត្ថបទជារូបមន្ត
  const cell = (v) => {
    let s = String(v ?? '')
    if (/^[=+\-@]/.test(s)) s = "'" + s
    return `"${s.replace(/"/g, '""')}"`
  }
  const rows = [
    ['Order ID', 'Date', 'Customer', 'Status', 'Total'],
    ...filtered.value.map((o) => [getId(o), day(getDate(o)), getCustomer(o), getStatus(o), getTotal(o)]),
  ]
  const csv = '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'sales-report.csv'
  a.click()
  URL.revokeObjectURL(url)
}

// បោះពុម្ពតែតារាងបញ្ជី Order (មិនយក sidebar និងកាត)
const listTable = ref(null)

// បង្ហាញ ៥០ order ក្នុងមួយទំព័រ
const PER_PAGE = 50
const page = ref(1)
const printing = ref(false)
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / PER_PAGE)))
const rows = computed(() =>
  printing.value
    ? filtered.value
    : filtered.value.slice((page.value - 1) * PER_PAGE, page.value * PER_PAGE),
)
watch([from, to, orders], () => (page.value = 1))

async function print() {
  if (!listTable.value) return
  // បង្ហាញគ្រប់ជួរមួយភ្លែត ដើម្បីបោះពុម្ពទាំងអស់
  printing.value = true
  await nextTick()
  const tableHtml = listTable.value.outerHTML
  printing.value = false
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0'
  document.body.appendChild(frame)
  const win = frame.contentWindow
  win.document.write(`
    <meta charset="utf-8">
    <title>បញ្ជី Order</title>
    <style>
      body { font-family: 'Khmer OS Battambang', 'Noto Sans Khmer', sans-serif; color: #111; }
      h2 { text-align: center; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th, td { border: 1px solid #999; padding: 6px 8px; text-align: left; }
      th:last-child, td:last-child { text-align: right; }
      tr { break-inside: avoid; }
    </style>
    <h2>បញ្ជី Order</h2>
    ${tableHtml}
  `)
  win.document.close()
  win.onafterprint = () => frame.remove()
  win.focus()
  win.print()
}

onMounted(load)
</script>

<template>
  <div class="report">
    <header class="head">
      <div>
        <h1>របាយការណ៍ការលក់</h1>
        <p class="sub">ទិដ្ឋភាពរួមនៃចំណូល Order និងផលិតផល</p>
      </div>
      <div class="actions no-print">
        <button class="btn ghost" @click="exportCsv" :disabled="!filtered.length">⬇ Export CSV</button>
        <button class="btn ghost" @click="print">🖨 បោះពុម្ពបញ្ជី</button>
        <button class="btn gold" @click="load" :disabled="loading">↻ ទាញថ្មី</button>
      </div>
    </header>

    <div class="filters no-print">
      <label>ពីថ្ងៃ <input v-model="from" type="date" /></label>
      <label>ដល់ថ្ងៃ <input v-model="to" type="date" /></label>
      <button v-if="from || to" class="btn ghost" @click="from = to = ''">✕ សម្អាត</button>
    </div>

    <div v-if="loading" class="panel state"><div class="spinner"></div>កំពុងផ្ទុក...</div>
    <div v-else-if="error" class="panel state error">⚠ មានបញ្ហា៖ {{ error }}</div>

    <template v-else>
      <section class="cards">
        <div class="stat main">
          <i>💰</i><span>ចំណូលសរុប</span><strong>{{ money(revenue) }}</strong>
        </div>
        <div class="stat">
          <i>🧾</i><span>ចំនួន Order</span><strong>{{ filtered.length }}</strong>
        </div>
        <div class="stat">
          <i>📊</i><span>មធ្យមក្នុងមួយ Order</span><strong>{{ money(average) }}</strong>
        </div>
        <div class="stat">
          <i>✖</i><span>Order បានបោះបង់</span><strong>{{ filtered.length - valid.length }}</strong>
        </div>
      </section>

      <section class="grid">
        <div class="panel">
          <h2>ចំណូលប្រចាំថ្ងៃ</h2>
          <p v-if="!daily.length" class="empty">គ្មានទិន្នន័យ</p>
          <div v-for="row in daily" :key="row.date" class="bar-row">
            <span>{{ row.date }}</span>
            <div class="track"><div class="bar" :style="{ width: row.width + '%' }"></div></div>
            <b>{{ money(row.total) }}</b>
          </div>
        </div>
        <div class="panel">
          <h2>ផលិតផលលក់ដាច់ ៥</h2>
          <p v-if="!topProducts.length" class="empty">គ្មានទិន្នន័យ</p>
          <div v-for="([name, qty], i) in topProducts" :key="name" class="product">
            <span class="rank">{{ i + 1 }}</span>
            <span class="name">{{ name }}</span>
            <b>{{ qty }}</b>
          </div>
        </div>
      </section>

      <section class="panel table-wrap">
        <h2>បញ្ជី Order</h2>
        <table ref="listTable">
          <thead>
            <tr><th>ID</th><th>កាលបរិច្ឆេទ</th><th>អតិថិជន</th><th>ស្ថានភាព</th><th class="num">សរុប</th></tr>
          </thead>
          <tbody>
            <tr v-for="o in rows" :key="getId(o)">
              <td class="id">#{{ String(getId(o)).slice(-6) }}</td>
              <td>{{ day(getDate(o)) }}</td>
              <td>{{ getCustomer(o) }}</td>
              <td><span class="badge" :class="getStatus(o)">{{ getStatus(o) }}</span></td>
              <td class="num">{{ money(getTotal(o)) }}</td>
            </tr>
            <tr v-if="!filtered.length"><td colspan="5" class="empty">គ្មាន Order</td></tr>
          </tbody>
        </table>
        <div v-if="totalPages > 1" class="pager no-print">
          <button class="btn ghost" @click="page--" :disabled="page === 1">‹ មុន</button>
          <span>ទំព័រ {{ page }} / {{ totalPages }} (សរុប {{ filtered.length }})</span>
          <button class="btn ghost" @click="page++" :disabled="page === totalPages">បន្ទាប់ ›</button>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.report {
  --bg: #0f172a; --panel: #10182b; --line: #1e293b; --gold: #ffb800; --text: #e2e8f0; --muted: #94a3b8;
  background: var(--bg); color: var(--text); min-height: 100vh; padding: 28px; border-radius: 16px;
}
.head, .actions, .filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
.head { justify-content: space-between; margin-bottom: 20px; }
h1 { font-size: 26px; font-weight: 700; margin: 0; }
h2 { font-size: 15px; color: var(--gold); margin: 0 0 16px; }
.sub { color: var(--muted); font-size: 13px; margin: 4px 0 0; }
.btn { border-radius: 10px; padding: 9px 16px; font-size: 14px; cursor: pointer; transition: .2s; }
.btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.15); }
.btn:disabled { opacity: .4; cursor: default; }
.gold { background: linear-gradient(90deg, #ff9d00, #ffc800); color: #1a1200; border: 0; font-weight: 700; }
.ghost { background: transparent; color: var(--text); border: 1px solid var(--line); }
.filters { margin-bottom: 20px; font-size: 13px; color: var(--muted); }
input { background: #080d1e; color: var(--text); color-scheme: dark; border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; margin-left: 6px; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 16px; margin-bottom: 16px; }
.stat, .panel { background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 20px; }
.stat i { display: inline-flex; width: 38px; height: 38px; align-items: center; justify-content: center; border-radius: 10px; background: #ffb8001a; font-style: normal; margin-bottom: 12px; }
.stat span { display: block; color: var(--muted); font-size: 13px; }
.stat strong { font-size: 26px; }
.stat.main { background: linear-gradient(135deg, #ffb8001f, var(--panel)); border-color: var(--gold); }
.stat.main strong { color: var(--gold); }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; margin-bottom: 16px; }
.bar-row { display: grid; grid-template-columns: 82px 1fr 90px; gap: 10px; align-items: center; font-size: 12px; margin-bottom: 10px; color: var(--muted); }
.bar-row b { color: var(--text); text-align: right; }
.track { height: 10px; background: #ffffff0d; border-radius: 99px; overflow: hidden; }
.bar { height: 100%; border-radius: 99px; background: linear-gradient(90deg, #ff9d00, #ffc800); print-color-adjust: exact; }
.product { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.product .name { flex: 1; }
.rank { width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: #ffb8001a; color: var(--gold); font-size: 13px; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 14px; }
th { color: var(--muted); font-size: 12px; font-weight: 600; }
th, td { text-align: left; padding: 12px 10px; border-bottom: 1px solid var(--line); }
tbody tr:hover { background: #ffb8000d; }
.num { text-align: right; }
.pager { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 16px; font-size: 13px; color: var(--muted); }
.id { font-family: monospace; color: var(--gold); }
.badge { padding: 4px 10px; border-radius: 99px; font-size: 12px; background: #ffffff14; text-transform: capitalize; }
.badge.pending, .badge.processing { background: #f59e0b26; color: #fbbf24; }
.badge.completed, .badge.delivered, .badge.paid { background: #22c55e26; color: #4ade80; }
.badge.cancelled, .badge.canceled { background: #ef444426; color: #f87171; }
.state { display: flex; gap: 12px; align-items: center; justify-content: center; padding: 48px; color: var(--muted); }
.state.error { color: #f87171; }
.spinner { width: 20px; height: 20px; border: 3px solid var(--line); border-top-color: var(--gold); border-radius: 50%; animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.empty { color: var(--muted); text-align: center; }
@media print {
  .report { --bg: #fff; --panel: #fff; --line: #ddd; --gold: #92600a; --text: #111; --muted: #555; padding: 0; }
  .stat.main { background: #fff; }
  input { background: #fff; }
  .no-print { display: none; }
}
</style>