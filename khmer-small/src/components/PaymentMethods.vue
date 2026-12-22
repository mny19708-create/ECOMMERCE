<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
      @click.self="onBackdropClick"
    >
      <div
        class="relative bg-[#111008] border border-amber-500/40 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-scale-up"
      >
        <div class="bg-[#C8102E] px-5 py-3 flex items-center justify-between">
          <span class="font-black text-white text-lg tracking-widest">KHQR</span>
          <span class="text-white/80 text-xs font-light">Scan to Pay</span>
        </div>

        <div class="px-5 pt-4 pb-2 border-b border-white/10">
          <p class="text-white/60 text-xs uppercase tracking-wider">Merchant</p>
          <p class="font-bold text-white text-base">{{ qrData?.merchant_name || merchantName }}</p>
          <p class="font-black text-2xl text-white mt-1">
            {{ Number(amount || 0).toFixed(2) }}
            <span class="text-base font-normal text-white/70">USD</span>
          </p>
          <p class="text-white/50 text-xs mt-0.5">{{ orderNumber }}</p>
        </div>

        <div class="flex flex-col items-center px-6 py-5">
          <div v-if="loading" class="flex flex-col items-center gap-3 py-8">
            <div class="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
            <p class="text-amber-200/70 text-sm">កំពុងបង្កើត QR Code...</p>
          </div>

          <div v-else-if="error" class="flex flex-col items-center gap-3 py-6 text-center">
            <span class="text-4xl">⚠️</span>
            <p class="text-red-400 text-sm">{{ error }}</p>
            <button
              type="button"
              @click="generate"
              class="mt-2 px-4 py-2 bg-amber-500 text-black text-sm font-bold rounded-xl hover:bg-amber-400 transition"
            >
              សាកល្បងម្ដងទៀត
            </button>
          </div>

          <div v-else-if="paid" class="flex flex-col items-center gap-4 py-8 text-center">
            <div class="text-6xl animate-bounce">✅</div>
            <p class="font-bold text-emerald-400 text-lg">ការទូទាត់ជោគជ័យ!</p>
            <p class="text-amber-200/70 text-sm">ការបញ្ជាទិញរបស់អ្នកត្រូវបានបញ្ជាក់</p>
          </div>

          <div v-else-if="qrData" class="w-full flex flex-col items-center gap-3">
            <div class="relative">
              <img
                v-if="qrData.qr_image"
                :src="qrData.qr_image"
                alt="KHQR Payment QR"
                class="w-56 h-56 rounded-xl border-4 border-white"
              />
              <div
                v-else
                class="w-56 h-56 rounded-xl border-4 border-white bg-white flex items-center justify-center p-2"
              >
                <p class="text-black text-[8px] break-all font-mono">{{ qrData.qr_string }}</p>
              </div>
              <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div class="bg-white rounded-full p-1.5 shadow-lg">
                  <div class="w-8 h-8 bg-[#C8102E] rounded-full flex items-center justify-center">
                    <span class="text-white text-xs font-black">KH</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              class="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono font-bold"
              :class="timeLeft > 60 ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30' : 'bg-red-950/60 text-red-400 border border-red-500/40 animate-pulse'"
            >
              <span>⏱</span>
              <span>{{ formattedTime }}</span>
            </div>

            <div class="flex items-center gap-2 text-xs text-amber-200/60">
              <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse inline-block"></span>
              <span>កំពុងរងចាំការទូទាត់...</span>
            </div>
          </div>
        </div>

        <div class="px-5 pb-5 flex gap-3">
          <button
            v-if="!paid"
            type="button"
            @click="onCancel"
            class="flex-1 py-2.5 rounded-xl border border-amber-600/40 text-amber-300 text-sm font-semibold hover:bg-amber-950/40 transition"
          >
            បោះបង់
          </button>
          <button
            v-if="paid"
            type="button"
            @click="onDone"
            class="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-bold text-sm hover:brightness-110 transition"
          >
            បន្ត ➔
          </button>
          <button
            v-if="!paid && qrData && !loading"
            type="button"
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
  merchantName: { type: String, default: 'VA MANY' }
})

const emit = defineEmits(['paid', 'cancel'])

const loading = ref(false)
const error = ref('')
const paid = ref(false)
const qrData = ref(null)
const timeLeft = ref(600)

let pollTimer = null
let countdownTimer = null

const formattedTime = computed(() => {
  const m = Math.floor(timeLeft.value / 60)
  const s = timeLeft.value % 60
  return `${m}:${s.toString().padStart(2, '0')}`
})

watch(
  () => props.visible,
  (val) => {
    if (val && props.orderId) {
      reset()
      generate()
    } else {
      stopTimers()
    }
  }
)

function reset() {
  stopTimers()
  loading.value = false
  error.value = ''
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
  qrData.value = null
  paid.value = false

  try {
    const data = await paymentService.generateKhqr(props.orderId)
    qrData.value = data
    timeLeft.value = 600
    startPolling()
    startCountdown()
  } catch (err) {
    const code = err?.response?.data?.code
    if (code === 'ALREADY_PAID') {
      const check = await paymentService.checkKhqr(props.orderId).catch(() => null)
      if (check?.status === 'paid') {
        paid.value = true
      } else {
        error.value = 'មិនអាចបញ្ជាក់ស្ថានភាពទូទាត់បានទេ។'
      }
    } else {
      error.value = err?.response?.data?.message || 'មិនអាចបង្កើត QR បានទេ។'
    }
  } finally {
    loading.value = false
  }
}

function startPolling() {
  const activeOrderId = props.orderId
  pollTimer = setInterval(async () => {
    if (!props.visible || !props.orderId || props.orderId !== activeOrderId || paid.value) return
    try {
      const result = await paymentService.checkKhqr(activeOrderId)
      if (result?.status === 'paid' && Number(result?.order_id ?? activeOrderId) === Number(activeOrderId)) {
        paid.value = true
        stopTimers()
      }
    } catch (_) {}
  }, 3000)
}

function startCountdown() {
  countdownTimer = setInterval(() => {
    if (timeLeft.value <= 0) {
      stopTimers()
      error.value = 'QR Code ផុតកំណត់ហើយ។ សូមចុច "QR ថ្មី"។'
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
  if (!paid.value) return
  stopTimers()
  emit('paid', { paid: true, status: 'paid', order_id: props.orderId })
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