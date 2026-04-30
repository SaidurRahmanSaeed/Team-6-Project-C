import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import Navbar from '@/components/ui/Navbar'
import ProtectedRoute from '@/components/auth/ProtectedRoute'

import LandingPage       from '@/pages/LandingPage'
import LoginPage         from '@/pages/LoginPage'
import RegisterPage      from '@/pages/RegisterPage'
import DashboardPage     from '@/pages/DashboardPage'
import EventDetailPage   from '@/pages/EventDetailPage'
import EventFormPage     from '@/pages/EventFormPage'
import MyRSVPsPage       from '@/pages/MyRSVPsPage'
import GuestCheckInPage  from '@/pages/GuestCheckInPage'
import QRScannerPage     from '@/pages/QRScannerPage'
import VerifyGuestPage   from '@/pages/VerifyGuestPage'


function AppRoutes() {
  // initialise auth on mount — subscribes to session changes globally
  useAuth()

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <Routes>
          {/* Public */}
          <Route path="/"            element={<LandingPage />} />
          <Route path="/login"       element={<LoginPage />} />
          <Route path="/register"    element={<RegisterPage />} />
          <Route path="/events"      element={<LandingPage />} />
          <Route path="/events/:id"  element={<EventDetailPage />} />
          <Route path="/checkin/:token" element={<GuestCheckInPage />} />

          {/* Host scanner + verification */}
          <Route
            path="/scanner"
            element={
              <ProtectedRoute requiredRole="host">
                <QRScannerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/verify/:rsvpId"
            element={
              <ProtectedRoute requiredRole="host">
                <VerifyGuestPage />
              </ProtectedRoute>
            }
          />

          {/* Host only */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute requiredRole="host">
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/events/new"
            element={
              <ProtectedRoute requiredRole="host">
                <EventFormPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/events/:id/edit"
            element={
              <ProtectedRoute requiredRole="host">
                <EventFormPage />
              </ProtectedRoute>
            }
          />

          {/* Guest (any authenticated user) */}
          <Route
            path="/my-rsvps"
            element={
              <ProtectedRoute>
                <MyRSVPsPage />
              </ProtectedRoute>
            }
          />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
