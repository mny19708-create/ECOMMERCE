// src/stores/address.js: the signed-in customer's address book (real API only, no mock data)
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/services/api'
import { toAddress, fromAddress } from '@/services/normalizers'

const message = (err, fallback) => err.response?.data?.message || fallback

export const useAddressStore = defineStore('address', () => {
  const addresses = ref([])
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref(null)

  const defaultAddress = computed(() => addresses.value.find((a) => a.isDefault) || addresses.value[0] || null)

  // Only call this for a signed-in user: a guest would get a 401 and be sent to the login page.
  const fetchAddresses = async () => {
    loading.value = true
    error.value = null
    try {
      const res = await api.get('/addresses')
      const body = res.data?.data ?? res.data
      addresses.value = (Array.isArray(body) ? body : []).map(toAddress)
      loaded.value = true
    } catch (err) {
      addresses.value = []
      error.value = message(err, 'មិនអាចទាញយកអាសយដ្ឋានពី Server បានទេ!')
    } finally {
      loading.value = false
    }
  }

  // The server decides which address is the default, so we reload the list after every change.
  const save = async (request, failText) => {
    loading.value = true
    error.value = null
    try {
      const res = await request()
      await fetchAddresses()
      return toAddress(res.data?.data ?? res.data)
    } catch (err) {
      error.value = message(err, failText)
      loading.value = false
      return null
    }
  }

  const addAddress = (form) => save(() => api.post('/addresses', fromAddress(form)), 'ការបន្ថែមអាសយដ្ឋានបានបរាជ័យ!')
  const updateAddress = (id, form) => save(() => api.put(`/addresses/${id}`, fromAddress(form)), 'ការកែប្រែអាសយដ្ឋានបានបរាជ័យ!')
  const setDefault = (id) => save(() => api.put(`/addresses/${id}`, { is_default: true }), 'មិនអាចកំណត់ជាលំនាំដើមបានទេ!')
  const removeAddress = async (id) => {
    loading.value = true
    error.value = null
    try {
      await api.delete(`/addresses/${id}`)
      await fetchAddresses()
      return true
    } catch (err) {
      error.value = message(err, 'ការលុបអាសយដ្ឋានបានបរាជ័យ!')
      loading.value = false
      return false
    }
  }

  const reset = () => { addresses.value = []; loaded.value = false; error.value = null }

  return { addresses, loading, loaded, error, defaultAddress, fetchAddresses, addAddress, updateAddress, setDefault, removeAddress, reset }
})
