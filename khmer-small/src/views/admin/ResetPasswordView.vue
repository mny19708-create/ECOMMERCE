<!-- src/views/admin/ResetPasswordView.vue (route: /reset-password?token=...) -->
<template>
  <div class="min-h-screen font-khmer bg-[#0D0B08] text-amber-50 flex items-center justify-center p-4">
    <div class="max-w-md w-full bg-[#15120D] border border-amber-600/30 rounded-3xl p-8 shadow-2xl space-y-6">
      <div class="text-center space-y-2">
        <h2 class="text-2xl font-bold text-white">កំណត់លេខសម្ងាត់ថ្មី</h2>
        <p class="text-xs text-amber-200/60">សូមបញ្ចូលលេខសម្ងាត់ថ្មីយ៉ាងតិច ៨ តួអក្សរ។</p>
      </div>

      <p v-if="!token" class="text-sm text-red-400 text-center">តំណភ្ជាប់មិនត្រឹមត្រូវ ឬបាត់ token។ សូមស្នើតំណថ្មី។</p>

      <form v-else-if="!done" @submit.prevent="submit" class="space-y-4">
        <input v-model="password" type="password" minlength="8" maxlength="72" required autocomplete="new-password"
          placeholder="លេខសម្ងាត់ថ្មី"
          class="w-full bg-[#0D0B08] border border-amber-600/30 focus:border-amber-400 rounded-xl p-3 text-sm outline-none" />
        <input v-model="confirm" type="password" required autocomplete="new-password" placeholder="បញ្ជាក់លេខសម្ងាត់ថ្មី"
          class="w-full bg-[#0D0B08] border border-amber-600/30 focus:border-amber-400 rounded-xl p-3 text-sm outline-none" />
        <p v-if="message" class="text-xs text-red-400">{{ message }}</p>
        <button :disabled="loading" class="w-full bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl p-3 text-sm disabled:opacity-60">
          {{ loading ? 'កំពុងរក្សាទុក...' : 'កំណត់លេខសម្ងាត់ថ្មី' }}
        </button>
      </form>

      <div v-else class="text-center space-y-3">
        <p class="text-sm text-green-400">ប្តូរលេខសម្ងាត់បានជោគជ័យ!</p>
        <router-link to="/admin/login" class="text-amber-400 text-sm hover:underline">ចូលគណនី</router-link>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import api from '@/services/api'

const route = useRoute()
const token = typeof route.query.token === 'string' ? route.query.token : ''
const password = ref('')
const confirm = ref('')
const loading = ref(false)
const done = ref(false)
const message = ref('')

const submit = async () => {
  message.value = ''
  if (password.value !== confirm.value) {
    message.value = 'លេខសម្ងាត់មិនដូចគ្នា'
    return
  }
  loading.value = true
  try {
    await api.post('/auth/reset-password', { token, password: password.value })
    done.value = true
  } catch (err) {
    message.value = err.response?.data?.message || 'តំណភ្ជាប់ផុតកំណត់ ឬមិនត្រឹមត្រូវ'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');
.font-khmer { font-family: 'Kantumruy Pro', sans-serif; }
</style>
