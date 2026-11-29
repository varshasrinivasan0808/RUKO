import test from 'node:test'
import assert from 'node:assert/strict'
import { canUseSpeechSynthesis, getRecognitionConstructor, getSpeechRecognitionError, VOICE_LANGUAGES } from './voice.js'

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
