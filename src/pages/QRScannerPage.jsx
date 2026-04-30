import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import jsQR from 'jsqr'

export default function QRScannerPage() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const animFrameRef = useRef(null)
  const streamRef = useRef(null)
  const navigate = useNavigate()

  const [cameraError, setCameraError] = useState(null)
  const [scanning, setScanning] = useState(true)
  const [detected, setDetected] = useState(null)

  useEffect(() => {
    startCamera()
    return stopCamera
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
        animFrameRef.current = requestAnimationFrame(scanFrame)
      }
    } catch {
      setCameraError('Camera access was denied. Please allow camera permissions and reload.')
    }
  }

  function stopCamera() {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
  }

  function scanFrame() {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    if (video.readyState !== video.HAVE_ENOUGH_DATA) {
      animFrameRef.current = requestAnimationFrame(scanFrame)
      return
    }

    canvas.width  = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert',
    })

    if (code?.data) {
      stopCamera()
      setScanning(false)
      setDetected(code.data)

      // extract the rsvpId from the verify URL
      const match = code.data.match(/\/verify\/([0-9a-f-]{36})/i)
      if (match) {
        setTimeout(() => navigate(`/verify/${match[1]}`), 600)
      } else {
        setCameraError(`Unrecognised QR code: ${code.data}`)
      }
      return
    }

    animFrameRef.current = requestAnimationFrame(scanFrame)
  }

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">QR Scanner</h1>
        <p className="text-sm text-gray-500 mt-1">
          Point the camera at a guest's QR ticket to verify their entry.
        </p>
      </div>

      {cameraError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 space-y-3">
          <p className="text-sm font-medium text-red-700">{cameraError}</p>
          <button
            type="button"
            onClick={() => { setCameraError(null); setScanning(true); startCamera() }}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="relative rounded-2xl overflow-hidden border border-gray-200 shadow-md bg-black aspect-square">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            playsInline
            muted
            aria-label="Camera feed for QR scanning"
          />
          <canvas ref={canvasRef} className="hidden" />

          {scanning && (
            <>
              {/* corner brackets overlay */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative w-56 h-56">
                  <span className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-white rounded-tl-lg" />
                  <span className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-white rounded-tr-lg" />
                  <span className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-white rounded-bl-lg" />
                  <span className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-white rounded-br-lg" />
                  {/* scanning line animation */}
                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-indigo-400 animate-[scan_2s_linear_infinite]" />
                </div>
              </div>
              <p className="absolute bottom-4 left-0 right-0 text-center text-xs text-white/70">
                Scanning…
              </p>
            </>
          )}

          {detected && !cameraError && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
              <div className="text-center space-y-2">
                <p className="text-4xl">✅</p>
                <p className="text-white font-semibold text-sm">QR detected — loading…</p>
              </div>
            </div>
          )}
        </div>
      )}

      <p className="text-xs text-gray-400 text-center">
        Only valid EventFlow guest QR tickets will be recognised.
      </p>
    </div>
  )
}
