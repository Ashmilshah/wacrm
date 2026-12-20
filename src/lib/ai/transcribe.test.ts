import { describe, it, expect, vi } from 'vitest'
import { canTranscribe, isGeminiBaseUrl, transcribeAudio } from './transcribe'

const gemini = {
  provider: 'openai_compatible' as const,
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
  apiKey: 'k',
  model: 'gemini-flash-lite-latest',
}

describe('canTranscribe', () => {
  it('supports Gemini (compatible) and OpenAI, not Anthropic or other hosts', () => {
    expect(canTranscribe(gemini)).toBe(true)
    expect(canTranscribe({ provider: 'openai', baseUrl: null })).toBe(true)
    expect(canTranscribe({ provider: 'anthropic', baseUrl: null })).toBe(false)
    expect(
      canTranscribe({ provider: 'openai_compatible', baseUrl: 'https://api.groq.com/openai/v1' }),
    ).toBe(false)
    expect(isGeminiBaseUrl('not a url')).toBe(false)
  })
})

describe('transcribeAudio', () => {
  it('sends the audio inline to Gemini and returns the transcript', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: ' franchise venam ' }] } }] }),
        { status: 200 },
      ),
    )
    const out = await transcribeAudio({
      config: gemini,
      audio: Buffer.from('abc'),
      mimeType: 'audio/ogg; codecs=opus',
      fetchImpl,
    })
    expect(out).toBe('franchise venam')
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent',
    )
    expect(init.headers['x-goog-api-key']).toBe('k')
    const body = JSON.parse(init.body)
    expect(body.contents[0].parts[0].inline_data).toEqual({
      mime_type: 'audio/ogg',
      data: Buffer.from('abc').toString('base64'),
    })
  })

  it('returns null on a provider error or empty transcript', async () => {
    const err = vi.fn().mockResolvedValue(new Response('no', { status: 500 }))
    expect(
      await transcribeAudio({ config: gemini, audio: Buffer.from('a'), mimeType: null, fetchImpl: err }),
    ).toBeNull()
    const empty = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [] }), { status: 200 }))
    expect(
      await transcribeAudio({ config: gemini, audio: Buffer.from('a'), mimeType: null, fetchImpl: empty }),
    ).toBeNull()
  })

  it('returns null without calling out for unsupported providers', async () => {
    const fetchImpl = vi.fn()
    const out = await transcribeAudio({
      config: { provider: 'anthropic', baseUrl: null, apiKey: 'k', model: 'm' },
      audio: Buffer.from('a'),
      mimeType: 'audio/ogg',
      fetchImpl,
    })
    expect(out).toBeNull()
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})
