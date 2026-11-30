// Converte o PDF de uma cifra em texto, mantendo cada acorde em cima da
// sílaba certa.
//
// O pdf-parse (pdf.text) só devolve o texto e "chuta" os espaços entre os
// pedaços, então acordes com duas cores (ex.: "D/F#" + ":" + "G") ou PDFs com
// fonte proporcional (Arial) saíam deslocados. Aqui usamos a posição x real de
// cada caractere na página: cada acorde é colocado na coluna do caractere da
// letra que está logo abaixo dele.

const pdfjs = require('pdf-parse/lib/pdf.js/v1.10.100/build/pdf.js')

const CHORD = /^\(?[A-G][#b]?[^\s]*\)?$/
const NOISE = /^[:|()\-x\d\/]+$/i
const SUFFIXES = /sus|add|maj|dim|aug|min/gi

function isChordText(t) {
  const toks = t.trim().split(/\s+/).filter(Boolean)
  if (!toks.length) return false
  const clean = t.replace(SUFFIXES, '')
  if (/[a-zà-ú]{3,}/.test(clean) || /[A-Z]{4,}/.test(clean)) return false
  return toks.filter((x) => (CHORD.test(x) && x.length <= 16) || NOISE.test(x)).length / toks.length >= 0.8 &&
    toks.some((x) => CHORD.test(x))
}

/** Linhas do PDF: cada uma é a lista de caracteres com posição x e largura. */
async function extractRows(buffer) {
  const doc = await pdfjs.getDocument(new Uint8Array(buffer))
  const out = []
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent()
    const rows = []
    for (const it of tc.items) {
      if (!it.str) continue
      const y = it.transform[5]
      let row = rows.find((r) => Math.abs(r.y - y) < 2)
      if (!row) rows.push((row = { y, items: [] }))
      row.items.push({ s: it.str, x: it.transform[4], w: it.width })
    }
    rows.sort((a, b) => b.y - a.y)
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x)
      const chars = []
      for (const it of r.items) {
        const cw = it.w / it.s.length
        for (let k = 0; k < it.s.length; k++) chars.push({ c: it.s[k], x: it.x + k * cw, cw })
      }
      out.push(chars)
    }
  }
  return out
}

/** Texto de uma linha, inserindo espaço onde há um vão entre pedaços. */
function rowText(chars) {
  let s = ''
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i], prev = chars[i - 1]
    if (prev && ch.c !== ' ' && prev.c !== ' ' && ch.x - (prev.x + prev.cw) > ch.cw * 0.3) s += ' '
    s += ch.c
  }
  return s.replace(/\s+$/, '')
}

/** Acordes da linha agrupados em tokens contíguos (ex.: "D/F#" ":" "G" -> "D/F#:G"). */
function chordTokens(chars) {
  const toks = []
  for (const ch of chars) {
    if (ch.c === ' ') {
      if (toks.length) toks[toks.length - 1].closed = true
      continue
    }
    const last = toks[toks.length - 1]
    if (last && !last.closed && ch.x - last.end < ch.cw * 0.4) {
      last.s += ch.c
      last.end = ch.x + ch.cw
    } else {
      toks.push({ s: ch.c, x: ch.x, end: ch.x + ch.cw })
    }
  }
  return toks
}

/** Linha de acordes alinhada com a letra de baixo (lyricChars = caracteres da letra). */
function alignChords(chordChars, lyricChars, lyricText) {
  const lyr = lyricChars.filter((c) => c.c !== ' ')
  const cols = [] // coluna, no texto da letra, de cada caractere não-espaço
  for (let i = 0; i < lyricText.length; i++) if (lyricText[i] !== ' ') cols.push(i)
  const avg = lyr.reduce((a, c) => a + c.cw, 0) / (lyr.length || 1)
  const lastEnd = lyr.length ? lyr[lyr.length - 1].x + lyr[lyr.length - 1].cw : 0

  let line = ''
  for (const t of chordTokens(chordChars)) {
    const k = lyr.findIndex((c) => c.x + c.cw / 2 > t.x + 0.01)
    let col
    if (k === -1) col = lyricText.length + Math.max(1, Math.round((t.x - lastEnd) / avg)) - 1
    else col = cols[k] + Math.min(0, Math.round((t.x - lyr[k].x) / avg))
    if (line.length && col <= line.length) col = line.length + 1
    line = line.padEnd(Math.max(0, col), ' ') + t.s
  }
  return line
}

/** Texto completo da cifra a partir do PDF. */
async function pdfToCifraText(buffer) {
  const rows = await extractRows(buffer)
  const texts = rows.map(rowText)
  const out = texts.slice()
  for (let i = 0; i < rows.length - 1; i++) {
    const below = texts[i + 1]
    if (!isChordText(texts[i]) || isChordText(below) || !/[A-Za-zÀ-ú]{2,}/.test(below) || /^\s*\[/.test(below)) continue
    out[i] = alignChords(rows[i], rows[i + 1], below)
  }
  return out.join('\n')
}

module.exports = { pdfToCifraText, isChordText }
