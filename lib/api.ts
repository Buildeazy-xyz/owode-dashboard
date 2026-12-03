/* eslint-disable @typescript-eslint/no-explicit-any */
import axios from 'axios'

// The live dashboard always talks to the live OWODE server.
// NEXT_PUBLIC_API_URL is only read in local development (npm run dev), never in the built site.
const BASE_URL = (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_API_URL) || 'https://api.owodealajo.com/api'

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' }
})

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('owode_admin_token')
    if (token) {
      config.headers = config.headers ?? {}
      ;(config.headers as any).Authorization = `Bearer ${token}`
    }
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response?.status, error.response?.data)
    return Promise.reject(error)
  }
)

export const adminAPI = {
  login: (phone: string, password: string) =>
    api.post('/users/login', { phone, password }),
  verifyOtp: (userId: string, code: string) =>
    api.post('/users/admin/verify-otp', { userId, code }),
  getStats: () => api.get('/admin/stats'),
  getUsers: () => api.get('/admin/users'),
  verifyUser: (userId: string) => api.post(`/kyc/verify/${userId}`),
  rejectKYC: (userId: string, reason: string) => api.post(`/admin/kyc/reject/${userId}`, { reason }),
  lockWallet: (userId: string) => api.post(`/admin/wallet/lock/${userId}`),
  unlockWallet: (userId: string) => api.post(`/admin/wallet/unlock/${userId}`),
  getTransactions: () => api.get('/admin/transactions'),
  getAjoGroups: () => api.get('/admin/ajo-groups'),
  createAjoGroup: (data: { name: string; amount: number; frequency: string; totalMembers: number }) =>
    api.post('/admin/ajo/create', data),
  deleteAjoGroup: (id: string) => api.delete(`/admin/ajo/${id}`),
  getGuaranteedGroups: () => api.get('/guaranteed-ajo/groups'),
  getGuaranteedGroup: (id: string) => api.get(`/guaranteed-ajo/groups/${id}`),
  createGuaranteedGroup: (data: { name: string; amount: number; frequency: string; totalMembers: number }) =>
    api.post('/guaranteed-ajo/create', data),
  deleteGuaranteedGroup: (id: string) => api.delete(`/admin/ajo/${id}`),
  checkDefaults: (groupId: string) => api.post(`/guaranteed-ajo/check-defaults/${groupId}`),
  getGroupRisk: (id: string) => api.get(`/guaranteed-ajo/risk/${id}`),
  getGuaranteePool: () => api.get('/trust/guarantee-pool'),
  getAgents: () => api.get('/admin/agents'),
  getPendingAjo: () => api.get('/user-ajo/admin/pending'),
  approveAjo: (groupId: string) => api.post(`/user-ajo/admin/approve/${groupId}`),
  rejectAjo: (groupId: string, reason: string) => api.post(`/user-ajo/admin/reject/${groupId}`, { reason }),
  getKYCPending: () => api.get('/admin/kyc/pending'),
  getUserTrustScore: (userId: string) => api.get(`/trust/score/${userId}`),
  getDefaults: () => api.get('/recovery/defaults'),
  runRecovery: () => api.post('/recovery/run'),
  writeOffDefault: (id: string) => api.post(`/recovery/write-off/${id}`),
  getSavingsGoals: () => api.get('/admin/savings/goals'),
  getSavingsStats: () => api.get('/admin/savings/stats'),
  sendNotification: (data: { title: string; body: string; type: string }) =>
    api.post('/admin/notifications/send', data),
}

export default api