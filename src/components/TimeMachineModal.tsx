import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { useQuoteStore } from '../stores'
import type { Quote } from '../types'
import { sessionLabel } from '../data/labels'

interface TimeMachineModalProps {
  quote: Quote
  isOpen: boolean
  onClose: () => void
  returnFocus?: RefObject<HTMLElement | null>
}

const SHEET_QUERY = '(max-width: 639px)'

export function TimeMachineModal({ quote, isOpen, onClose, returnFocus }: TimeMachineModalProps) {
  const { quotes } = useQuoteStore()
  const closeButton = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  const lines = useMemo(
    () => quotes.filter((q) => q.sessionRef === quote.sessionRef),
    [quotes, quote.sessionRef]
  )

  useEffect(() => {
    if (!isOpen) return
    const opener = returnFocus?.current ?? (document.activeElement as HTMLElement | null)
    closeButton.current?.focus()
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key === 'Tab' && panel.current) {
        const items = panel.current.querySelectorAll<HTMLElement>(
          'button, [href], [tabindex]:not([tabindex="-1"])'
        )
        if (items.length === 0) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', handleKey, true)
    return () => {
      window.removeEventListener('keydown', handleKey, true)
      opener?.focus()
    }
  }, [isOpen, onClose, returnFocus])

  const sheet = typeof window !== 'undefined' && window.matchMedia(SHEET_QUERY).matches
  const from = sheet ? { y: '100%' } : { opacity: 0, y: 16 }
  const to = sheet ? { y: 0 } : { opacity: 1, y: 0 }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="backdrop"
            className="tm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            key="panel"
            ref={panel}
            className="tm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tm-title"
            initial={from}
            animate={to}
            exit={from}
            transition={
              sheet ? { type: 'spring', damping: 30, stiffness: 320 } : { duration: 0.15 }
            }
          >
            <div className="tm-header">
              <div className="tm-title">
                <h3 id="tm-title">In context</h3>
                <span className="tm-session-ref">{sessionLabel(quote.sessionRef, quote.date)}</span>
              </div>
              <button ref={closeButton} className="tm-close" onClick={onClose} aria-label="Close">
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="tm-content">
              <ol className="tm-transcript">
                {lines.map((line, i) => (
                  <li
                    key={line.id}
                    className={`transcript-line ${line.id === quote.id ? 'highlighted' : ''}`}
                    aria-current={line.id === quote.id ? 'true' : undefined}
                  >
                    <span className="line-number">{String(i + 1).padStart(3, '0')}</span>
                    <span className="line-speaker">{line.source}</span>
                    <span className="line-content">{line.text}</span>
                  </li>
                ))}
              </ol>
              <p className="tm-note">
                {lines.length === 1
                  ? 'The only line kept from this session.'
                  : `${lines.length} lines kept from this session.`}
              </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
