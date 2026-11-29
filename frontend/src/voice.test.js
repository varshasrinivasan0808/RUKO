import test from 'node:test'
import assert from 'node:assert/strict'
import { appendTranscript, canUseSpeechSynthesis, configureRecognition, findSpeechVoice, getRecognitionConstructor, getSpeechRecognitionError, VOICE_LANGUAGES } from './voice.js'

test('offers only the requested Indian English and Indic voice locales', () => {
  assert.deepEqual(VOICE_LANGUAGES.map(({ code }) => code), ['en-IN', 'hi-IN', 'te-IN', 'ta-IN'])
})

test('detects native and prefixed browser speech recognition implementations', () => {
  const NativeRecognition = function NativeRecognition() {}
  const PrefixedRecognition = function PrefixedRecognition() {}
  assert.equal(getRecognitionConstructor({ SpeechRecognition: NativeRecognition }), NativeRecognition)
  assert.equal(getRecognitionConstructor({ webkitSpeechRecognition: PrefixedRecognition }), PrefixedRecognition)
  assert.equal(getRecognitionConstructor({}), null)
  assert.equal(getRecognitionConstructor(undefined), null)
})

test('configures one-shot recognition with the selected locale', () => {
  const recognition = configureRecognition({}, 'ta-IN')
  assert.equal(recognition.lang, 'ta-IN')
  assert.equal(recognition.interimResults, true)
  assert.equal(recognition.continuous, false)
})

test('combines speech with editable existing text and enforces the API limit', () => {
  assert.equal(appendTranscript(' typed words ', ' spoken words '), 'typed words spoken words')
  assert.equal(appendTranscript('', 'hello'), 'hello')
  assert.equal(appendTranscript('12345', '67890', 8), '12345 67')
})

test('chooses a matching speech-synthesis locale with a language fallback', () => {
  const hindi = { lang: 'hi-IN' }
  const genericHindi = { lang: 'hi' }
  assert.equal(findSpeechVoice([genericHindi, hindi], 'hi-IN'), hindi)
  assert.equal(findSpeechVoice([genericHindi], 'hi-IN'), genericHindi)
  assert.equal(findSpeechVoice([], 'te-IN'), null)
})

test('provides actionable permission and language support guidance', () => {
  assert.match(getSpeechRecognitionError('not-allowed'), /permission was denied/i)
  assert.match(getSpeechRecognitionError('language-not-supported'), /selected language/i)
  assert.match(getSpeechRecognitionError('audio-capture'), /microphone/i)
  assert.match(getSpeechRecognitionError('unrecognized-error'), /type the message/i)
})

test('detects browser speech synthesis without assuming it exists', () => {
  assert.equal(canUseSpeechSynthesis({ speechSynthesis: {}, SpeechSynthesisUtterance: function Utterance() {} }), true)
  assert.equal(canUseSpeechSynthesis({ speechSynthesis: {} }), false)
  assert.equal(canUseSpeechSynthesis(undefined), false)
})
