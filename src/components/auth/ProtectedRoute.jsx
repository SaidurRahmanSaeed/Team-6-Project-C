import { Navigate } from 'react-router-dom'
import useAuthStore from '@/store/authStore'

function Spinner() {
  return (
    <div role="status" aria-label="Loading" className="min-h-screen flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

export default function ProtectedRoute({ children, requiredRole }) {
  const { user, profile, loading } = useAuthStore()

  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace />
  if (requiredRole && profile?.role !== requiredRole) return <Navigate to="/" replace />

  return children
}
