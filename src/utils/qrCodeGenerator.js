import QRCode from 'qrcode'

const QR_OPTIONS = {
  width: 256,
  margin: 2,
  color: { dark: '#1a1a2e', light: '#ffffff' },
}

export async function generateQRCode(token) {
  if (!token) throw new Error('Token is required to generate a QR code')
  return QRCode.toDataURL(getCheckInURL(token), QR_OPTIONS)
}

export async function generateGuestQR(rsvpId) {
  if (!rsvpId) throw new Error('RSVP ID is required')
  return QRCode.toDataURL(`${import.meta.env.VITE_APP_URL}/verify/${rsvpId}`, QR_OPTIONS)
}

export function getCheckInURL(token) {
  return `${import.meta.env.VITE_APP_URL}/checkin/${token}`
}
