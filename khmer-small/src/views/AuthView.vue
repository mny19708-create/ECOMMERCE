<!-- src/views/AuthView.vue -->
<template>
  <div class="min-h-screen font-khmer bg-[#0D0B08] text-amber-50 flex items-center justify-center p-4 relative overflow-hidden">
    
    <!-- Background Glow Effect -->
    <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-amber-600/10 rounded-full blur-3xl pointer-events-none"></div>

    <div class="max-w-md w-full bg-[#15120D] border border-amber-600/30 rounded-3xl p-8 shadow-2xl relative z-10 space-y-6">
      
      <!-- Header -->
      <div class="text-center space-y-2">
        <div class="text-amber-400 text-xl font-bold">༺ ❖ ༻</div>
        <h2 class="text-2xl font-bold text-white tracking-wide">
          {{ isRegister ? 'បង្កើតគណនីថ្មី' : 'ចូលប្រើប្រាស់គណនី' }}
        </h2>
        <p class="text-xs text-amber-200/60">
          {{ isRegister ? 'សូមបំពេញព័ត៌មានខាងក្រោមដើម្បីចុះឈ្មោះ' : 'សូមបញ្ចូលអ៊ីមែល និងលេខសំងាត់របស់អ្នក' }}
        </p>
      </div>

      <!-- Form (Login / Register) -->
      <form @submit.prevent="handleSubmit" class="space-y-4">
        
        <!-- បង្ហាញ Input ឈ្មោះ លុះត្រាតែជ្រើសរើស Register -->
        <div v-if="isRegister">
          <label class="block text-xs text-amber-200/80 mb-1">ឈ្មោះពេញ</label>
          <input 
            v-model="form.name"
            type="text" 
            placeholder="ឧ. សុខ ជា"
            class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-sm text-amber-50 placeholder-amber-900 focus:border-amber-400 focus:outline-none transition"
            required
          />
        </div>

        <!-- Email -->
        <div>
          <label class="block text-xs text-amber-200/80 mb-1">អាសយដ្ឋានអ៊ីមែល</label>
          <input 
            v-model="form.email"
            type="email" 
            placeholder="yourname@example.com"
            class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-sm text-amber-50 placeholder-amber-900 focus:border-amber-400 focus:outline-none transition"
            required
          />
        </div>

        <!-- Password -->
        <div>
          <label class="block text-xs text-amber-200/80 mb-1">លេខសំងាត់</label>
          <input 
            v-model="form.password"
            type="password" 
            placeholder="••••••••"
            class="w-full bg-[#0D0B08] border border-amber-600/30 rounded-xl p-3 text-sm text-amber-50 placeholder-amber-900 focus:border-amber-400 focus:outline-none transition"
            required
          />
        </div>

        <!-- Submit Button -->
        <button 
          type="submit" 
          class="w-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-110 text-slate-950 font-bold py-3.5 rounded-xl shadow-lg shadow-amber-600/20 transition-all duration-300 active:scale-95 text-sm"
        >
          {{ isRegister ? 'ចុះឈ្មោះ' : 'ចូលប្រើប្រាស់' }}
        </button>
      </form>

      <!-- Toggle Switcher សម្រាប់ផ្លាស់ប្តូររវាង Login និង Register -->
      <div class="text-center border-t border-amber-600/20 pt-4 text-xs text-amber-200/70">
        <span v-if="!isRegister">
          មិនទាន់មានគណនីមែនទេ? 
          <button @click="isRegister = true" type="button" class="text-amber-400 font-bold underline hover:text-amber-300 ml-1">
            ចុះឈ្មោះនៅទីនេះ
          </button>
        </span>
        <span v-else>
          មានគណនីរួចហើយមែនទេ? 
          <button @click="isRegister = false" type="button" class="text-amber-400 font-bold underline hover:text-amber-300 ml-1">
            ចូលប្រើប្រាស់
          </button>
        </span>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const cart = useCartStore()
const isRegister = ref(false)
const form = ref({ name: '', email: '', password: '' })
const busy = ref(false)

const handleSubmit = async () => {
  busy.value = true
  try {
    if (isRegister.value) {
      const result = await auth.register({
        name: form.value.name,
        email: form.value.email,
        password: form.value.password
      })
      if (result?.user) localStorage.setItem('user_session', JSON.stringify(result.user))
      alert('បង្កើតគណនីជោគជ័យ!')
    } else {
      const ok = await auth.login({ email: form.value.email, password: form.value.password })
      if (!ok) throw new Error(auth.error || 'ការចូលគណនីបានបរាជ័យ')
      localStorage.setItem('user_session', JSON.stringify(auth.user))
      alert('ចូលប្រើប្រាស់ជោគជ័យ!')
    }
    const guestItems = JSON.parse(localStorage.getItem('khmer_handmade_guest_cart') || '[]')
    for (const item of guestItems) {
      await cart.addToCart(item, Number(item.quantity || item.qty || 1))
    }
    localStorage.removeItem('khmer_handmade_guest_cart')
    await cart.fetchCart()
    // go back to the page that required sign-in (same-site paths only)
    const target = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    await router.push(target.startsWith('/') && !target.startsWith('//') ? target : '/')
  } catch (error) {
    alert(error.response?.data?.message || error.message || 'មានបញ្ហា សូមព្យាយាមម្ដងទៀត')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap');

.font-khmer {
  font-family: 'Kantumruy Pro', sans-serif;
}
</style>