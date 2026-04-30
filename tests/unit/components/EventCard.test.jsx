// TEST CASE TABLE
// ID      | Description                                    | Input                             | Expected Result                           | Type
// UT-007  | Renders event title                            | mockEvent                         | title text present in document            | Unit
// UT-008  | Renders formatted start_time using date-fns    | start_time local ISO string       | month + year visible in document          | Unit
// UT-009  | Shows green capacity badge when <80% full      | confirmed=10, capacity=50         | badge text '10 / 50 attending', green cls | Unit
// UT-010  | Shows amber capacity badge when >=80% full     | confirmed=45, capacity=50         | badge text '45 / 50 attending', amber cls | Unit
// UT-011  | Shows red Full badge when at capacity          | confirmed=50, capacity=50         | badge text 'Full', red class              | Unit
// UT-012  | Card wraps in link to correct /events/:id URL  | id='evt-1'                        | anchor href="/events/evt-1"               | Unit

import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect } from 'vitest'
import EventCard from '@/components/events/EventCard'

// Local-time ISO string (no Z suffix) so date-fns uses local clock — timezone-safe
const BASE_EVENT = {
  id: 'evt-1',
  title: 'Test Event',
  start_time: '2026-01-15T14:00:00',
  end_time: '2026-01-15T16:00:00',
  location: 'London Bridge',
  capacity: 50,
  status: 'published',
  cover_image_url: null,
  rsvps: [{ count: 10 }],
}

function renderCard(overrides = {}) {
  const event = { ...BASE_EVENT, ...overrides }
  return render(
    <MemoryRouter>
      <EventCard event={event} />
    </MemoryRouter>,
  )
}

describe('EventCard', () => {
  it('UT-007: renders event title', () => {
    renderCard()
    expect(screen.getByText('Test Event')).toBeInTheDocument()
  })

  it('UT-008: renders a formatted start_time containing the month and year', () => {
    renderCard()
    // '2026-01-15T14:00:00' local → '15 Jan 2026, 14:00' — test the stable month+year part
    expect(screen.getByText(/Jan 2026/)).toBeInTheDocument()
  })

  it('UT-009: shows green capacity badge when fewer than 80% of seats are taken', () => {
    renderCard({ rsvps: [{ count: 10 }], capacity: 50 })
    const badge = screen.getByTestId('capacity-badge')
    expect(badge).toHaveTextContent('10 / 50 attending')
    expect(badge.className).toContain('green')
  })

  it('UT-010: shows amber capacity badge when 80% or more seats are taken', () => {
    renderCard({ rsvps: [{ count: 45 }], capacity: 50 })
    const badge = screen.getByTestId('capacity-badge')
    expect(badge).toHaveTextContent('45 / 50 attending')
    expect(badge.className).toContain('amber')
  })

  it('UT-011: shows red Full badge when confirmed count equals capacity', () => {
    renderCard({ rsvps: [{ count: 50 }], capacity: 50 })
    const badge = screen.getByTestId('capacity-badge')
    expect(badge).toHaveTextContent('Full')
    expect(badge.className).toContain('red')
  })

  it('UT-012: card is wrapped in a link pointing to /events/:id', () => {
    renderCard()
    expect(screen.getByTestId('event-card')).toHaveAttribute('href', '/events/evt-1')
  })
})
