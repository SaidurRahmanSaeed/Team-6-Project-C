// TEST CASE TABLE
// ID      | Description                                      | Input                                | Expected Result                          | Type
// UT-001  | Renders email input, password input, submit btn  | render()                             | all 3 elements in document              | Unit
// UT-002  | Shows login-error element when Supabase returns an auth error | click submit with no values | login-error div rendered          | Unit
// UT-003  | Calls signInWithPassword with correct args       | type email+password, click submit    | mock called with {email, password}      | Unit
// UT-004  | Displays Supabase error message on failed login  | mock returns { error }               | error text shown in alert               | Unit
// UT-005  | Navigates to /dashboard on successful login      | mock returns success                 | mockNavigate called with '/dashboard'   | Unit
// UT-006  | Submit button is disabled while request pending  | submit then check before resolve     | button.disabled === true                | Unit

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import LoginForm from '@/components/auth/LoginForm'
import { supabase } from '@/lib/supabaseClient'

// hoisted so the factory closure can reference it before module-level const is evaluated
const mockNavigate = vi.hoisted(() => vi.fn())

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, useNavigate: () => mockNavigate }
})

vi.mock('@/lib/supabaseClient', () => ({
  supabase: {
    auth: {
      signInWithPassword: vi.fn(),
    },
  },
}))

function renderLoginForm() {
  return render(
    <MemoryRouter>
      <LoginForm />
    </MemoryRouter>,
  )
}

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('UT-001: renders email input, password input, and submit button', () => {
    renderLoginForm()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
    expect(screen.getByTestId('login-submit')).toBeInTheDocument()
  })

  it('UT-002: shows login-error element when Supabase returns an auth error', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: null,
      error: { message: 'Invalid login credentials' },
    })
    const user = userEvent.setup()
    renderLoginForm()
    await user.click(screen.getByTestId('login-submit'))
    await waitFor(() => {
      expect(screen.getByTestId('login-error')).toBeInTheDocument()
    })
  })

  it('UT-003: calls signInWithPassword with typed email and password', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'u1' } },
      error: null,
    })
    const user = userEvent.setup()
    renderLoginForm()
    await user.type(screen.getByLabelText(/email/i), 'test@example.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByTestId('login-submit'))
    await waitFor(() => {
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      })
    })
  })

  it('UT-004: displays the error message returned by Supabase on failed login', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: null,
      error: { message: 'Invalid login credentials' },
    })
    const user = userEvent.setup()
    renderLoginForm()
    await user.type(screen.getByLabelText(/email/i), 'wrong@example.com')
    await user.type(screen.getByLabelText(/password/i), 'badpass')
    await user.click(screen.getByTestId('login-submit'))
    await waitFor(() => {
      expect(screen.getByTestId('login-error')).toHaveTextContent(
        'Invalid login credentials',
      )
    })
  })

  it('UT-005: navigates to /dashboard after successful login', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'u1' } },
      error: null,
    })
    const user = userEvent.setup()
    renderLoginForm()
    await user.type(screen.getByLabelText(/email/i), 'host@example.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByTestId('login-submit'))
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard')
    })
  })

  it('UT-006: submit button is disabled while the login request is in flight', async () => {
    // never-resolving promise keeps the component in submitting state
    supabase.auth.signInWithPassword.mockImplementation(() => new Promise(() => {}))
    const user = userEvent.setup()
    renderLoginForm()
    await user.type(screen.getByLabelText(/email/i), 'test@example.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByTestId('login-submit'))
    expect(screen.getByTestId('login-submit')).toBeDisabled()
  })
})
