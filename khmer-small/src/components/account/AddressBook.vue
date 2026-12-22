<!-- src/components/account/AddressBook.vue : saved delivery addresses (used in /account?tab=addresses) -->
<template>
  <section class="space-y-6">
    <div class="flex items-center justify-between gap-3">
      <div>
        <h2 class="text-base font-bold flex items-center gap-2"><span class="text-amber-500 text-xs">❖</span> សៀវភៅអាសយដ្ឋាន</h2>
        <p class="text-xs text-amber-200/60 mt-1">រក្សាទុកអាសយដ្ឋានដើម្បីជ្រើសរើសភ្លាមៗពេលបញ្ជាទិញ (អតិបរមា ១០)។</p>
      </div>
      <button v-if="!editing" type="button" class="btn-gold" :disabled="store.addresses.length >= 10" @click="openNew">+ អាសយដ្ឋានថ្មី</button>
    </div>

    <p v-if="store.error" class="text-sm text-red-400">{{ store.error }}</p>

    <!-- Form -->
    <form v-if="editing" class="card p-6 sm:p-8 space-y-4" @submit.prevent="submit">
      <h3 class="text-sm font-bold text-amber-300">{{ form.id ? 'កែប្រែអាសយដ្ឋាន' : 'អាសយដ្ឋានថ្មី' }}</h3>
      <div class="grid sm:grid-cols-2 gap-4">
        <div>
          <label class="lbl">ឈ្មោះអ្នកទទួល *</label>
          <input v-model.trim="form.recipient" type="text" class="inp" placeholder="ឧ. សុខ ជា" required />
        </div>
        <div>
          <label class="lbl">លេខទូរស័ព្ទ *</label>
          <input v-model.trim="form.phone" type="tel" class="inp" placeholder="012 345 678" required />
        </div>
        <div>
          <label class="lbl">រាជធានី/ខេត្ត *</label>
          <select v-model="form.province" class="inp" required>
            <option value="" disabled>ជ្រើសរើស...</option>
            <option v-for="p in PROVINCES" :key="p" :value="p">{{ p }}</option>
          </select>
        </div>
        <div>
          <label class="lbl">ខណ្ឌ/ស្រុក</label>
          <input v-model.trim="form.district" type="text" class="inp" />
        </div>
        <div class="sm:col-span-2">
          <label class="lbl">សង្កាត់/ឃុំ</label>
          <input v-model.trim="form.commune" type="text" class="inp" />
        </div>
        <div class="sm:col-span-2">
          <label class="lbl">ផ្ទះលេខ, ផ្លូវ, ភូមិ *</label>
          <textarea v-model.trim="form.detail" rows="2" class="inp resize-none" placeholder="ផ្ទះលេខ, ផ្លូវ..." required></textarea>
        </div>
      </div>
      <label class="flex items-center gap-2 text-sm text-amber-100/80">
        <input v-model="form.isDefault" type="checkbox" class="accent-amber-500" :disabled="form.wasDefault" />
        កំណត់ជាអាសយដ្ឋានលំនាំដើម
      </label>
      <div class="flex gap-3">
        <button type="submit" class="btn-gold" :disabled="store.loading">រក្សាទុក</button>
        <button type="button" class="btn-outline" @click="close">បោះបង់</button>
      </div>
    </form>

    <!-- List -->
    <p v-if="store.loading && !store.addresses.length" class="text-sm text-amber-200/60">កំពុងផ្ទុក...</p>
    <div v-else-if="!store.addresses.length && !editing" class="card p-8 text-center text-sm text-amber-200/70">
      អ្នកមិនទាន់មានអាសយដ្ឋានដែលបានរក្សាទុកទេ។
    </div>
    <div class="grid md:grid-cols-2 gap-4">
      <article v-for="a in store.addresses" :key="a.id" class="card p-5 space-y-3" :class="a.isDefault ? 'ring-1 ring-amber-500/60' : ''">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="font-semibold text-amber-50 truncate">{{ a.recipient }}</p>
            <p class="text-xs text-amber-200/70">{{ a.phone }}</p>
          </div>
          <span v-if="a.isDefault" class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 shrink-0">លំនាំដើម</span>
        </div>
        <p class="text-sm text-amber-100/80 break-words">{{ formatAddress(a) }}</p>
        <div class="flex flex-wrap gap-4 text-xs font-semibold">
          <button type="button" class="text-amber-400 hover:underline" @click="openEdit(a)">កែប្រែ</button>
          <button v-if="!a.isDefault" type="button" class="text-emerald-400 hover:underline" @click="makeDefault(a)">កំណត់ជាលំនាំដើម</button>
          <button type="button" class="text-red-400 hover:underline" @click="remove(a)">លុប</button>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useAddressStore } from '@/stores/address'
import { formatAddress } from '@/services/normalizers'
import { PROVINCES } from '@/constants/provinces'

const store = useAddressStore()
const editing = ref(false)
const empty = () => ({ id: null, recipient: '', phone: '', province: '', district: '', commune: '', detail: '', isDefault: false, wasDefault: false })
const form = reactive(empty())

const openNew = () => { Object.assign(form, empty(), { isDefault: store.addresses.length === 0 }); store.error = null; editing.value = true }
const openEdit = (a) => { Object.assign(form, empty(), a, { wasDefault: a.isDefault }); store.error = null; editing.value = true }
const close = () => { editing.value = false }

const submit = async () => {
  const data = { ...form }
  const ok = form.id ? await store.updateAddress(form.id, data) : await store.addAddress(data)
  if (ok) close()
}
const makeDefault = (a) => store.setDefault(a.id)
const remove = async (a) => {
  if (!confirm(`លុបអាសយដ្ឋានរបស់ ${a.recipient}?`)) return
  await store.removeAddress(a.id)
}

onMounted(() => { store.reset(); store.fetchAddresses() })
</script>

<style scoped>
.card { display: block; background: #15120d; border: 1px solid rgba(217, 119, 6, 0.3); border-radius: 1rem; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4); }
.lbl { display: block; margin-bottom: 0.4rem; font-size: 0.7rem; letter-spacing: 0.04em; color: rgba(253, 230, 138, 0.65); }
.inp { width: 100%; padding: 0.7rem 0.9rem; font-size: 0.9rem; color: #fef3c7; background: #0d0b08; border: 1px solid rgba(217, 119, 6, 0.3); border-radius: 0.75rem; outline: none; }
.inp:focus { border-color: #f59e0b; box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.15); }
.btn-gold { padding: 0.65rem 1.4rem; font-size: 0.8rem; font-weight: 700; color: #0f172a; background: #f59e0b; border-radius: 9999px; }
.btn-gold:hover { background: #fbbf24; }
.btn-gold:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-outline { padding: 0.65rem 1.4rem; font-size: 0.8rem; font-weight: 600; color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.5); border-radius: 9999px; }
</style>
