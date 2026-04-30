// TEST CASE TABLE
// ID      | Description                                        | Input                     | Expected Result                              | Type
// UT-027  | generateQRCode returns a data URL string           | token='sometoken'         | string starting with 'data:image'            | Unit
// UT-028  | getCheckInURL returns correct URL with token       | token='abc123'            | 'http://localhost:5173/checkin/abc123'        | Unit
// UT-029  | generateQRCode rejects if token is empty string    | token=''                  | Promise rejects with an Error                | Unit
// UT-030  | generateQRCode output differs for different tokens | 'tok-1' vs 'tok-2'       | two distinct data URL strings                | Unit

import { describe, it, expect } from 'vitest'
import { generateQRCode, getCheckInURL } from '@/utils/qrCodeGenerator'

// using the real qrcode library — no mocks here

describe('qrCodeGenerator', () => {
  describe('getCheckInURL', () => {
    it('UT-028: returns the full check-in URL including the token', () => {
      expect(getCheckInURL('abc123')).toBe('http://localhost:5173/checkin/abc123')
    })
  })

  describe('generateQRCode', () => {
    it('UT-027: resolves to a data URL string starting with data:image', async () => {
      const result = await generateQRCode('sometoken')
      expect(typeof result).toBe('string')
      expect(result).toMatch(/^data:image/)
    })

    it('UT-029: rejects when the token is an empty string', async () => {
      await expect(generateQRCode('')).rejects.toThrow()
    })

    it('UT-030: produces different output for different tokens', async () => {
      const [a, b] = await Promise.all([
        generateQRCode('tok-1'),
        generateQRCode('tok-2'),
      ])
      expect(a).not.toBe(b)
    })
  })
})
