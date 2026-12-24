<!-- src/views/admin/ManageStaff.vue (admin only: /admin/staff) -->
<template>
  <div class="p-6 max-w-5xl mx-auto space-y-6 font-khmer bg-[#0D0B08] min-h-screen text-amber-50">
    <div class="border-b border-amber-600/20 pb-4 flex items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-white"><img src="https://api.iconify.design/lucide/users.svg?color=%23ffb800" width="24" alt="" class="inline mr-2"> គ្រប់គ្រងបុគ្គលិក (Staff)</h1>
        <p class="text-xs text-amber-200/60 mt-1">សិទ្ធិចូលប្រើផ្នែករបស់ Staff ត្រូវបានកំណត់ដោយ Admin នៅក្នុង System Settings។</p>
      </div>
      <button @click="openCreate" class="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400">+ បន្ថែមបុគ្គលិក</button>
    </div>

    <div v-if="errorMsg" class="bg-red-950/60 border border-red-500/40 text-red-300 p-3.5 rounded-xl text-xs">{{ errorMsg }}</div>
    <div v-if="okMsg" class="bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 p-3.5 rounded-xl text-xs">{{ okMsg }}</div>

    <div class="bg-[#15120D] border border-amber-600/30 rounded-2xl overflow-x-auto">
      <table class="w-full text-left text-xs">
        <thead class="text-amber-300/70 border-b border-amber-600/20">
          <tr><th class="p-4">ឈ្មោះ</th><th class="p-4">អ៊ីមែល</th><th class="p-4">តួនាទី (Role)</th><th class="p-4">ស្ថានភាព</th><th class="p-4 text-right">សកម្មភាព</th></tr>
        </thead>
        <tbody class="divide-y divide-amber-600/10">
          <tr v-if="loading"><td colspan="5" class="p-6 text-center text-amber-200/60">កំពុងផ្ទុក...</td></tr>
          <tr v-else-if="!staff.length"><td colspan="5" class="p-6 text-center text-amber-200/60">មិនទាន់មានបុគ្គលិកទេ</td></tr>
          <tr v-for="s in staff" :key="s.id" class="hover:bg-amber-500/5">
            <td class="p-4 font-semibold text-white">{{ s.full_name }}</td>
            <td class="p-4 text-amber-200">{{ s.email }}</td>
            <td class="p-4">
              <span v-if="!getSections(s)" class="text-amber-200/40">គ្មានទិន្នន័យ</span>
              <span v-else-if="!getSections(s).length" class="text-amber-200/40">មិនទាន់កំណត់</span>
              <div v-else class="flex flex-wrap gap-1">
                <span v-for="name in getSections(s)" :key="name" class="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-amber-500/10 text-amber-300 border-amber-500/30">
                  {{ name }}
                </span>
              </div>
            </td>
            <td class="p-4">
              <span class="px-2.5 py-1 rounded-full text-[10px] font-bold border"
                :class="s.is_active ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' : 'bg-red-500/10 text-red-300 border-red-500/30'">
                {{ s.is_active ? 'សកម្ម' : 'បានបិទ' }}
              </span>
            </td>
            <td class="p-4 text-right space-x-3">
              <button @click="openReset(s)" class="text-amber-400 font-semibold hover:underline">ប្តូរលេខសម្ងាត់</button>
              <button @click="toggle(s)" class="font-semibold hover:underline" :class="s.is_active ? 'text-red-400' : 'text-emerald-400'">
                {{ s.is_active ? 'បិទគណនី' : 'បើកគណនី' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Create / reset password dialog -->
    <div v-if="dialog" class="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" @click.self="dialog = null">
      <div class="w-full max-w-md bg-[#15120D] border border-amber-600/40 rounded-2xl p-6 space-y-4">
        <h2 class="text-lg font-bold text-white">{{ dialog === 'create' ? 'បន្ថែមបុគ្គលិកថ្មី' : `ប្តូរលេខសម្ងាត់៖ ${target?.full_name}` }}</h2>
        <div v-if="formError" class="bg-red-950/60 border border-red-500/40 text-red-300 p-3 rounded-xl text-xs">{{ formError }}</div>
        <template v-if="dialog === 'create'">
          <input v-model.trim="form.name" placeholder="ឈ្មោះ" class="inp" />
          <input v-model.trim="form.email" type="email" placeholder="អ៊ីមែល" class="inp" />
          <input v-model.trim="form.phone" placeholder="លេខទូរស័ព្ទ (មិនបង្ខំ)" class="inp" />
        </template>
        <input v-model="form.password" type="password" autocomplete="new-password" placeholder="លេខសម្ងាត់ (យ៉ាងតិច ៨ តួអក្សរ)" class="inp" />
        <p v-if="dialog === 'reset'" class="text-[11px] text-amber-200/60">បន្ទាប់ពីប្តូរ បុគ្គលិកនឹងត្រូវចូលគណនីម្តងទៀត។</p>
        <div class="flex justify-end gap-2 pt-2">
          <button @click="dialog = null" class="px-4 py-2 rounded-xl text-xs font-bold text-amber-300 border border-amber-500/40">បោះបង់</button>
          <button @click="submit" :disabled="saving" class="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-50">
            {{ saving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុក' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import api from '@/services/api'
import { unwrapList } from '@/services/normalizers'

const staff = ref([])
const loading = ref(false)
const saving = ref(false)
const errorMsg = ref('')
const okMsg = ref('')
const formError = ref('')
const dialog = ref(null) // 'create' | 'reset' | null
const target = ref(null)
const form = reactive({ name: '', email: '', phone: '', password: '' })

// Real server messages only: no fake data when the API fails.
const msg = (err, fallback) => err.response?.data?.message || fallback

const load = async () => {
  loading.value = true
  errorMsg.value = ''
  try {
    staff.value = unwrapList(await api.get('/admin/staff'))
    console.log('staff fields:', Object.keys(staff.value[0] ?? {}))
  } catch (err) {
    staff.value = []
    errorMsg.value = msg(err, 'មិនអាចទាញបញ្ជីបុគ្គលិកបានទេ!')
  } finally {
    loading.value = false
  }
}

// សិទ្ធិដែល Admin បានធីកក្នុង Settings > Roles
const SECTION_LABELS = {
  dashboard: 'Dashboard', products: 'ផលិតផល', categories: 'ប្រភេទ', orders: 'ការបញ្ជាទិញ',
  customers: 'អតិថិជន', reviews: 'មតិយោបល់', promotions: 'ប្រូម៉ូសិន', cms: 'CMS',
}

// ត្រឡប់ null បើ API មិនបានផ្ញើសិទ្ធិមក
const getSections = (s) => {
  let p = s.permissions ?? s.allowed_sections ?? s.sections
  if (typeof p === 'string') {
    try { p = JSON.parse(p) } catch { p = p.split(',') }
  }
  if (!p) return null
  const keys = Array.isArray(p) ? p : Object.keys(p).filter((k) => p[k])
  return keys.map((k) => SECTION_LABELS[k] ?? k)
}

const resetForm = () => Object.assign(form, { name: '', email: '', phone: '', password: '' })
const openCreate = () => { resetForm(); formError.value = ''; target.value = null; dialog.value = 'create' }
const openReset = (s) => { resetForm(); formError.value = ''; target.value = s; dialog.value = 'reset' }

const submit = async () => {
  formError.value = ''
  okMsg.value = ''
  saving.value = true
  try {
    if (dialog.value === 'create') {
      await api.post('/admin/staff', { name: form.name, email: form.email, password: form.password, ...(form.phone ? { phone: form.phone } : {}) })
      okMsg.value = 'បានបង្កើតគណនីបុគ្គលិករួចរាល់'
    } else {
      await api.put(`/admin/staff/${target.value.id}`, { password: form.password })
      okMsg.value = 'បានប្តូរលេខសម្ងាត់រួចរាល់'
    }
    dialog.value = null
    resetForm()
    await load()
  } catch (err) {
    formError.value = msg(err, 'រក្សាទុកមិនបានទេ!')
  } finally {
    saving.value = false
  }
}

const toggle = async (s) => {
  const next = !s.is_active
  if (!confirm(next ? `បើកគណនី ${s.full_name} ឡើងវិញ?` : `បិទគណនី ${s.full_name}? គាត់នឹងចេញពីប្រព័ន្ធភ្លាមៗ។`)) return
  errorMsg.value = ''
  okMsg.value = ''
  try {
    await api.put(`/admin/staff/${s.id}`, { is_active: next })
    await load()
  } catch (err) {
    errorMsg.value = msg(err, 'មិនអាចប្តូរស្ថានភាពបានទេ!')
  }
}

onMounted(load)
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');
.font-khmer { font-family: 'Kantumruy Pro', sans-serif; }
.inp { width: 100%; padding: 0.65rem 0.9rem; border-radius: 0.75rem; background: #0D0B08; border: 1px solid rgba(217, 119, 6, 0.35); color: #fffbeb; font-size: 0.8rem; outline: none; }
.inp:focus { border-color: #f59e0b; }
</style>