<!-- src/views/admin/siteBar.vue -->
<template>
  <aside class="w-64 shrink-0 sticky top-0 h-screen overflow-y-auto bg-[#15120D] border-r border-amber-600/30 font-khmer flex flex-col justify-between p-4 text-amber-50">

    <!-- Top Brand / Logo -->
    <div class="space-y-6">
      <div class="flex items-center gap-3 px-2 py-3 border-b border-amber-600/20">
        <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center text-slate-950 font-bold text-lg shadow-lg shadow-amber-600/20">
          ❖
        </div>
        <div>
          <h1 class="font-bold text-white text-sm tracking-wide">{{ auth.isAdmin ? 'Admin Console' : 'Staff Console' }}</h1>
          <p class="text-[10px] text-amber-400">Khmer Handmade</p>
        </div>
      </div>

      <!-- Navigation Links -->
      <nav class="space-y-1.5 text-xs">
        <router-link
          v-for="item in visibleMenu"
          :key="item.to"
          :to="item.to"
          class="sidebar-item"
          active-class="sidebar-active"
        >
          <span><img :src="iconUrl(item.icon)" width="18" alt="" style="display:inline; margin-right:8px">
{{ item.label }}</span>
        </router-link>
      </nav>
    </div>

    <!-- Footer / Logout -->
    <div class="pt-4 border-t border-amber-600/20 space-y-1">
      <router-link
        to="/"
        class="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs text-amber-100/70 hover:bg-amber-600/10 transition"
      >
        <span><img :src="iconUrl('globe')" width="18" alt="" style="display:inline; margin-right:8px"> មើលគេហទំព័រ</span>
      </router-link>
      <button
        @click="handleLogout"
        class="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-red-400 hover:bg-red-500/10 transition"
      >
        <span><img :src="iconUrl('log-out')" width="18" alt="" style="display:inline; margin-right:8px"> ចាកចេញពីប្រព័ន្ធ</span>
      </button>
    </div>

  </aside>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

const iconUrl = (name) => `https://api.iconify.design/lucide/${name}.svg?color=%23ffb800`

const menu = [
  { to: '/admin/dashboard', icon: 'layout-dashboard', label: 'ផ្ទាំងគ្រប់គ្រង (Dashboard)', permission: 'dashboard' },
  { to: '/admin/products', icon: 'package', label: 'គ្រប់គ្រងផលិតផល', permission: 'products' },
  { to: '/admin/categories', icon: 'folder', label: 'គ្រប់គ្រងប្រភេទ', permission: 'categories' },
  { to: '/admin/orders', icon: 'package-check', label: 'ការបញ្ជាទិញ (Orders)', permission: 'orders' },
  { to: '/admin/customers', icon: 'users', label: 'អតិថិជន (Customers)', permission: 'customers' },
  { to: '/admin/reviews', icon: 'star', label: 'មតិយោបល់ (Reviews)', permission: 'reviews' },
  { to: '/admin/promotions', icon: 'gift', label: 'បញ្ចុះតម្លៃ (Promotions)', permission: 'promotions' },
  { to: '/admin/cms', icon: 'file-text', label: 'គ្រប់គ្រងមាតិកា (CMS)', permission: 'cms' },
  { to: '/admin/staff', icon: 'briefcase', label: 'គ្រប់គ្រងបុគ្គលិក (Staff)', adminOnly: true },
  { to: '/admin/settings', icon: 'settings', label: 'ការកំណត់ប្រព័ន្ធ', adminOnly: true },
  { to: '/admin/reports', icon: 'chart-column', label: 'របាយការណ៍ (Reports)', permission: 'dashboard' },
]
// Staff only see assigned modules; the router guard and API enforce the same permissions.
const visibleMenu = computed(() => menu.filter((m) => {
  if (m.adminOnly) return auth.isAdmin
  return auth.isAdmin || auth.user?.permissions?.includes(m.permission)
}))

const handleLogout = async () => {
  if (!confirm('តើអ្នកពិតជាចង់ចាកចេញពីប្រព័ន្ធ Admin មែនទេ?')) return
  await auth.logout()
  router.push({ name: 'admin-login' })
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');
.font-khmer {
  font-family: 'Kantumruy Pro', sans-serif;
}

.sidebar-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  color: rgba(254, 243, 199, 0.7);
  transition: all 0.2s ease;
}

.sidebar-item:hover {
  background-color: rgba(217, 119, 6, 0.15);
  color: #fef3c7;
}

.sidebar-active {
  background: linear-gradient(to right, rgba(245, 158, 11, 0.2), rgba(217, 119, 6, 0.05));
  border-left: 3px solid #fbbf24;
  color: #fff;
  font-weight: bold;
}
</style>