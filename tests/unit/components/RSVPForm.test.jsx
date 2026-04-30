// TEST CASE TABLE
// ID      | Description                                              | Input                              | Expected Result                                        | Type
// UT-013  | Shows Request and Decline buttons when no RSVP exists    | currentRSVP=null                   | rsvp-request and rsvp-decline in document             | Unit
// UT-014  | Request button shows Join Waitlist text when event full  | capacity=50, confirmedCount=50     | rsvp-request has text 'Join Waitlist'                 | Unit
// UT-015  | Calls submitRSVP with 'join' intent on Request click     | click rsvp-request                 | mock called with (eventId, 'join')                    | Unit
// UT-016  | Calls submitRSVP with 'declined' on Decline click        | click rsvp-decline                 | mock called with (eventId, 'declined')                | Unit
// UT-017  | Shows Sending… on request button while request in flight | click rsvp-request with slow mock  | button text changes to 'Sending…'                     | Unit
// UT-018  | Shows toast after request submitted without error        | mock resolves with requested data  | role=status element with 'Request sent' text          | Unit

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import RSVPForm from '@/components/guests/RSVPForm'

const mockSubmitRSVP  = vi.hoisted(() => vi.fn())
const mockCancelRSVP  = vi.hoisted(() => vi.fn())
const mockPromoteWait = vi.hoisted(() => vi.fn())

vi.mock('@/hooks/useRSVP', () => ({
  useRSVP: () => ({ submitRSVP: mockSubmitRSVP, cancelMyRSVP: mockCancelRSVP }),
}))

vi.mock('@/hooks/useGuests', () => ({
  useGuests: () => ({ promoteFromWaitlist: mockPromoteWait }),
}))

const DEFAULT_PROPS = {
  eventId: 'evt-1',
  currentRSVP: null,
  capacity: 50,
  confirmedCount: 10,
  onRSVPChange: vi.fn(),
}

function renderForm(props = {}) {
  return render(<RSVPForm {...DEFAULT_PROPS} {...props} />)
}

describe('RSVPForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('UT-013: renders Request to Join and Decline buttons when no RSVP exists', () => {
    renderForm()
    expect(screen.getByTestId('rsvp-request')).toBeInTheDocument()
    expect(screen.getByTestId('rsvp-decline')).toBeInTheDocument()
  })

  it('UT-014: Request button shows Join Waitlist text when the event is full', () => {
    renderForm({ confirmedCount: 50, capacity: 50, currentRSVP: null })
    expect(screen.getByTestId('rsvp-request')).toHaveTextContent('Join Waitlist')
  })

  it('UT-015: calls submitRSVP with join intent on Request click', async () => {
    mockSubmitRSVP.mockResolvedValue({ data: { status: 'requested' }, error: null })
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByTestId('rsvp-request'))
    await waitFor(() => {
      expect(mockSubmitRSVP).toHaveBeenCalledWith('evt-1', 'join')
    })
  })

  it('UT-016: calls submitRSVP with declined on Decline click', async () => {
    mockSubmitRSVP.mockResolvedValue({ data: { status: 'declined' }, error: null })
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByTestId('rsvp-decline'))
    await waitFor(() => {
      expect(mockSubmitRSVP).toHaveBeenCalledWith('evt-1', 'declined')
    })
  })

  it('UT-017: shows Sending… on the request button while the request is in flight', async () => {
    mockSubmitRSVP.mockImplementation(() => new Promise(() => {}))
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByTestId('rsvp-request'))
    await waitFor(() => {
      expect(screen.getByTestId('rsvp-request')).toHaveTextContent('Sending…')
    })
  })

  it('UT-018: shows a success toast after a join request is submitted without error', async () => {
    mockSubmitRSVP.mockResolvedValue({ data: { status: 'requested' }, error: null })
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByTestId('rsvp-request'))
    await waitFor(() => {
      const toast = screen.getByRole('status')
      expect(toast).toBeInTheDocument()
      expect(toast).toHaveTextContent(/Request sent/i)
    })
  })
})
