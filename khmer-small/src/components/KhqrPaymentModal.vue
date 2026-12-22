<template>
  <!-- Backdrop -->
  <Teleport to="body">
    <div
      v-if="visible"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
      @click.self="onBackdropClick"
    >
      <div
        class="relative bg-[#111008] border border-amber-500/40 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-scale-up"
      >
        <!-- KHQR header bar (mimics real KHQR card) -->
        <div class="bg-[#C8102E] px-5 py-3 flex items-center justify-between">
          <span class="font-black text-white text-lg tracking-widest">KHQR</span>
          <span class="text-white/80 text-xs font-light">Scan to Pay</span>
        </div>

        <!-- Merchant info -->
        <div class="px-5 pt-4 pb-2 border-b border-white/10">
          <p class="text-white/60 text-xs uppercase tracking-wider">Merchant</p>
          <p class="font-bold text-white text-base">{{ merchantName }}</p>
          <p class="font-black text-2xl text-white mt-1">
            {{ amount.toFixed(2) }}
            <span class="text-base font-normal text-white/70">USD</span>
          </p>
          <p class="text-white/50 text-xs mt-0.5">{{ orderNumber }}</p>
        </div>

        <!-- QR image area -->
        <div class="flex flex-col items-center px-6 py-5">
          <!-- Loading state -->
          <div v-if="loading" class="flex flex-col items-center gap-3 py-8">
            <div class="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
            <p class="text-amber-200/70 text-sm">កំពុងបង្កើត QR Code...</p>
          </div>

          <!-- Error state -->
          <div v-else-if="error" class="flex flex-col items-center gap-3 py-6 text-center">
            <span class="text-4xl">⚠️</span>
            <p class="text-red-400 text-sm">{{ error }}</p>
            <button
              @click="generate"
              class="mt-2 px-4 py-2 bg-amber-500 text-black text-sm font-bold rounded-xl hover:bg-amber-400 transition"
            >
              សាកល្បងម្ដងទៀត
            </button>
          </div>

          <!-- Paid success -->
          <div v-else-if="paid" class="flex flex-col items-center gap-4 py-8 text-center">
            <div class="text-6xl animate-bounce">✅</div>
            <p class="font-bold text-emerald-400 text-lg">ការទូទាត់ជោគជ័យ!</p>
            <p class="text-amber-200/70 text-sm">ការបញ្ជាទិញរបស់អ្នកត្រូវបានបញ្ជាក់</p>
          </div>

          <!-- QR display -->
          <div v-else-if="qrData" class="w-full flex flex-col items-center gap-3">
            <!-- QR image -->
            <div class="w-full max-w-64 aspect-square">
              <img
                v-if="qrData.qr_image"
                :src="qrData.qr_image"
                alt="KHQR Payment QR"
                class="w-full h-full rounded-xl border-4 border-white bg-white object-contain"
              />
              <!-- Fallback: show qr_string as text if no image -->
              <div
                v-else
                class="w-full h-full rounded-xl border-4 border-white bg-white flex items-center justify-center p-2"
              >
                <p class="text-black text-[8px] break-all font-mono">{{ qrData.qr_string }}</p>
              </div>
            </div>
            <a
              v-if="qrData.qr_image"
              :href="qrData.qr_image"
              :download="`KHQR-${orderNumber || 'payment'}.png`"
              class="text-xs font-semibold text-amber-300 underline underline-offset-2"
            >
              ទាញយក QR ដើម្បីស្កេនពី Gallery
            </a>

            <!-- Countdown timer -->
            <div
              class="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono font-bold"
              :class="timeLeft > 60 ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30' : 'bg-red-950/60 text-red-400 border border-red-500/40 animate-pulse'"
            >
              <span>⏱</span>
              <span>{{ formattedTime }}</span>
            </div>

            <!-- Polling indicator -->
            <div class="flex items-center gap-2 text-xs text-amber-200/60">
              <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse inline-block"></span>
              <span>កំពុងរងចាំការទូទាត់...</span>
            </div>
            <p v-if="pollError" class="text-xs text-red-300 bg-red-950/50 border border-red-500/30 rounded-lg p-3 text-center">
              {{ pollError }} សូមកុំបង់ម្ដងទៀត ប្រសិនបើប្រាក់ត្រូវបានដករួចហើយ។
            </p>

            <!-- Instructions -->
            <div class="bg-[#1a1408] border border-amber-600/20 rounded-xl p-3 w-full text-xs text-amber-200/70 space-y-1">
              <p class="font-semibold text-amber-300">របៀបទូទាត់:</p>
              <p>① បើ <strong class="text-white">ABA / ACLEDA / Wing</strong> ឬ App ណាមួយ</p>
              <p>② ជ្រើស <strong class="text-white">QR Pay / Scan</strong></p>
              <p>③ Scan QR ខាងលើ រួចបញ្ជាក់ការទូទាត់</p>
              <p>បើប្រើទូរស័ព្ទតែមួយ សូមទាញយក QR ហើយជ្រើសរូបភាពពី Gallery ក្នុង App ធនាគារ</p>
            </div>
          </div>
        </div>

        <!-- Footer actions -->
        <div class="px-5 pb-5 flex gap-3">
          <button
            v-if="!paid"
            @click="onCancel"
            class="flex-1 py-2.5 rounded-xl border border-amber-600/40 text-amber-300 text-sm font-semibold hover:bg-amber-950/40 transition"
          >
            បោះបង់
          </button>
          <button
            v-if="paid"
            @click="onDone"
            class="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-bold text-sm hover:brightness-110 transition"
          >
            បន្ត ➔
          </button>
          <button
            v-if="!paid && qrData && !loading"
            @click="generate"
            class="flex-1 py-2.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-sm font-semibold hover:bg-amber-500/30 transition"
          >
            🔄 QR ថ្មី
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, onUnmounted } from 'vue'
import { paymentService } from '@/services/paymentService'

const props = defineProps({
  visible: { type: Boolean, default: false },
  orderId: { type: Number, default: null },
  orderNumber: { type: String, default: '' },
  amount: { type: Number, default: 0 },
  merchantName: { type: String, default: 'VA MANY' },
})

const emit = defineEmits(['paid', 'cancel'])

// ── state ────────────────────────────────────────────────────────────────────
const loading = ref(false)
const error = ref('')
const pollError = ref('')
const paid = ref(false)
const qrData = ref(null)
const timeLeft = ref(600) // seconds

let pollTimer = null
let countdownTimer = null
let pollInFlight = false

// ── computed ─────────────────────────────────────────────────────────────────
const formattedTime = computed(() => {
  const m = Math.floor(timeLeft.value / 60)
  const s = timeLeft.value % 60
  return `${m}:${s.toString().padStart(2, '0')}`
})

// ── watchers ─────────────────────────────────────────────────────────────────
watch(() => props.visible, (val) => {
  if (val && props.orderId) {
    reset()
    generate()
  } else {
    stopTimers()
  }
})

// ── methods ──────────────────────────────────────────────────────────────────
function reset() {
  stopTimers()
  loading.value = false
  error.value = ''
  pollError.value = ''
  paid.value = false
  qrData.value = null
  timeLeft.value = 600
}

function stopTimers() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
  if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null }
}

async function generate() {
  if (!props.orderId) return
  stopTimers()
  loading.value = true
  error.value = ''
  pollError.value = ''
  qrData.value = null
  paid.value = false

  try {
    const data = await paymentService.generateKhqr(props.orderId)
    qrData.value = data
    timeLeft.value = 600 // reset to 10 min

    startPolling()
    startCountdown()
  } catch (err) {
    const code = err?.response?.data?.code
    if (code === 'ALREADY_PAID') {
      // This order was already paid (e.g. from a previous session) — go straight to success
      paid.value = true
      emit('paid', { status: 'paid', orderId: props.orderId })
    } else {
      error.value = err?.response?.data?.message || 'មិនអាចបង្កើត QR បានទេ។ សូមព្យាយាមម្ដងទៀត។'
    }
  } finally {
    loading.value = false
  }
}

function startPolling() {
  pollTimer = setInterval(async () => {
    if (!props.orderId || !props.visible || pollInFlight) return
    const orderId = props.orderId
    pollInFlight = true
    try {
      const result = await paymentService.getOrderStatus(orderId)
      pollError.value = ''
      if (props.visible && Number(props.orderId) === Number(orderId) && result?.payment_status === 'paid' && !paid.value) {
        paid.value = true
        stopTimers()
        emit('paid', { status: 'paid', orderId: result.order_id ?? orderId })
      }
    } catch (err) {
      if (props.visible && Number(props.orderId) === Number(orderId)) {
        pollError.value = err?.response?.data?.message || 'មិនអាចពិនិត្យស្ថានភាពទូទាត់បានទេ។ សូមទាក់ទងហាង ដោយផ្តល់លេខ Order។'
      }
    } finally {
      pollInFlight = false
    }
  }, 3000) // poll every 3 seconds
}

function startCountdown() {
  countdownTimer = setInterval(() => {
    if (timeLeft.value <= 0) {
      stopTimers()
      error.value = 'QR Code ផុតកំណត់ហើយ។ សូមចុច "QR ថ្មី" ដើម្បីសាក QR ថ្មី។'
      qrData.value = null
      return
    }
    timeLeft.value--
  }, 1000)
}

function onBackdropClick() {
  if (!paid.value) onCancel()
}

function onCancel() {
  stopTimers()
  emit('cancel')
}

function onDone() {
  stopTimers()
  emit('paid', { status: 'paid' })
}

onUnmounted(() => stopTimers())
</script>

<style scoped>
@keyframes scaleUp {
  from { opacity: 0; transform: scale(0.93) translateY(10px); }
  to   { opacity: 1; transform: scale(1)    translateY(0); }
}
.animate-scale-up {
  animation: scaleUp 0.25s cubic-bezier(.16,1,.3,1) forwards;
}
</style>
