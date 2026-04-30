import { useState, useEffect } from 'react'
import { generateQRCode } from '@/utils/qrCodeGenerator'

export default function QRCodeDisplay({ token }) {
  const [qrDataUrl, setQrDataUrl] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!token) return
    generateQRCode(token)
      .then(setQrDataUrl)
      .catch((err) => setError(err.message))
  }, [token])

  function handleDownload() {
    const a = document.createElement('a')
    a.href = qrDataUrl
    a.download = `checkin-qr-${token}.png`
    a.click()
  }

  if (error) {
    return (
      <p className="text-sm text-red-600" role="alert">
        Failed to generate QR code: {error}
      </p>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {qrDataUrl ? (
        <img
          src={qrDataUrl}
          alt="QR code for event check-in"
          data-testid="qr-code-image"
          className="rounded-lg border border-gray-200 shadow-sm"
          width={256}
          height={256}
        />
      ) : (
        <div
          className="w-64 h-64 rounded-lg bg-gray-100 animate-pulse"
          aria-label="Generating QR code"
        />
      )}

      {qrDataUrl && (
        <button
          type="button"
          onClick={handleDownload}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        >
          Download PNG
        </button>
      )}
    </div>
  )
}
