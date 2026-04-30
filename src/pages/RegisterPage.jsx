import { Link } from 'react-router-dom'
import RegisterForm from '@/components/auth/RegisterForm'

export default function RegisterPage() {
  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-6">

        {/* Logo */}
        <div className="text-center space-y-1">
          <p className="text-4xl" aria-hidden="true">🎟️</p>
          <h1 className="text-2xl font-bold text-gray-900">EventFlow</h1>
          <p className="text-sm text-gray-500">Create your account</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-6">
          <RegisterForm />
        </div>

        <p className="text-center text-sm text-gray-500">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-800 focus:outline-none focus:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
