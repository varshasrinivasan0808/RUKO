export const VOICE_LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)' },
  { code: 'ta-IN', label: 'தமிழ் (Tamil)' },
]

export function getRecognitionConstructor(browserWindow) {
  return browserWindow?.SpeechRecognition || browserWindow?.webkitSpeechRecognition || null
}

export function configureRecognition(instance, locale) {
  instance.lang = locale
  instance.interimResults = true
  instance.continuous = false
  return instance
}

export function appendTranscript(existingText, transcript, maxLength = 5000) {
  return [existingText.trim(), transcript.trim()].filter(Boolean).join(' ').slice(0, maxLength)
}

export function findSpeechVoice(voices, locale) {
  const normalizedLocale = locale.toLowerCase()
  return voices.find((voice) => voice.lang?.toLowerCase() === normalizedLocale)
    || voices.find((voice) => voice.lang?.toLowerCase().startsWith(normalizedLocale.slice(0, 2)))
    || null
}

export function getSpeechRecognitionError(errorCode) {
  const messages = {
    'not-allowed': 'Microphone access was denied. Allow microphone access in your browser settings, then try again or type the message.',
    'service-not-allowed': 'This browser or device does not allow speech recognition. You can type or paste the message instead.',
    'audio-capture': 'No usable microphone was found. Check your microphone connection or type the message instead.',
    'language-not-supported': 'This browser does not support speech recognition for the selected language. Choose another language or type the message.',
    network: 'The browser speech service could not be reached. Check your connection or type the message instead.',
    'no-speech': 'No speech was detected. Try again in a quiet place or type the message.',
    aborted: 'Speech input was stopped. You can try again or continue typing.',
  }
  return messages[errorCode] || 'Speech recognition could not start. Check your microphone permission or type the message instead.'
}

export function canUseSpeechSynthesis(browserWindow) {
  return Boolean(browserWindow?.speechSynthesis && browserWindow?.SpeechSynthesisUtterance)
}
