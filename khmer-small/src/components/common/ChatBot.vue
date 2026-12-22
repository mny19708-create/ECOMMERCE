<template>
  <div class="fixed bottom-5 right-5 z-[70]">
    <button
      v-if="!open"
      type="button"
      @click="open = true"
      class="w-14 h-14 rounded-full bg-amber-500 text-slate-950 shadow-[0_8px_30px_rgba(245,158,11,0.45)] flex items-center justify-center hover:bg-amber-400 transition active:scale-95"
      aria-label="Open chat"
    >
      <svg viewBox="0 0 24 24" class="w-7 h-7 fill-current">
        <path d="M4 4h16a2 2 0 012 2v9a2 2 0 01-2 2H9l-5 4v-4H4a2 2 0 01-2-2V6a2 2 0 012-2zm3 5a1 1 0 100 2 1 1 0 000-2zm5 0a1 1 0 100 2 1 1 0 000-2zm5 0a1 1 0 100 2 1 1 0 000-2z" />
      </svg>
    </button>

    <div v-else class="w-[340px] max-w-[calc(100vw-24px)] h-[480px] max-h-[calc(100vh-100px)] rounded-2xl bg-white border border-amber-200 shadow-2xl overflow-hidden flex flex-col">
      <div class="px-4 py-3 bg-slate-950 text-white flex items-center justify-between">
        <div>
          <p class="text-sm font-bold text-amber-400">Khmer Handmade Assistant</p>
          <p class="text-[10px] text-emerald-400">● Online</p>
        </div>
        <button type="button" @click="open = false" class="text-xl text-slate-300 hover:text-white" aria-label="Close chat">×</button>
      </div>

      <div ref="messageList" class="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50">
        <div v-for="(message, index) in messages" :key="index" class="flex" :class="message.role === 'user' ? 'justify-end' : 'justify-start'">
          <div
            class="max-w-[82%] px-3 py-2 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap"
            :class="message.role === 'user' ? 'bg-amber-500 text-slate-950 rounded-br-md' : 'bg-white border border-slate-200 text-slate-700 rounded-bl-md'"
          >
            {{ message.content }}
          </div>
        </div>
      </div>

      <form @submit.prevent="sendMessage" class="p-3 border-t border-slate-200 bg-white flex gap-2">
        <input
          v-model.trim="draft"
          type="text"
          maxlength="2000"
          placeholder="សួរសំណួរអំពីផលិតផល..."
          class="flex-1 min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-amber-500"
        />
        <button :disabled="sending || !draft" type="submit" class="px-3 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs disabled:opacity-50">
          ផ្ញើ
        </button>
      </form>
      <button
        v-if="telegramUrl"
        type="button"
        @click="openTelegram"
        class="mx-3 mb-3 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 text-xs font-bold"
      >
        បន្តការជជែកក្នុង Telegram
      </button>
    </div>
  </div>
</template>

<script setup>
import { nextTick, onMounted, onBeforeUnmount, ref } from 'vue'
import api from '@/services/api'

const open = ref(false)
const sending = ref(false)
const draft = ref('')
const messageList = ref(null)
const telegramUrl = ref('')
let pollTimer = null
const sessionId = ref('')

const messages = ref([
  { role: 'assistant', content: 'សួស្តី! តើខ្ញុំអាចជួយអ្នករកផលិតផល, Discount, ការបញ្ជាទិញ ឬការដឹកជញ្ជូនបានដូចម្តេច?' }
])

const scrollToBottom = async () => {
  await nextTick()
  if (messageList.value) messageList.value.scrollTop = messageList.value.scrollHeight
}

const pollMessages = async () => {
  if (!open.value || !sessionId.value) return
  try {
    const res = await api.get(`/chat/${encodeURIComponent(sessionId.value)}/messages`)
    const rows = res?.data?.data
    if (Array.isArray(rows) && rows.length) {
      messages.value = [
        { role: 'assistant', content: 'សួស្តី! តើខ្ញុំអាចជួយអ្នករកផលិតផល, Discount, ការបញ្ជាទិញ ឬការដឹកជញ្ជូនបានដូចម្តេច?' },
        ...rows.map((row) => ({ role: row.role, content: row.content }))
      ]
      await scrollToBottom()
    }
  } catch {
    // Keep the local chat usable if polling is temporarily unavailable.
  }
}

const sendMessage = async () => {
  if (!draft.value || sending.value) return
  const text = draft.value
  draft.value = ''
  messages.value.push({ role: 'user', content: text })
  sending.value = true
  await scrollToBottom()

  try {
    const res = await api.post('/chat', { session_id: sessionId.value, message: text })
    const reply = res?.data?.data?.reply
    if (reply) messages.value.push({ role: 'assistant', content: reply })
  } catch (error) {
    messages.value.push({
      role: 'assistant',
      content: error.response?.data?.message || 'សូមអភ័យទោស! Chat មិនអាចភ្ជាប់បាននៅពេលនេះ។'
    })
  } finally {
    sending.value = false
    await scrollToBottom()
  }
}

const openTelegram = () => {
  if (telegramUrl.value) window.open(telegramUrl.value, '_blank', 'noopener,noreferrer')
}

const loadTelegramConfig = async () => {
  try {
    const res = await api.get('/chat/config')
    const username = String(res?.data?.data?.telegram_username || '').replace(/^@/, '')
    if (username) telegramUrl.value = `https://t.me/${username}?start=${encodeURIComponent(sessionId.value)}`
  } catch {
    telegramUrl.value = `https://t.me/Khmade_bot?start=${encodeURIComponent(sessionId.value)}`
  }
}

onMounted(() => {
  const saved = localStorage.getItem('khmer_chat_session')
  sessionId.value = saved || crypto.randomUUID()
  if (!saved) localStorage.setItem('khmer_chat_session', sessionId.value)
  loadTelegramConfig()
  pollTimer = setInterval(pollMessages, 3000)
})

onBeforeUnmount(() => clearInterval(pollTimer))
</script>
