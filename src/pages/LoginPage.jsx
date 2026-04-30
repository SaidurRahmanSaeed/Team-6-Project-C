import { useLocation, Link } from 'react-router-dom'
import LoginForm from '@/components/auth/LoginForm'

export default function LoginPage() {
  const { state } = useLocation()

  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-6">

        {/* Logo */}
        <div className="text-center space-y-1">
          <p className="text-4xl" aria-hidden="true">🎟️</p>
          <h1 className="text-2xl font-bold text-gray-900">EventFlow</h1>
          <p className="text-sm text-gray-500">Sign in to your account</p>
        </div>

        {/* Success message from RegisterPage redirect */}
        {state?.message && (
          <div
            role="status"
            className="rounded-md bg-green-50 border border-green-300 p-3 text-sm text-green-700 text-center"
          >
            {state.message}
          </div>
        )}

        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-6">
          <LoginForm />
        </div>

        <p className="text-center text-sm text-gray-500">
          Don't have an account?{' '}
          <Link to="/register" className="font-medium text-indigo-600 hover:text-indigo-800 focus:outline-none focus:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  )
}
