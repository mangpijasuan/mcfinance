// The printable activation sheet: one cut-out slip per member (two across,
// four down on US Letter), so each member is handed only their own code.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { pdfText } from '@/modules/contributions/monthlyReportPdf'
import type { IssuedCode } from './activation'

const W = 612
const H = 792
const MARGIN = 36
const COLS = 2
const ROWS = 4
const NAVY = rgb(0x1b / 255, 0x2a / 255, 0x4a / 255)
const GOLD = rgb(0xf5 / 255, 0xb7 / 255, 0x0a / 255)
const INK = rgb(0.11, 0.13, 0.17)
const MUTED = rgb(0.42, 0.45, 0.5)

const us = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}/${d.getUTCFullYear()}`

export async function activationSheetPdf(codes: IssuedCode[], address: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const mono = await doc.embedFont(StandardFonts.CourierBold)
  const cellW = (W - 2 * MARGIN) / COLS
  const cellH = (H - 2 * MARGIN) / ROWS
  const perPage = COLS * ROWS

  const fit = (text: string, size: number, font: typeof regular, max: number) => {
    let t = pdfText(text)
    while (t.length > 1 && font.widthOfTextAtSize(t, size) > max) t = t.slice(0, -1)
    return t
  }

  codes.forEach((c, i) => {
    if (i % perPage === 0) doc.addPage([W, H])
    const page = doc.getPages()[doc.getPageCount() - 1]
    const slot = i % perPage
    const x = MARGIN + (slot % COLS) * cellW
    const top = H - MARGIN - Math.floor(slot / COLS) * cellH
    const pad = 12
    const inner = cellW - 2 * pad
    // Cut line.
    page.drawRectangle({ x, y: top - cellH, width: cellW, height: cellH, borderColor: rgb(0.75, 0.77, 0.8), borderWidth: 0.6, borderDashArray: [3, 3] })
    page.drawRectangle({ x: x + pad, y: top - pad - 3, width: 28, height: 3, color: GOLD })
    page.drawText('MC Finance', { x: x + pad, y: top - pad - 20, size: 13, font: bold, color: NAVY })
    page.drawText('Member app activation', { x: x + pad, y: top - pad - 33, size: 8.5, font: regular, color: MUTED })
    page.drawText(fit(c.legalName, 11, bold, inner), { x: x + pad, y: top - pad - 55, size: 11, font: bold, color: INK })
    page.drawText(`Member ID: ${pdfText(c.memberId)}`, { x: x + pad, y: top - pad - 69, size: 9.5, font: regular, color: INK })
    page.drawText('Your one-time code', { x: x + pad, y: top - pad - 90, size: 8.5, font: regular, color: MUTED })
    page.drawText(pdfText(c.code), { x: x + pad, y: top - pad - 112, size: 22, font: mono, color: NAVY })
    const lines = [
      `1. Open ${address}`,
      '2. Tap "First time here?"',
      '3. Enter your Member ID, last name and this code,',
      '    then choose your own password.',
      `Valid until ${us(c.expiresAt)}. Use once. Keep it private.`,
    ]
    lines.forEach((l, k) => page.drawText(fit(l, 7.5, k === 4 ? bold : regular, inner), { x: x + pad, y: top - pad - 132 - k * 10.5, size: 7.5, font: k === 4 ? bold : regular, color: INK }))
  })
  if (codes.length === 0) {
    const page = doc.addPage([W, H])
    page.drawText('No activation codes to print.', { x: MARGIN, y: H - MARGIN - 20, size: 12, font: regular, color: INK })
  }
  return doc.save()
}
