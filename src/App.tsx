import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react'
import type { CSSProperties } from 'react'
import { motion } from 'framer-motion'
import {
  RefreshCw,
  Quote,
  Cpu,
  Copy,
  Check,
  ExternalLink,
  Radio,
  Activity,
  MessageCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useQuoteStore, useViewStore, useTokenStore } from './stores'
import { formatTokens, tokenStats } from './data/quotes'
import { sourceColors, colorFor } from './data/colors'
import { sessionLabel, toolLabel } from './data/labels'
import { LiveCaptureSidebar } from './components/LiveCaptureSidebar'
import { TokenFlowCanvas } from './components/TokenFlowCanvas'
import { ConversationThread } from './components/ConversationThread'
import { TimeMachineModal } from './components/TimeMachineModal'
import type { Quote as QuoteType } from './types'
import './App.css'

const ROOM_LABELS: Record<string, { name: string; text: string }> = {
  User: {
    name: "The Visitors' Book",
    text: 'What the human typed at two in the morning. Short, imperative, rarely punctuated, always obeyed.',
  },
  Claude: {
    name: 'Room of Careful Hands',
    text: 'Measured, thorough, and quick to admit it should have checked first.',
  },
  Gemini: {
    name: 'Hall of Enthusiasm',
    text: 'Greets every task like an opening night. The exclamation marks are load-bearing.',
  },
  Codex: {
    name: 'The Quiet Annex',
    text: 'Few words, mostly diffs. Hung sparingly, because it said so little.',
  },
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

function estimateTokens(q: QuoteType): number {
  return Math.ceil((q.text.length + q.context.length) / 4)
}

function sizeClass(text: string): string {
  if (text.length <= 48) return 'size-xl'
  if (text.length <= 130) return 'size-l'
  if (text.length <= 260) return 'size-m'
  return 'size-s'
}

const NBSP = '\u00a0'

function glueTokens(text: string): string[] {
  const words = text.split(/[ \t\n]+/).filter(Boolean)
  const out: string[] = []
  let joinNext = false
  for (const w of words) {
    const attachBack = out.length > 0 && (joinNext || w.startsWith('/') || /^~?\$\d/.test(w))
    if (attachBack) out[out.length - 1] += NBSP + w
    else out.push(w)
    joinNext = w === '+' || w === '='
  }
  return out
}

// Witty comparisons
const wittyComparisons = tokenStats.wittyComparisons

// Pure, stable pick so the comparison can be derived during render.
function pickComparison(quote: QuoteType): (typeof wittyComparisons)[number] {
  let hash = 0
  for (let i = 0; i < quote.text.length; i++) {
    hash = (hash * 31 + quote.text.charCodeAt(i)) | 0
  }
  return wittyComparisons[Math.abs(hash) % wittyComparisons.length]
}

function App() {
  const { quotes } = useQuoteStore()
  const { view, navigateTo } = useViewStore()
  const { simulateFlow } = useTokenStore()

  const [room, setRoom] = useState<string>('all')
  const [currentQuote, setCurrentQuote] = useState<QuoteType>(
    () => quotes[Math.floor(Math.random() * quotes.length)]
  )
  const comparison = pickComparison(currentQuote)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [copied, setCopied] = useState(false)
  const [statsVisible, setStatsVisible] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const ledgerRows = useMemo(
    () => Object.entries(tokenStats.byTool).sort((a, b) => b[1] - a[1]),
    []
  )
  const ledgerMax = ledgerRows[0]?.[1] ?? 1
  const ledgerTotal = useMemo(
    () => ledgerRows.reduce((sum, [, tokens]) => sum + tokens, 0),
    [ledgerRows]
  )
  const statsPanel = useRef<HTMLElement>(null)
  const toolbarRef = useRef<HTMLElement>(null)
  const [toolbarMore, setToolbarMore] = useState(false)

  useEffect(() => {
    const nav = toolbarRef.current
    if (!nav) return
    const check = () => setToolbarMore(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1)
    check()
    nav.addEventListener('scroll', check, { passive: true })
    const observer = new ResizeObserver(check)
    observer.observe(nav)
    return () => {
      nav.removeEventListener('scroll', check)
      observer.disconnect()
    }
  }, [])
  const [timeMachineOpen, setTimeMachineOpen] = useState(false)
  const contextButton = useRef<HTMLButtonElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)
  const quoteRef = useRef<HTMLQuoteElement>(null)

  const rooms = useMemo(() => {
    const map = new Map<string, QuoteType[]>()
    quotes.forEach((q) => map.set(q.source, [...(map.get(q.source) ?? []), q]))
    return Array.from(map.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .map(([source, list], i) => ({ source, list, numeral: ROMAN[i] ?? String(i + 1) }))
  }, [quotes])

  const activeRoom = rooms.find((r) => r.source === room)
  const walk = useMemo(() => (activeRoom ? activeRoom.list : quotes), [activeRoom, quotes])
  const position = Math.max(
    0,
    walk.findIndex((q) => q.id === currentQuote.id)
  )

  const hang = useCallback((q: QuoteType) => {
    setCurrentQuote(q)
    setCopied(false)
  }, [])

  const refreshQuote = useCallback(() => {
    if (walk.length === 0) return
    setIsRefreshing(true)
    setTimeout(() => {
      hang(walk[Math.floor(Math.random() * walk.length)])
      setIsRefreshing(false)
    }, 300)
  }, [walk, hang])

  const step = useCallback(
    (dir: 1 | -1) => {
      if (walk.length === 0) return
      hang(walk[(position + dir + walk.length) % walk.length])
    },
    [walk, position, hang]
  )

  const enterRoom = (source: string) => {
    setRoom(source)
    const list = source === 'all' ? quotes : (rooms.find((r) => r.source === source)?.list ?? [])
    if (list.length > 0) hang(list[0])
  }

  const copyQuote = useCallback(() => {
    navigator.clipboard.writeText(`"${currentQuote.text}" — ${currentQuote.source}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }, [currentQuote])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const typing = ['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)
      if (e.code === 'Space' && !e.repeat && !typing) {
        e.preventDefault()
        refreshQuote()
      }
      if (!typing && view.current === 'museum' && !timeMachineOpen) {
        if (e.key === 'ArrowRight') step(1)
        if (e.key === 'ArrowLeft') step(-1)
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setSidebarOpen((prev) => !prev)
      }
      if (e.key === 'Escape' && sidebarOpen) {
        setSidebarOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [refreshQuote, step, sidebarOpen, view, timeMachineOpen])

  useEffect(() => {
    simulateFlow()
  }, [simulateFlow])

  const tallestRef = useRef<{ key: string; height: number }>({ key: '', height: 0 })

  const measureTallest = useCallback(
    (screen: HTMLDivElement) => {
      const key = `${screen.clientWidth}|${walk.length}|${walk[0]?.id ?? ''}`
      if (tallestRef.current.key === key) return tallestRef.current.height
      const probe = screen.cloneNode(true) as HTMLDivElement
      probe.setAttribute('aria-hidden', 'true')
      probe.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;width:${screen.clientWidth}px;min-height:0;height:auto`
      screen.parentElement?.appendChild(probe)
      const block = probe.querySelector('blockquote') as HTMLElement | null
      let tallest = 0
      if (block) {
        block.style.setProperty('--shrink', '1')
        for (const q of walk) {
          const parts = glueTokens(q.text)
          block.className = `quote-text ${sizeClass(q.text)}`
          block.style.setProperty(
            '--longest',
            String(Math.max(1, ...parts.map((w) => Array.from(w).length)))
          )
          const body = document.createElement('span')
          body.className = 'quote-body'
          parts.forEach((part, i) => {
            if (i > 0) body.append(' ')
            const span = document.createElement('span')
            span.className = 'nobreak'
            span.textContent = part
            body.append(span)
          })
          block.replaceChildren(body)
          tallest = Math.max(tallest, probe.getBoundingClientRect().height)
        }
      }
      probe.remove()
      tallestRef.current = { key, height: tallest }
      return tallest
    },
    [walk]
  )

  const fitQuote = useCallback(() => {
    const screen = screenRef.current
    const quote = quoteRef.current
    if (!screen || !quote) return
    quote.style.setProperty('--shrink', '1')
    screen.style.minHeight = ''
    const mat = screen.parentElement
    const frame = mat?.parentElement
    const below =
      (mat ? parseFloat(getComputedStyle(mat).paddingBottom) : 0) +
      (frame ? parseFloat(getComputedStyle(frame).paddingBottom) : 0) +
      16
    const top = screen.getBoundingClientRect().top + window.scrollY
    const minHeight = parseFloat(getComputedStyle(screen).minHeight) || 0
    const available = window.innerHeight - top - below
    let room = Math.max(minHeight, available)
    if (window.matchMedia('(min-width: 761px)').matches) {
      room = Math.max(260, Math.min(available, Math.max(minHeight, measureTallest(screen))))
      screen.style.minHeight = `${room}px`
    }
    const fits = () => screen.getBoundingClientRect().height <= room + 0.5
    if (fits()) return
    let lo = 0.35
    let hi = 1
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2
      quote.style.setProperty('--shrink', String(mid))
      if (fits()) lo = mid
      else hi = mid
    }
    quote.style.setProperty('--shrink', String(lo))
  }, [measureTallest])

  useLayoutEffect(() => {
    if (view.current !== 'museum') return
    fitQuote()
    let cancelled = false
    document.fonts?.ready.then(() => {
      if (!cancelled) fitQuote()
    })
    window.addEventListener('resize', fitQuote)
    return () => {
      cancelled = true
      window.removeEventListener('resize', fitQuote)
    }
  }, [fitQuote, currentQuote, view, room])

  useEffect(() => {
    if (!statsVisible) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    statsPanel.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }, [statsVisible])

  const globalIndex = Math.max(
    0,
    quotes.findIndex((q) => q.id === currentQuote.id)
  )
  const year = currentQuote.date.slice(0, 4)
  const accession = `CLI-${year}-${String(globalIndex + 1).padStart(4, '0')}`
  const swatch = sourceColors[currentQuote.source] || '#6b675c'
  const roomInfo = activeRoom
    ? (ROOM_LABELS[activeRoom.source] ?? { name: `${activeRoom.source} Room`, text: '' })
    : null
  const dates = walk.map((q) => q.date).sort()
  const quoteTokens = glueTokens(currentQuote.text)
  const longestToken = Math.max(1, ...quoteTokens.map((w) => Array.from(w).length))

  return (
    <div className={`museum ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="masthead">
        <div className="lockup">
          <h1 className="wordmark">CLI Museum</h1>
          <p className="exhibition">Permanent Collection, 2026</p>
        </div>

        <div className="toolbar-wrap" data-more={toolbarMore ? 'true' : undefined}>
          <nav className="feature-toolbar" aria-label="Galleries" ref={toolbarRef}>
            <button
              className={view.current === 'museum' && !sidebarOpen && !statsVisible ? 'active' : ''}
              onClick={() => navigateTo('museum')}
              title="Museum View"
            >
              <Quote size={14} aria-hidden="true" />
              <span>MUSEUM</span>
            </button>
            <button
              className={sidebarOpen ? 'active' : ''}
              onClick={() => setSidebarOpen(true)}
              aria-pressed={sidebarOpen}
              title="Live Capture (⌘K)"
            >
              <Radio size={14} aria-hidden="true" />
              <span>LIVE</span>
            </button>
            <button
              className={view.current === 'tokens' && !sidebarOpen ? 'active' : ''}
              onClick={() => navigateTo('tokens')}
              title="Token Flow"
            >
              <Activity size={14} aria-hidden="true" />
              <span>FLOW</span>
            </button>
            <button
              className={view.current === 'conversations' && !sidebarOpen ? 'active' : ''}
              onClick={() => navigateTo('conversations')}
              title="Conversations"
            >
              <MessageCircle size={14} aria-hidden="true" />
              <span>THREADS</span>
            </button>
            <button
              className={`stats-btn ${statsVisible && !sidebarOpen ? 'active' : ''}`}
              onClick={() => setStatsVisible(!statsVisible)}
              title="Collection ledger"
              aria-expanded={statsVisible}
              aria-controls="stats-panel"
            >
              <Cpu size={14} aria-hidden="true" />
              <span>STATS</span>
            </button>
          </nav>
          <span className="toolbar-more" aria-hidden="true">
            <ChevronRight size={14} />
          </span>
        </div>
      </header>

      <LiveCaptureSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main id="main-content" className="main" role="main" aria-live="polite" aria-atomic="true">
        {view.current === 'museum' && (
          <div className="rooms" role="group" aria-label="Rooms">
            <button
              className={`room-tab ${room === 'all' ? 'active' : ''}`}
              onClick={() => enterRoom('all')}
              aria-pressed={room === 'all'}
            >
              <span className="room-numeral">Atrium</span>
              <span className="room-count">{quotes.length}</span>
            </button>
            {rooms.map((r) => (
              <button
                key={r.source}
                className={`room-tab ${room === r.source ? 'active' : ''}`}
                onClick={() => enterRoom(r.source)}
                aria-pressed={room === r.source}
              >
                <span
                  className="room-swatch"
                  style={{ background: sourceColors[r.source] || '#6b675c' }}
                />
                <span className="room-numeral">
                  {r.numeral}. {r.source}
                </span>
                <span className="room-count">{r.list.length}</span>
              </button>
            ))}
          </div>
        )}

        <>
          {view.current === 'tokens' ? (
            <motion.div
              key="tokens"
              className="view-panel"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              <div className="view-head">
                <h2>Token Burn</h2>
                <p>{formatTokens(ledgerTotal)} tokens consumed across all CLI tools</p>
              </div>
              <TokenFlowCanvas />
            </motion.div>
          ) : view.current === 'conversations' ? (
            <motion.div
              key="conversations"
              className="view-panel"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              <div className="view-head">
                <h2>Quote Conversations</h2>
                <p>What would other AI assistants say?</p>
              </div>
              <ConversationThread quote={currentQuote} />
            </motion.div>
          ) : (
            <motion.div
              key="museum"
              className="gallery"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              {roomInfo && (
                <aside className="wall-label">
                  <h2 className="wall-label-title">
                    Room {activeRoom?.numeral}. {roomInfo.name}
                  </h2>
                  <p className="wall-label-text">{roomInfo.text}</p>
                  <p className="wall-label-meta">
                    {walk.length} works · {dates[0]} to {dates[dates.length - 1]}
                  </p>
                </aside>
              )}

              {walk.length === 0 ? (
                <div className="empty-room">
                  <h2>This room is empty.</h2>
                  <p>
                    Nothing has been hung here yet. Switch on Live capture to start a collection.
                  </p>
                </div>
              ) : (
                <div className="quote-container hang">
                  <div className={`frame-wrap ${isRefreshing ? 'is-changing' : ''}`}>
                    <div className="frame">
                      <div className="mat">
                        <div className="screen" ref={screenRef}>
                          <div className="screen-bar">
                            <span>{sessionLabel(currentQuote.sessionRef, currentQuote.date)}</span>
                            <span>
                              {position + 1} / {walk.length}
                            </span>
                          </div>
                          <blockquote
                            ref={quoteRef}
                            className={`quote-text ${sizeClass(currentQuote.text)}`}
                            style={{ '--longest': longestToken } as CSSProperties}
                          >
                            <span className="quote-body">
                              {quoteTokens.map((part, i) => (
                                <span key={i}>
                                  {i > 0 && ' '}
                                  <span className="nobreak">{part}</span>
                                </span>
                              ))}
                            </span>
                          </blockquote>
                        </div>
                      </div>
                    </div>

                    <div className="label-col">
                      <section className="plaque" aria-label="Label">
                        <p className="accession">{accession}</p>
                        <div className="source-badge">
                          <span className="source-swatch" style={{ background: swatch }} />
                          <span>{currentQuote.source}</span>
                        </div>
                        <dl className="plaque-data">
                          <div>
                            <dt>Date</dt>
                            <dd className="date-badge">{currentQuote.date}</dd>
                          </div>
                          <div>
                            <dt>Tokens in this quote</dt>
                            <dd>{estimateTokens(currentQuote)}</dd>
                          </div>
                        </dl>
                        <p className="curator">{currentQuote.context}</p>
                        <p className="tags">
                          {currentQuote.tags.slice(0, 3).map((tag) => (
                            <span key={tag} className="tag">
                              {tag}
                            </span>
                          ))}
                        </p>
                      </section>

                      <div className="actions">
                        <button
                          className="btn btn-primary"
                          onClick={refreshQuote}
                          disabled={isRefreshing || walk.length === 0}
                          aria-label="Random quote — press Space"
                        >
                          <RefreshCw
                            size={18}
                            className={isRefreshing ? 'spinning' : ''}
                            aria-hidden="true"
                          />
                          <span>RANDOM</span>
                          <kbd className="kbd" aria-hidden="true">
                            SPACE
                          </kbd>
                        </button>
                        <button
                          className="btn btn-icon"
                          onClick={() => step(-1)}
                          aria-label="Previous work"
                          disabled={walk.length < 2}
                        >
                          <ChevronLeft size={18} aria-hidden="true" />
                        </button>
                        <button
                          className="btn btn-icon"
                          onClick={() => step(1)}
                          aria-label="Next work"
                          disabled={walk.length < 2}
                        >
                          <ChevronRight size={18} aria-hidden="true" />
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={copyQuote}
                          aria-label={
                            copied ? 'Quote copied to clipboard' : 'Copy quote to clipboard'
                          }
                          aria-live="polite"
                        >
                          {copied ? (
                            <Check size={18} aria-hidden="true" />
                          ) : (
                            <Copy size={18} aria-hidden="true" />
                          )}
                          <span>{copied ? 'COPIED' : 'COPY'}</span>
                        </button>
                        <button
                          ref={contextButton}
                          className="btn btn-secondary btn-context"
                          onClick={() => setTimeMachineOpen(true)}
                          aria-label="Show the session this quote came from"
                        >
                          <Clock size={18} aria-hidden="true" />
                          <span>CONTEXT</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </>

        {statsVisible && (
          <motion.section
            id="stats-panel"
            ref={statsPanel}
            className="stats-panel"
            aria-label="Collection ledger"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
          >
            <h2 className="ledger-title">Collection ledger</h2>
            <div className="stats-grid">
              <div className="stat-card total">
                <div className="stat-label">TOTAL TOKENS</div>
                <div className="stat-value">{formatTokens(ledgerTotal)}</div>
              </div>
              <div className="stat-card sessions">
                <div className="stat-label">SESSIONS LOGGED</div>
                <div className="stat-value">428</div>
              </div>
              <div className="stat-card quotes">
                <div className="stat-label">CURATED QUOTES</div>
                <div className="stat-value">{quotes.length}</div>
              </div>

              <div className="stat-card comparison">
                <span className="comparison-value">
                  {comparison.value >= 1 ? comparison.value.toLocaleString() : comparison.value}
                  <span className="comparison-unit"> {comparison.unit}</span>
                </span>
                <span className="comparison-metric">{comparison.metric}</span>
                {comparison.description && (
                  <p className="comparison-desc">{comparison.description}</p>
                )}
              </div>

              <ul className="ledger">
                {ledgerRows.map(([tool, tokens]) => (
                  <li key={tool} className="stat-card tool">
                    <span className="tool-name">{toolLabel(tool)}</span>
                    <span className="stat-bar-track">
                      <span
                        className="stat-bar"
                        style={{
                          width: `${(tokens / ledgerMax) * 100}%`,
                          background: colorFor(tool),
                        }}
                      />
                    </span>
                    <span className="tool-value">{formatTokens(tokens)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </motion.section>
        )}
      </main>

      <footer className="footer">
        <span className="footer-text">Built with caffeine and hallucinations</span>
        <a
          href="https://nhadesign.xyz"
          target="_blank"
          rel="noopener noreferrer"
          className="footer-link"
        >
          NHADesign <ExternalLink size={12} aria-hidden="true" />
        </a>
      </footer>

      <TimeMachineModal
        quote={currentQuote}
        isOpen={timeMachineOpen}
        onClose={() => setTimeMachineOpen(false)}
        returnFocus={contextButton}
      />
    </div>
  )
}

export default App
