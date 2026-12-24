<!-- src/views/admin/Dashboard.vue -->
<template>
  <div class="p-6 max-w-7xl mx-auto space-y-8 font-khmer bg-[#0D0B08] min-h-screen text-amber-50">
    
    <!-- Top Header & Welcome -->
    <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-amber-600/20 pb-6">
      <div>
        <p class="text-xs text-amber-400 tracking-wider mb-1">❖ ផ្ទាំងគ្រប់គ្រងរដ្ឋបាល (Admin Dashboard)</p>
        <h1 class="text-3xl font-bold text-white tracking-tight">សួស្តីស្វាគមន៍មកកាន់ប្រព័ន្ធគ្រប់គ្រង</h1>
      </div>
      <div class="flex items-center gap-3">
        <span
          v-if="connected !== null"
          class="text-xs border px-3.5 py-1.5 rounded-xl font-medium"
          :class="connected ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-red-950/60 border-red-500/40 text-red-300'"
        >
          {{ connected ? '🟢 ភ្ជាប់ Server បាន (API + PostgreSQL)' : '🔴 មិនអាចភ្ជាប់ Server' }}
        </span>
      </div>
    </div>

    <div v-if="errorMsg" class="bg-red-950/60 border border-red-500/40 text-red-300 p-3.5 rounded-xl text-xs">
      {{ errorMsg }}
    </div>

    <!-- 1. Key Metrics Cards (Sales Operations Overview) -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      
      <!-- Total Sales (admin only: the API does not send revenue to staff) -->
      <div v-if="auth.isAdmin" class="bg-[#15120D] border border-amber-600/30 hover:border-amber-400/60 p-6 rounded-2xl shadow-xl transition-all duration-300 group">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs text-amber-200/70 uppercase font-semibold">ចំណូលសរុប (Total Sales)</span>
          <span class="text-amber-400 text-lg group-hover:scale-110 transition-transform"><img src="https://api.iconify.design/lucide/dollar-sign.svg?color=%23ffb800" width="24" alt=""></span>
        </div>
        <h2 class="text-3xl font-extrabold text-amber-400 tracking-wide">${{ money(stats.total_revenue) }}</h2>
      </div>

      <!-- Total Orders -->
      <div class="bg-[#15120D] border border-amber-600/30 hover:border-amber-400/60 p-6 rounded-2xl shadow-xl transition-all duration-300 group">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs text-amber-200/70 uppercase font-semibold">ការកុម្ម៉ង់ (Total Orders)</span>
          <span class="text-amber-400 text-lg group-hover:scale-110 transition-transform"><img src="https://api.iconify.design/lucide/shopping-cart.svg?color=%23ffb800" width="24" alt=""></span>
        </div>
        <h2 class="text-3xl font-extrabold text-white tracking-wide">{{ stats.total_orders ?? 0 }}</h2>
      </div>

      <!-- Total Products -->
      <div class="bg-[#15120D] border border-amber-600/30 hover:border-amber-400/60 p-6 rounded-2xl shadow-xl transition-all duration-300 group">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs text-amber-200/70 uppercase font-semibold">ផលិតផល (Products)</span>
          <span class="text-amber-400 text-lg group-hover:scale-110 transition-transform"><img src="https://api.iconify.design/lucide/package.svg?color=%23ffb800" width="24" alt=""></span>
        </div>
        <h2 class="text-3xl font-extrabold text-white tracking-wide">{{ stats.total_products ?? 0 }}</h2>
      </div>

      <!-- Total Customers -->
      <div class="bg-[#15120D] border border-amber-600/30 hover:border-amber-400/60 p-6 rounded-2xl shadow-xl transition-all duration-300 group">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs text-amber-200/70 uppercase font-semibold">អតិថិជន (Customers)</span>
          <span class="text-amber-400 text-lg group-hover:scale-110 transition-transform"><img src="https://api.iconify.design/lucide/users.svg?color=%23ffb800" width="24" alt=""></span>
        </div>
        <h2 class="text-3xl font-extrabold text-white tracking-wide">{{ stats.total_users ?? 0 }}</h2>
      </div>

    </div>

    <!-- 2. Quick Action Links -->
    <div class="bg-[#15120D] border border-amber-600/30 p-6 rounded-2xl shadow-xl space-y-4">
      <h3 class="text-sm font-bold text-amber-200 uppercase tracking-wide flex items-center gap-2">
        <span>❖</span> ផ្លូវកាត់រហ័ស (Quick Modules)
      </h3>
      <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <router-link to="/admin/products" class="p-3.5 bg-amber-500/5 hover:bg-amber-500/15 border border-amber-600/30 rounded-xl text-center transition group">
          <span class="text-xl block mb-1 group-hover:scale-110 transition-transform"><img src="https://api.iconify.design/lucide/package.svg?color=%23ffb800" width="24" alt=""></span>
          <span class="text-xs font-bold text-amber-100">ផលិតផល</span>
        </router-link>
        <router-link to="/admin/orders" class="p-3.5 bg-amber-500/5 hover:bg-amber-500/15 border border-amber-600/30 rounded-xl text-center transition group">
          <span class="text-xl block mb-1 group-hover:scale-110 transition-transform"><img src="https://api.iconify.design/lucide/file-text.svg?color=%23ffb800" width="24" alt=""></span>
          <span class="text-xs font-bold text-amber-100">ការកុម្ម៉ង់</span>
        </router-link>
        <router-link v-if="auth.isAdmin" to="/admin/categories" class="p-3.5 bg-amber-500/5 hover:bg-amber-500/15 border border-amber-600/30 rounded-xl text-center transition group">
          <span class="text-xl block mb-1 group-hover:scale-110 transition-transform"><img src="https://api.iconify.design/lucide/folder.svg?color=%23ffb800" width="24" alt=""></span>
          <span class="text-xs font-bold text-amber-100">ប្រភេទ</span>
        </router-link>
        <router-link to="/admin/customers" class="p-3.5 bg-amber-500/5 hover:bg-amber-500/15 border border-amber-600/30 rounded-xl text-center transition group">
          <span class="text-xl block mb-1 group-hover:scale-110 transition-transform"><img src="https://api.iconify.design/lucide/users.svg?color=%23ffb800" width="24" alt=""></span>
          <span class="text-xs font-bold text-amber-100">អតិថិជន</span>
        </router-link>
        <router-link v-if="auth.isAdmin" to="/admin/promotions" class="p-3.5 bg-amber-500/5 hover:bg-amber-500/15 border border-amber-600/30 rounded-xl text-center transition group">
          <span class="text-xl block mb-1 group-hover:scale-110 transition-transform"><img src="https://api.iconify.design/lucide/ribbon.svg?color=%23ffb800" width="24" alt=""></span>
          <span class="text-xs font-bold text-amber-100">ប្រូម៉ូសិន</span>
        </router-link>
        <router-link v-if="auth.isAdmin" to="/admin/settings" class="p-3.5 bg-amber-500/5 hover:bg-amber-500/15 border border-amber-600/30 rounded-xl text-center transition group">
          <span class="text-xl block mb-1 group-hover:scale-110 transition-transform"><img src="https://api.iconify.design/lucide/settings.svg?color=%23ffb800" width="24" alt=""></span>
          <span class="text-xs font-bold text-amber-100">ការកំណត់</span>
        </router-link>
      </div>
    </div>

    <!-- 3. Recent Orders & System Status Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      <!-- Recent Orders Table (2 Cols) -->
      <div class="lg:col-span-2 bg-[#15120D] border border-amber-600/30 p-6 rounded-2xl shadow-xl space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-bold text-white flex items-center gap-2">
            <span class="text-amber-500 text-xs">❖</span> ការកុម្ម៉ង់ថ្មីៗ (Recent Orders)
          </h3>
          <router-link to="/admin/orders" class="text-xs text-amber-400 hover:text-amber-300 font-medium">មើលទាំងអស់ →</router-link>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-amber-600/20 text-[11px] uppercase text-amber-200/60 font-semibold">
                <th class="py-3 px-2">លេខកូដ</th>
                <th class="py-3 px-2">អតិថិជន</th>
                <th class="py-3 px-2">ទឹកប្រាក់</th>
                <th class="py-3 px-2">ស្ថានភាព</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-amber-600/10 text-xs text-amber-100">
              <tr v-for="order in recentOrders" :key="order.id" class="hover:bg-amber-500/5 transition">
                <td class="py-3.5 px-2 font-bold font-mono text-amber-400">{{ order.order_number || '#' + order.id }}</td>
                <td class="py-3.5 px-2">{{ order.customer || order.customer_name }}</td>
                <td class="py-3.5 px-2 font-bold text-amber-400"><span v-if="order.total != null">${{ money(order.total) }}</span><span v-else>-</span></td>
                <td class="py-3.5 px-2">
                  <span class="px-2.5 py-1 rounded-full text-[10px] border" :class="getStatusClass(order.status)">
                    {{ order.status }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- System Status / Audit Logs (1 Col) -->
      <div class="bg-[#15120D] border border-amber-600/30 p-6 rounded-2xl shadow-xl space-y-4">
        <h3 class="text-base font-bold text-white flex items-center gap-2">
          <span class="text-amber-500 text-xs">❖</span> ស្ថានភាពស្តុក (Stock Alerts)
        </h3>

        <div class="space-y-3.5 text-xs">
          <p class="text-amber-200/70 font-semibold">ផលិតផលជិតអស់ស្តុក (Low stock)</p>
          <p v-if="!lowStock.length" class="text-amber-300/50">គ្មានផលិតផលជិតអស់ស្តុកទេ</p>
          <div v-for="p in lowStock" :key="p.product_id" class="flex items-start justify-between gap-3 border-b border-amber-600/10 pb-3">
            <p class="text-amber-100 font-medium">📦 {{ p.product_name }}</p>
            <span class="text-red-300 font-bold shrink-0">{{ p.stock_quantity }}</span>
          </div>
        </div>

        <div class="pt-2">
          <router-link v-if="auth.isAdmin" to="/admin/settings" class="block w-full py-2.5 bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 text-center rounded-xl text-xs font-bold transition">
            ពិនិត្យមើលសេចក្តីលម្អិតប្រព័ន្ធ
          </router-link>
        </div>
      </div>

    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { dashboardService } from '@/services/dashboardService'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

const stats = ref({})
const errorMsg = ref('')
const connected = ref(null)
const recentOrders = computed(() => stats.value.recent_orders ?? [])
const lowStock = computed(() => stats.value.low_stock ?? [])
const money = (v) => Number(v || 0).toFixed(2)

onMounted(async () => {
  try {
    const res = await dashboardService.getDashboardStats()
    stats.value = res?.data ?? {}
    connected.value = true
  } catch (err) {
    console.error('Failed to load dashboard stats:', err)
    connected.value = false
    errorMsg.value = err.response?.data?.message || 'មិនអាចទាញយកស្ថិតិ Dashboard បានទេ!'
  }
})

const getStatusClass = (status) => {
  switch (String(status || '').toLowerCase()) {
    case 'pending': return 'text-amber-400 border-amber-500/40 bg-amber-950/40'
    case 'processing': return 'text-sky-300 border-sky-400/40 bg-sky-950/40'
    case 'shipped': return 'text-indigo-300 border-indigo-400/40 bg-indigo-950/40'
    case 'delivered': return 'text-emerald-300 border-emerald-400/40 bg-emerald-950/40'
    case 'cancelled': return 'text-red-300 border-red-500/40 bg-red-950/40'
    default: return 'text-gray-300 border-gray-500/40 bg-gray-950/40'
  }
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');
.font-khmer {
  font-family: 'Kantumruy Pro', sans-serif;
}
</style>
