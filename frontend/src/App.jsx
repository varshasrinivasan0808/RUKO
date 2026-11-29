import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowUpRight, Check, ChevronRight, CircleHelp, Headphones, LoaderCircle, LockKeyhole, Mic, MicOff, Shield, ShieldAlert, Volume2, Wifi, WifiOff } from 'lucide-react'
import { canUseSpeechSynthesis, getRecognitionConstructor, getSpeechRecognitionError, VOICE_LANGUAGES } from './voice.js'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')

async function request(path, options = {}) {
  const response = await fetch(path, options)
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body.detail || 'Something went wrong. Please try again.')
  return body
}

const levelText = { high: 'High risk', medium: 'Be cautious', low: 'Looks safer' }
const quickExamples = [
  'Your bank KYC will expire today. Share your OTP to avoid account freeze.',
  'You have won a prize. Pay a small processing fee to claim it now.',
  'Hi, I sent you money by mistake. Please approve this UPI collect request.',
]

export default function App() {
  const [message, setMessage] = useState('')
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [apiOnline, setApiOnline] = useState(false)
  const [listening, setListening] = useState(false)
  const [copied, setCopied] = useState(false)
  const [selectedLanguage, setSelectedLanguage] = useState('en-IN')
  const [voiceMessage, setVoiceMessage] = useState('')
  const [speaking, setSpeaking] = useState(false)
  const recognition = useRef(null)

  async function loadHistory() {
    try {
      const [health, checks] = await Promise.all([request('/api/health'), request(`${API_BASE}/checks?limit=5`)])
      setApiOnline(health.status === 'ok')
      setHistory(checks.items)
    } catch { setApiOnline(false) }
  }

  useEffect(() => {
    loadHistory()
    return () => {
      recognition.current?.abort?.()
      if (canUseSpeechSynthesis(window)) window.speechSynthesis.cancel()
    }
  }, [])

  async function analyze(event) {
    event?.preventDefault()
    if (!message.trim() || loading) return
    setLoading(true)
    setError('')
    try {
      const data = await request(`${API_BASE}/checks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: message.trim() }),
      })
      setResult(data)
      await loadHistory()
    } catch (err) {
      setError(err.message || 'Could not reach RUKO. Check that the backend is running.')
    } finally { setLoading(false) }
  }

  function toggleVoice() {
    if (listening) {
      recognition.current?.stop()
      setListening(false)
      return
    }

    const SpeechRecognition = getRecognitionConstructor(window)
    if (!SpeechRecognition) {
      setVoiceMessage('Speech recognition is not available in this browser. You can type or paste the message below; analysis works normally.')
      return
    }

    try {
      const instance = new SpeechRecognition()
      const existingText = message.trim()
      instance.lang = selectedLanguage
      instance.interimResults = true
      instance.continuous = false
      instance.onresult = (event) => {
        const transcript = Array.from(event.results).map((part) => part[0].transcript).join(' ').trim()
        const combined = [existingText, transcript].filter(Boolean).join(' ').slice(0, 5000)
        setMessage(combined)
      }
      instance.onerror = (event) => {
        setListening(false)
        setVoiceMessage(getSpeechRecognitionError(event.error))
      }
      instance.onend = () => setListening(false)
      recognition.current = instance
      setError('')
      setVoiceMessage('Your microphone is active only for this spoken input. RUKO does not record or save audio; edit the transcript before checking it.')
      setListening(true)
      // The browser permission prompt and microphone activation happen only
      // after this explicit click. Recognition is one-shot, never background.
      instance.start()
    } catch (err) {
      setListening(false)
      setVoiceMessage(err?.name === 'NotAllowedError'
        ? getSpeechRecognitionError('not-allowed')
        : getSpeechRecognitionError(err?.name === 'NotFoundError' ? 'audio-capture' : ''))
    }
  }

  function stopSpeaking() {
    if (canUseSpeechSynthesis(window)) window.speechSynthesis.cancel()
    setSpeaking(false)
  }

  function readRecommendations() {
    if (!result?.advice?.length) return
    if (!canUseSpeechSynthesis(window)) {
      setVoiceMessage('Speech playback is not available in this browser. Read the recommendations on screen instead.')
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new window.SpeechSynthesisUtterance(result.advice.join('. '))
    utterance.lang = selectedLanguage
    const voices = window.speechSynthesis.getVoices()
    const voice = voices.find((item) => item.lang?.toLowerCase() === selectedLanguage.toLowerCase())
      || voices.find((item) => item.lang?.toLowerCase().startsWith(selectedLanguage.slice(0, 2).toLowerCase()))
    if (voice) utterance.voice = voice
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => {
      setSpeaking(false)
      setVoiceMessage('This device could not read the recommendations aloud in the selected language. Please read them on screen.')
    }
    window.speechSynthesis.speak(utterance)
  }

  async function copyAdvice() {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.advice.join('\n'))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch { setError('Clipboard access is unavailable in this browser.') }
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-white/10 bg-ink text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <a className="flex items-center gap-3" href="#home" aria-label="RUKO home">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-ink"><Shield size={22} strokeWidth={2.5} /></span>
            <span><span className="block text-xl font-black tracking-[0.18em]">RUKO<span className="text-[#ef7770]">.</span></span><span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-white/55">Pause. Check. Protect.</span></span>
          </a>
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/75" role="status">
            {apiOnline ? <Wifi size={14} className="text-emerald-300" /> : <WifiOff size={14} className="text-amber-300" />}
            <span>{apiOnline ? 'Protection is ready' : 'Connecting to RUKO…'}</span>
          </div>
        </div>
      </header>
      <main id="home" className="mx-auto max-w-7xl px-5 pb-16 pt-9 sm:px-8 sm:pt-14">
        <section className="grid items-start gap-12 lg:grid-cols-[.88fr_1.12fr] lg:gap-16">
          <div className="pt-2">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#e7d6d3] bg-white/70 px-3 py-1.5 text-xs font-bold uppercase tracking-[.12em] text-[#9d4848]"><span className="h-2 w-2 rounded-full bg-danger" /> Your moment to pause</div>
            <h1 className="max-w-xl text-5xl font-semibold leading-[1.05] tracking-[-.055em] sm:text-6xl">Before you believe.<br /><span className="text-danger">Before you pay.</span></h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-muted">A suspicious call, message, or payment request? Take a breath. RUKO helps you spot pressure tactics before you act.</p>
            <div className="mt-9 grid max-w-lg grid-cols-3 gap-3">{[['01', 'Pause'], ['02', 'Check'], ['03', 'Choose']].map(([n, word]) => <div key={n} className="border-t-2 border-ink/10 pt-3"><span className="text-xs font-bold text-danger">{n}</span><p className="mt-1 font-semibold">{word}</p></div>)}</div>
            <div className="mt-8 flex items-start gap-3 rounded-2xl bg-[#e8eee9] p-4 text-sm leading-6 text-ink/75"><LockKeyhole size={18} className="mt-1 shrink-0 text-ink/60" /><p><strong className="text-ink">Your safety comes first.</strong> Never share an OTP, UPI PIN, password, or screen access with someone who contacts you unexpectedly.</p></div>
          </div>
          <section className="rounded-[1.75rem] border border-black/5 bg-white p-5 shadow-card sm:p-8" aria-labelledby="check-heading">
            <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-danger">The RUKO check</p><h2 id="check-heading" className="mt-2 text-2xl font-semibold tracking-tight">What feels suspicious?</h2><p className="mt-2 text-sm leading-6 text-muted">Speak or type what someone asked you to do. You can edit the transcript before submitting it.</p></div><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink text-white"><Headphones size={20} /></span></div>
            <div className="mt-6">
              <label htmlFor="voice-language" className="mb-2 block text-sm font-semibold">Speech language</label>
              <select id="voice-language" value={selectedLanguage} onChange={(event) => setSelectedLanguage(event.target.value)} className="min-h-11 w-full rounded-xl border border-[#e5e6e5] bg-white px-3 text-sm text-ink outline-none focus:border-ink/40 focus:ring-4 focus:ring-ink/5 sm:max-w-xs">
                {VOICE_LANGUAGES.map((language) => <option key={language.code} value={language.code}>{language.label}</option>)}
              </select>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" onClick={toggleVoice} aria-pressed={listening} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 font-semibold transition ${listening ? 'border-danger bg-red-50 text-danger' : 'border-[#e5e6e5] text-ink hover:bg-paper'}`}><span className="relative">{listening && <span className="absolute -inset-1 animate-ping rounded-full bg-danger/20" />}{listening ? <MicOff size={18} /> : <Mic size={18} />}</span>{listening ? 'Stop listening' : 'Speak it'}</button>
                <p className="text-xs leading-5 text-muted">Microphone starts only when you press the button. No call recording or background listening.</p>
              </div>
              {voiceMessage && <p role="status" className="mt-3 rounded-xl bg-[#f3f5f3] px-4 py-3 text-sm leading-6 text-ink/75">{voiceMessage}</p>}
            </div>
            <form onSubmit={analyze} className="mt-5">
              <label htmlFor="message" className="sr-only">Editable transcript or typed description</label>
              <textarea id="message" value={message} onChange={(e) => setMessage(e.target.value.slice(0, 5000))} placeholder="Your spoken words appear here. You can edit them, or type/paste a message…" rows={6} maxLength={5000} className="w-full resize-y rounded-2xl border border-[#e5e6e5] bg-[#fbfbfa] p-4 text-[15px] leading-7 outline-none transition placeholder:text-[#a0a5ad] focus:border-ink/40 focus:ring-4 focus:ring-ink/5" />
              <div className="mt-2 flex items-center justify-between text-xs text-muted"><span>Keep personal details private.</span><span>{message.length}/5000</span></div>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <button type="submit" disabled={loading || message.trim().length < 5} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-ink px-5 font-semibold text-white transition hover:bg-[#243650] disabled:cursor-not-allowed disabled:opacity-45">{loading ? <><LoaderCircle size={18} className="animate-spin" /> Checking…</> : <><Shield size={18} /> Check this for me <ChevronRight size={17} /></>}</button>
              </div>
            </form>
            {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
            <div className="mt-6 border-t border-[#ececea] pt-5"><p className="mb-3 text-xs font-bold uppercase tracking-[.12em] text-muted">Try a sample</p><div className="flex flex-wrap gap-2">{quickExamples.map((example, i) => <button key={i} type="button" onClick={() => { setMessage(example); setError('') }} className="rounded-full border border-[#e8e8e5] px-3 py-2 text-left text-xs leading-5 text-ink/75 transition hover:border-ink/30 hover:bg-paper">{['Bank KYC', 'Prize fee', 'UPI request'][i]}</button>)}</div></div>
          </section>
        </section>
        {result && <ResultCard result={result} onCopy={copyAdvice} copied={copied} onSpeak={readRecommendations} onStopSpeaking={stopSpeaking} speaking={speaking} speechAvailable={canUseSpeechSynthesis(window)} />}
        <section className="mt-14 grid gap-8 border-t border-[#e2e1dc] pt-9 md:grid-cols-[1fr_auto] md:items-end">
          <div><p className="text-xs font-bold uppercase tracking-[.15em] text-muted">Your recent checks</p><h2 className="mt-2 text-xl font-semibold">A little more peace of mind.</h2>{history.length === 0 ? <p className="mt-3 text-sm text-muted">Your checks will appear here. Your messages stay on this device’s local app database.</p> : <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{history.map((item) => <li key={item.id} className="rounded-2xl border border-black/5 bg-white p-4"><div className="flex items-center justify-between gap-2"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${item.risk_level === 'high' ? 'bg-red-50 text-red-700' : item.risk_level === 'medium' ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>{levelText[item.risk_level]}</span><span className="text-xs text-muted">{new Date(item.created_at).toLocaleDateString()}</span></div><p className="mt-3 line-clamp-2 text-sm leading-6 text-ink/80">{item.message}</p></li>)}</ul>}</div>
          <a href="#check-heading" className="inline-flex items-center gap-2 text-sm font-semibold text-ink hover:text-danger">Start a new check <ArrowUpRight size={16} /></a>
        </section>
        <footer className="mt-14 flex flex-col gap-3 border-t border-[#e2e1dc] pt-6 text-xs leading-5 text-muted sm:flex-row sm:items-center sm:justify-between"><span className="flex items-center gap-2"><CircleHelp size={15} /> RUKO is an early-warning aid, not a guarantee or financial advice.</span><span>In immediate danger or financial loss? Contact your bank and India’s cybercrime helpline 1930.</span></footer>
      </main>
    </div>
  )
}

function ResultCard({ result, onCopy, copied, onSpeak, onStopSpeaking, speaking, speechAvailable }) {
  const styles = {
    high: { panel: 'border-red-200 bg-[#fff9f8]', icon: 'bg-red-100 text-danger', title: 'Stop. This has strong warning signs.', label: 'High risk', Icon: ShieldAlert },
    medium: { panel: 'border-amber-200 bg-[#fffcf5]', icon: 'bg-amber-100 text-amber-800', title: 'Pause. Check independently first.', label: 'Be cautious', Icon: AlertTriangle },
    low: { panel: 'border-emerald-200 bg-[#f7fcf8]', icon: 'bg-emerald-100 text-emerald-800', title: 'No common warning signs found.', label: 'Looks safer', Icon: Shield },
  }
  const style = styles[result.risk_level] || styles.medium
  const Icon = style.Icon
  return <section className={`mt-8 rounded-[1.75rem] border p-5 sm:p-8 ${style.panel}`} aria-live="polite" aria-labelledby="result-heading">
    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start"><div className="flex gap-4"><span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${style.icon}`}><Icon size={23} /></span><div><p className="text-xs font-bold uppercase tracking-[.13em] text-muted">Your RUKO read · {style.label}</p><h2 id="result-heading" className="mt-2 text-xl font-semibold sm:text-2xl">{style.title}</h2><p className="mt-2 text-sm leading-6 text-muted">This is a rule-based first look, not a definitive verdict. When in doubt, verify using an official channel you find yourself.</p></div></div><div className="rounded-xl bg-white/80 px-4 py-3 text-center"><span className="block text-2xl font-bold">{result.score}<span className="text-sm font-medium text-muted">/100</span></span><span className="text-[10px] font-bold uppercase tracking-[.1em] text-muted">risk signals</span></div></div>
    <p className="mt-6 rounded-xl bg-white/75 px-4 py-3 text-sm leading-6 text-ink/80"><strong className="text-ink">Why this result: </strong>{result.explanation}</p>
    <div className="mt-7 grid gap-6 md:grid-cols-2"><div><h3 className="text-sm font-bold">Specific warning signs</h3>{result.indicators.length ? <ul className="mt-3 space-y-3">{result.indicators.map((item, index) => <li key={index} className="flex gap-2 text-sm leading-6 text-ink/80"><AlertTriangle size={16} className="mt-1 shrink-0 text-danger" />{item}</li>)}</ul> : <p className="mt-3 flex gap-2 text-sm leading-6 text-ink/75"><Check size={17} className="mt-1 shrink-0 text-emerald-700" />No common pressure or sensitive-information cues were detected.</p>}</div><div className="rounded-2xl bg-white/75 p-5"><h3 className="text-sm font-bold">Recommended action</h3><ul className="mt-3 space-y-2.5">{result.advice.map((item, index) => <li key={index} className="flex gap-2 text-sm leading-6 text-ink/80"><ChevronRight size={16} className="mt-1 shrink-0 text-danger" />{item}</li>)}</ul><div className="mt-4 flex flex-wrap gap-4"><button type="button" onClick={speaking ? onStopSpeaking : onSpeak} disabled={!speechAvailable} className="inline-flex items-center gap-2 text-xs font-bold text-ink hover:text-danger disabled:cursor-not-allowed disabled:opacity-50" aria-label={speaking ? 'Stop reading recommendations' : 'Read recommendations aloud'}>{speaking ? <MicOff size={14} /> : <Volume2 size={14} />}{speaking ? 'Stop reading' : speechAvailable ? 'Read aloud' : 'Speech playback unavailable'}</button><button type="button" onClick={onCopy} className="inline-flex items-center gap-2 text-xs font-bold text-ink hover:text-danger">{copied ? <Check size={14} /> : <Volume2 size={14} />}{copied ? 'Copied steps' : 'Copy steps'}</button></div></div></div>
  </section>
}
