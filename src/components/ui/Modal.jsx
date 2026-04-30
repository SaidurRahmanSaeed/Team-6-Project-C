import * as Dialog from '@radix-ui/react-dialog'

export default function Modal({ open, onClose, title, children }) {
  return (
    <Dialog.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          data-testid="modal-overlay"
          className="fixed inset-0 bg-black/50 animate-[fadeIn_150ms_ease] z-40"
        />

        <Dialog.Content
          className={[
            'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50',
            'w-full max-w-lg rounded-xl bg-white shadow-xl p-6',
            'focus:outline-none',
            'animate-[slideIn_150ms_ease]',
          ].join(' ')}
          aria-labelledby="modal-title"
          // Escape is handled automatically by Radix Dialog
        >
          <div className="flex items-center justify-between mb-4">
            <Dialog.Title
              id="modal-title"
              className="text-lg font-semibold text-gray-900"
            >
              {title}
            </Dialog.Title>

            <Dialog.Close
              aria-label="Close dialog"
              className="rounded-md p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <svg
                aria-hidden="true"
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </Dialog.Close>
          </div>

          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
