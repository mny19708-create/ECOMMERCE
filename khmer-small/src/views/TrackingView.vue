<!-- src/views/TrackingView.vue (routes: /track and /track/:trackingNumber) -->
<template>
  <div class="min-h-screen bg-[#0D0B08] text-amber-50 font-khmer py-12 px-4">
    <div class="max-w-xl mx-auto space-y-8">
      <div class="text-center space-y-2">
        <p class="text-amber-400 text-sm">❖ ការតាមដាន ❖</p>
        <h1 class="text-3xl font-bold text-white">តាមដានការដឹកជញ្ជូន</h1>
        <p class="text-xs text-amber-200/60">បញ្ចូលលេខតាមដាន (ឧ. KH-TRK-12345678) ដែលអ្នកបានទទួល</p>
      </div>

      <form @submit.prevent="search" class="flex gap-2">
        <input v-model.trim="input" maxlength="80" placeholder="KH-TRK-..." class="flex-1 min-w-0 bg-[#15120D] border border-amber-600/30 focus:border-amber-400 rounded-xl px-4 py-3 text-sm text-amber-50 uppercase outline-none" />
        <button :disabled="loading || !input" class="px-5 py-3 rounded-xl text-sm font-bold bg-amber-500 text-slate-950 disabled:opacity-50">{{ loading ? '...' : 'តាមដាន' }}</button>
      </form>

      <p v-if="error" class="text-sm text-red-400 text-center">{{ error }}</p>

      <div v-if="result" class="bg-[#15120D] border border-amber-600/30 rounded-2xl p-6 space-y-6">
        <div class="flex justify-between text-xs">
          <div><p class="text-amber-300/60">លេខតាមដាន</p><p class="font-bold text-amber-400 tracking-wider">{{ result.tracking_number }}</p></div>
          <div class="text-right"><p class="text-amber-300/60">ក្រុមហ៊ុនដឹក</p><p class="font-bold">{{ result.courier_name }}</p></div>
        </div>

        <p v-if="result.status === 'returned'" class="text-center text-red-300 text-sm bg-red-950/40 border border-red-500/30 rounded-xl p-3">កញ្ចប់ត្រូវបានបញ្ជូនត្រឡប់មកវិញ</p>

        <ol v-else class="space-y-4">
          <li v-for="(step, i) in steps" :key="step.key" class="flex items-start gap-3">
            <span class="w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-bold border"
              :class="i <= current ? 'bg-amber-500 text-slate-950 border-amber-400' : 'border-amber-600/30 text-amber-300/40'">{{ i <= current ? '✓' : i + 1 }}</span>
            <div>
              <p class="text-sm font-bold" :class="i <= current ? 'text-white' : 'text-amber-200/40'">{{ step.label }}</p>
              <p v-if="i === current" class="text-xs text-amber-300/60">{{ fmt(result.updated_at) }}</p>
            </div>
          </li>
        </ol>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '@/services/api'

const route = useRoute()
const router = useRouter()
const input = ref(typeof route.params.trackingNumber === 'string' ? route.params.trackingNumber : '')
const result = ref(null)
const error = ref('')
const loading = ref(false)

const steps = [
  { key: 'processing', label: 'កំពុងរៀបចំកញ្ចប់' },
  { key: 'shipping', label: 'កំពុងដឹកជញ្ជូន' },
  { key: 'delivered', label: 'បានដឹកដល់ហើយ' }
]
const current = computed(() => Math.max(0, steps.findIndex((s) => s.key === result.value?.status)))
const fmt = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '')

const lookup = async (num) => {
  loading.value = true
  error.value = ''
  result.value = null
  try {
    const res = await api.get(`/shipments/track/${encodeURIComponent(num)}`)
    result.value = res.data?.data ?? null
  } catch (err) {
    error.value = err.response?.status === 404 ? 'រកមិនឃើញលេខតាមដាននេះទេ សូមពិនិត្យម្តងទៀត' : (err.response?.data?.message || 'មិនអាចតាមដានបានទេ សូមព្យាយាមម្តងទៀត')
  } finally {
    loading.value = false
  }
}

const search = () => {
  if (!input.value) return
  const num = input.value.toUpperCase()
  if (route.params.trackingNumber !== num) router.replace({ path: `/track/${encodeURIComponent(num)}` })
  lookup(num)
}

onMounted(() => { if (input.value) lookup(input.value) })
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');
.font-khmer { font-family: 'Kantumruy Pro', sans-serif; }
</style>
