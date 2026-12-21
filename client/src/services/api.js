import axios from 'axios'

const api = axios.create({
  // Automatically use the configured live API URL or local backend.
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
})

// Attach the current JWT to API requests.
api.interceptors.request.use(config => {
  const token = localStorage.getItem('staynest-token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

const publicAuthRoutes = [
  '/auth/login',
  '/auth/register',
  '/auth/verify-email',
  '/auth/resend-verification',
]

function isPublicAuthRequest(url = '') {
  return publicAuthRoutes.some(route => url.includes(route))
}

api.interceptors.response.use(
  response => response,
  error => {
    const url = error.config?.url || ''
    const isSessionCheck = url.includes('/auth/me')

    if (error.response?.status === 401 && !isPublicAuthRequest(url)) {
      localStorage.removeItem('staynest-token')
      localStorage.removeItem('staynest-user')

      // AuthContext handles /auth/me rejection and updates React state itself.
      if (!isSessionCheck && window.location.pathname !== '/login') {
        window.location.replace('/login')
      }
    }

    return Promise.reject(error)
  }
)

export default api
