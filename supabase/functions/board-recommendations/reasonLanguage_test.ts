import { assertEquals } from 'jsr:@std/assert@1'
import { normalizeReasonLanguage, translateReasons } from './reasonLanguage.ts'

Deno.test('unknown languages fall back to English', () => {
  assertEquals(normalizeReasonLanguage('de'), 'en')
  assertEquals(normalizeReasonLanguage('zh-CN'), 'zh-CN')
})

Deno.test('English reasons are returned without an AI call', async () => {
  let called = false
  const out = await translateReasons(['A'], 'en', [], async () => { called = true; return '' })
  assertEquals(out, ['A']); assertEquals(called, false)
})

Deno.test('translated reasons replace English in order', async () => {
  const out = await translateReasons(['A', 'B'], 'fr', [], async () => JSON.stringify({ translations: ['Ä', 'Ḃ'] }))
  assertEquals(out, ['Ä', 'Ḃ'])
})

Deno.test('a mismatched or failed translation keeps the English reasons', async () => {
  assertEquals(await translateReasons(['A', 'B'], 'zh-CN', [], async () => JSON.stringify({ translations: ['甲'] })), ['A', 'B'])
  assertEquals(await translateReasons(['A'], 'zh-CN', [], async () => { throw new Error('down') }), ['A'])
})
