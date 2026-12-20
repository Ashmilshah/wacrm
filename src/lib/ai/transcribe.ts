import type { AiConfig } from './types'
import { aiRequestTimeoutMs } from './defaults'

// ============================================================
// Voice-note transcription for the AI auto-reply bot.
//
// WhatsApp voice notes arrive as `audio/ogg; codecs=opus`. The bot only
// reasons over text, so before it can answer a voice note we turn the
// audio into text with the account's own BYO key:
//   - Google Gemini (an OpenAI-compatible base URL on
//     generativelanguage.googleapis.com): native `generateContent` with
//     the audio inline — Gemini's OpenAI-compatible endpoint doesn't
//     take ogg/opus, the native one does.
//   - OpenAI: the `/v1/audio/transcriptions` endpoint.
//   - Anything else (Anthropic, other compatible providers): not
//     supported → null, and the caller asks the customer to type.
// Returns the transcript, or null when unsupported / empty / failed.
// Never throws: a failed transcription must never break the webhook.
// ============================================================

/** Voice notes are tiny (~1 KB/s); anything above this isn't a voice
 *  note worth spending a provider call on. */
export const MAX_TRANSCRIBE_BYTES = 10 * 1024 * 1024

const GEMINI_HOST = 'generativelanguage.googleapis.com'
const OPENAI_TRANSCRIBE_URL = 'https://api.openai.com/v1/audio/transcriptions'
const OPENAI_TRANSCRIBE_MODEL = 'whisper-1'

const TRANSCRIBE_INSTRUCTION =
  'Transcribe this WhatsApp voice message word for word, in the language and script it is spoken in. ' +
  'Output only the transcript, with no labels, notes or translation. If there is no intelligible speech, output nothing.'

/** Whether this account's provider can transcribe audio at all. */
export function canTranscribe(config: Pick<AiConfig, 'provider' | 'baseUrl'>): boolean {
  if (config.provider === 'openai') return true
  return config.provider === 'openai_compatible' && isGeminiBaseUrl(config.baseUrl)
}

export function isGeminiBaseUrl(baseUrl: string | null): boolean {
  if (!baseUrl) return false
  try {
    return new URL(baseUrl).hostname.toLowerCase() === GEMINI_HOST
  } catch {
    return false
  }
}

/** `audio/ogg; codecs=opus` → `audio/ogg`. */
function baseMime(mime: string | null | undefined): string {
  const base = (mime ?? '').split(';')[0].trim().toLowerCase()
  return base.includes('/') ? base : 'audio/ogg'
}

export async function transcribeAudio(args: {
  config: Pick<AiConfig, 'provider' | 'baseUrl' | 'apiKey' | 'model'>
  audio: Buffer
  mimeType: string | null | undefined
  fetchImpl?: typeof fetch
}): Promise<string | null> {
  const { config, audio, mimeType, fetchImpl = fetch } = args
  if (!canTranscribe(config)) return null
  if (audio.length === 0 || audio.length > MAX_TRANSCRIBE_BYTES) return null
  const mime = baseMime(mimeType)

  try {
    if (config.provider === 'openai') {
      const form = new FormData()
      const ext = mime.split('/')[1] || 'ogg'
      form.append('file', new Blob([new Uint8Array(audio)], { type: mime }), `voice.${ext}`)
      form.append('model', OPENAI_TRANSCRIBE_MODEL)
      const res = await fetchImpl(OPENAI_TRANSCRIBE_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(aiRequestTimeoutMs()),
      })
      if (!res.ok) {
        console.warn(`[ai transcribe] OpenAI returned ${res.status}`)
        return null
      }
      const data = (await res.json().catch(() => null)) as { text?: unknown } | null
      return cleanTranscript(data?.text)
    }

    // Gemini (native API, same key as the OpenAI-compatible endpoint).
    const url = `https://${GEMINI_HOST}/v1beta/models/${encodeURIComponent(config.model)}:generateContent`
    const res = await fetchImpl(url, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'x-goog-api-key': config.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { inline_data: { mime_type: mime, data: audio.toString('base64') } },
              { text: TRANSCRIBE_INSTRUCTION },
            ],
          },
        ],
        generationConfig: { maxOutputTokens: 1024, temperature: 0 },
      }),
      signal: AbortSignal.timeout(aiRequestTimeoutMs()),
    })
    if (!res.ok) {
      console.warn(`[ai transcribe] Gemini returned ${res.status}`)
      return null
    }
    const data = (await res.json().catch(() => null)) as {
      candidates?: { content?: { parts?: { text?: unknown }[] } }[]
    } | null
    const text = (data?.candidates?.[0]?.content?.parts ?? [])
      .map((p) => (typeof p.text === 'string' ? p.text : ''))
      .join('')
    return cleanTranscript(text)
  } catch (err) {
    console.warn('[ai transcribe] failed:', err instanceof Error ? err.message : err)
    return null
  }
}

function cleanTranscript(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text ? text.slice(0, 4000) : null
}
