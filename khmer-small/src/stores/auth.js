// src/stores/auth.js
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/services/api'

const env = import.meta.env

// បើក/បិទ mock តាម .env → VITE_USE_MOCK=true | false
const USE_MOCK = env.VITE_USE_MOCK === 'true'

// Endpoint (មាន default; ប្តូរបានតាម .env ពេលក្រោយ បើ backend ប្រើ path ផ្សេង)
const LOGIN_ENDPOINT = env.VITE_LOGIN_ENDPOINT || '/auth/login'
const REGISTER_ENDPOINT = env.VITE_REGISTER_ENDPOINT || '/auth/register'

// Mock admin (ប្រើតែពេល VITE_USE_MOCK=true)
const MOCK_ADMIN = {
  email: env.VITE_MOCK_ADMIN_EMAIL || 'admin@test.com',
  password: env.VITE_MOCK_ADMIN_PASSWORD || '12345678',
  user: { id: 1, name: 'Admin', email: 'admin@test.com', role: 'admin' }
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref(JSON.parse(localStorage.getItem('user') || 'null'))
  const token = ref(localStorage.getItem('token') || null)
  const loading = ref(false)
  const error = ref(null)

  const isAuthenticated = computed(() => !!token.value)
    const userRole = computed(() => user.value?.role || 'guest')
  // Roles: customer (shop), staff (back office), admin (everything)
  const isAdmin = computed(() => userRole.value === 'admin')
  const isBackOffice = computed(() => userRole.value === 'admin' || userRole.value === 'staff')

  const saveSession = (newToken, newUser) => {
    token.value = newToken
    user.value = newUser
    localStorage.setItem('token', newToken)
    localStorage.setItem('user', JSON.stringify(newUser))
  }

  // ១. ចូលគណនី (Login)
  const requires2fa = ref(false)
  const completeTwoFactor = (newToken) => {
    token.value = newToken
    localStorage.setItem('token', newToken)
    requires2fa.value = false
  }

  const login = async (credentials) => {
    try {
      loading.value = true
      error.value = null

      // ----- MOCK (តែពេល VITE_USE_MOCK=true) -----
      if (USE_MOCK) {
        if (
          credentials.email === MOCK_ADMIN.email &&
          credentials.password === MOCK_ADMIN.password
        ) {
          saveSession('mock-admin-token', MOCK_ADMIN.user)
          return true
        }
        error.value = 'អ៊ីមែល ឬលេខសម្ងាត់មិនត្រឹមត្រូវ (Mock mode)'
        return false
      }

      // ----- Backend ពិត -----
      const response = await api.post(LOGIN_ENDPOINT, credentials)
      saveSession(response.data.token, response.data.user)
      // Admin 2FA (ADMIN_2FA_REQUIRED=true on the backend): the token only becomes fully valid after /admin/2fa/verify
      requires2fa.value = !!response.data.requires_2fa
      return true
    } catch (err) {
      error.value =
        err.response?.data?.message ||
        (err.code === 'ERR_NETWORK'
          ? 'មិនអាចភ្ជាប់ទៅ Server បានទេ (ពិនិត្យ VITE_API_URL និងថា Backend កំពុងដំណើរការ)'
          : 'ការចូលគណនីបានបរាជ័យ សូមព្យាយាមម្តងទៀត!')
      console.error('Login error:', err)
      return false
    } finally {
      loading.value = false
    }
  }

  // ២. ចុះឈ្មោះ (Register)
  const register = async (userData) => {
    try {
      loading.value = true
      error.value = null

      if (USE_MOCK) {
        return { message: 'Mock register' }
      }

      const response = await api.post(REGISTER_ENDPOINT, userData)
      if (response.data.token && response.data.user) {
        saveSession(response.data.token, response.data.user)
      }
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'ការចុះឈ្មោះមិនបានសម្រេច!'
      console.error('Register error:', err)
      throw err
    } finally {
      loading.value = false
    }
  }

  // ៣. ចាកចេញ (Logout)
  const logout = async () => {
    token.value = null
    user.value = null
    localStorage.removeItem('token')
    localStorage.removeItem('user')
  }

  // localStorage is shared by all tabs, but each tab has its own store. If another tab signs in/out
  // (e.g. staff in one tab, admin in another), the API calls already use the NEW token, so this tab
  // must follow it or it would show one role while the server sees another.
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== null && e.key !== 'token' && e.key !== 'user') return
      token.value = localStorage.getItem('token') || null
      try {
        user.value = JSON.parse(localStorage.getItem('user') || 'null')
      } catch {
        user.value = null
      }
    })
  }

  return {
    user,
    token,
    loading,
    error,
    isAuthenticated,
    userRole,
    isAdmin,
    isBackOffice,
    login,
    requires2fa,
    completeTwoFactor,
    register,
    logout
  }
})