// TEST CASE TABLE
// ID      | Description                                       | Input                                  | Expected Result          | Type
// AX-013  | LoginForm has no axe violations                   | Render <LoginForm />                   | 0 violations             | Accessibility
// AX-014  | EventForm has no axe violations                   | Render <EventForm onSubmit={fn} />     | 0 violations             | Accessibility
// AX-015  | RSVPForm has no axe violations                    | Render <RSVPForm eventId="1" ... />    | 0 violations             | Accessibility
// AX-016  | GuestList has no axe violations (empty state)     | Render <GuestList eventId="1" />       | 0 violations             | Accessibility
// AX-017  | Navbar has no axe violations (logged-out state)   | Render <Navbar />, user=null           | 0 violations             | Accessibility
// AX-018  | Modal has no axe violations when open             | Render <Modal open title="Test" />     | 0 violations             | Accessibility

import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { axe } from '../../helpers/setupTests.js'
import { vi } from 'vitest'

import LoginForm    from '@/components/auth/LoginForm'
import EventForm    from '@/components/events/EventForm'
import RSVPForm     from '@/components/guests/RSVPForm'
import GuestList    from '@/components/guests/GuestList'
import Navbar       from '@/components/ui/Navbar'
import Modal        from '@/components/ui/Modal'

// mock supabase so LoginForm / RegisterForm don't try to reach the network
vi.mock('@/lib/supabaseClient', () => ({
  supabase: {
    auth: {
      signInWithPassword: vi.fn().mockResolvedValue({ data: {}, error: null }),
      signUp:             vi.fn().mockResolvedValue({ data: {}, error: null }),
    },
  },
}))

vi.mock('@/hooks/useRSVP', () => ({
  useRSVP: () => ({ submitRSVP: vi.fn().mockResolvedValue({ error: null }) }),
}))

vi.mock('@/hooks/useGuests', () => ({
  useGuests: () => ({
    fetchGuestsByEvent: vi.fn().mockResolvedValue({ data: [], error: null }),
    checkInGuest:       vi.fn().mockResolvedValue({ data: null, error: null }),
  }),
}))

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user:    null,
    profile: null,
    loading: false,
    error:   null,
    logout:  vi.fn(),
  }),
}))

// ============================================================
// Helpers
// ============================================================

function withRouter(ui) {
  return render(<MemoryRouter>{ui}</MemoryRouter>)
}

// ============================================================
// Tests
// ============================================================

describe('Component accessibility (jest-axe)', () => {
  test('AX-013: LoginForm has no axe violations', async () => {
    const { container } = withRouter(<LoginForm />)
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  test('AX-014: EventForm has no axe violations', async () => {
    const now = new Date()
    const later = new Date(now.getTime() + 3600_000)
    const { container } = render(
      <EventForm
        onSubmit={vi.fn()}
        initialData={{
          title:      '',
          location:   '',
          start_time: now.toISOString().slice(0, 16),
          end_time:   later.toISOString().slice(0, 16),
          capacity:   50,
        }}
      />
    )
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  test('AX-015: RSVPForm has no axe violations', async () => {
    const { container } = render(
      <RSVPForm
        eventId="test-event-id"
        currentRSVP={null}
        capacity={50}
        confirmedCount={0}
      />
    )
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  test('AX-016: GuestList has no axe violations (empty state)', async () => {
    const { container } = render(<GuestList eventId="test-event-id" />)
    // let the useEffect resolve
    await new Promise((r) => setTimeout(r, 0))
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  test('AX-017: Navbar has no axe violations (logged-out state)', async () => {
    const { container } = withRouter(<Navbar />)
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  test('AX-018: Modal has no axe violations when open', async () => {
    const { container } = render(
      <Modal open onClose={vi.fn()} title="Accessibility Test Modal">
        <p>Modal content</p>
      </Modal>
    )
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })
})
