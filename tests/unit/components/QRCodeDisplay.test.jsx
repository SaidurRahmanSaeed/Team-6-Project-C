// TEST CASE TABLE
// ID      | Description                                      | Input                    | Expected Result                                  | Type
// UT-019  | Renders QR code image after mount                | token='abc123'           | img with data-testid="qr-code-image" appears     | Unit
// UT-020  | QR image has descriptive alt text                | token='abc123'           | alt="QR code for event check-in"                 | Unit
// UT-021  | Download button triggers anchor click download   | click Download PNG       | mock anchor .click() called                      | Unit
// UT-022  | generateQRCode is called with the event token    | token='abc123'           | mockGenerateQRCode called with 'abc123'          | Unit

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import QRCodeDisplay from '@/components/qr/QRCodeDisplay'

const mockGenerateQRCode = vi.hoisted(() =>
  vi.fn().mockResolvedValue('data:image/png;base64,mockQRdata'),
)

vi.mock('@/utils/qrCodeGenerator', () => ({
  generateQRCode: mockGenerateQRCode,
  getCheckInURL: (token) => `http://localhost:5173/checkin/${token}`,
}))

const DEFAULT_PROPS = { token: 'abc123', eventTitle: 'Test Event' }

describe('QRCodeDisplay', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // reset the resolved value in case a test overrides it
    mockGenerateQRCode.mockResolvedValue('data:image/png;base64,mockQRdata')
  })

  it('UT-019: renders the QR code image after generateQRCode resolves', async () => {
    render(<QRCodeDisplay {...DEFAULT_PROPS} />)
    await waitFor(() => {
      expect(screen.getByTestId('qr-code-image')).toBeInTheDocument()
    })
  })

  it('UT-020: QR image has correct alt text for screen-reader accessibility', async () => {
    render(<QRCodeDisplay {...DEFAULT_PROPS} />)
    await waitFor(() => {
      expect(
        screen.getByAltText('QR code for event check-in'),
      ).toBeInTheDocument()
    })
  })

  it('UT-021: clicking Download PNG creates and clicks an anchor element', async () => {
    const mockClick = vi.fn()
    const mockAnchor = { href: '', download: '', click: mockClick }
    const originalCreate = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'a') return mockAnchor
      return originalCreate(tag)
    })

    const user = userEvent.setup()
    render(<QRCodeDisplay {...DEFAULT_PROPS} />)
    await waitFor(() => expect(screen.getByTestId('qr-code-image')).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: /download/i }))
    expect(mockClick).toHaveBeenCalledTimes(1)
    expect(mockAnchor.download).toBe(`checkin-qr-${DEFAULT_PROPS.token}.png`)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('UT-022: generateQRCode is called with the token prop', async () => {
    render(<QRCodeDisplay token="abc123" eventTitle="Test Event" />)
    await waitFor(() => {
      expect(mockGenerateQRCode).toHaveBeenCalledWith('abc123')
    })
  })
})
