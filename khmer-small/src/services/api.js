import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  }
})

// Attach Bearer Token dynamically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Expired / revoked token (backend returns 401): clear the session and send the user to sign in.
// Login/register/2FA calls are excluded so their own error messages still show.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status
    const url = String(error.config?.url || '')
    const isAuthCall = /\/(auth\/(login|register|forgot-password|reset-password)|admin\/2fa)/.test(url)
    if (status === 401 && !isAuthCall && localStorage.getItem('token')) {
      const { useAuthStore } = await import('@/stores/auth')
      const auth = useAuthStore()
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      localStorage.removeItem('user_session')
      auth.token = null
      auth.user = null
      const { default: router } = await import('@/router')
      const here = router.currentRoute.value
      const toAdmin = here.path.startsWith('/admin')
      // already on a sign-in page: just stay there (otherwise redirect=...redirect=... piles up)
      const onSignIn = /^\/(admin\/(login|2fa)|auth)(\/|$)/.test(here.path)
      if (!onSignIn) router.push({ name: toAdmin ? 'admin-login' : 'auth', query: { redirect: here.fullPath } })
    }
    return Promise.reject(error)
  }
)

export default api