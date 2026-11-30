/**
 * Quebra de linha para cifras em telas estreitas (celular).
 *
 * Uma linha de acordes e a letra logo abaixo precisam ser quebradas JUNTAS,
 * na mesma coluna, para que cada acorde continue em cima da sílaba certa.
 * O ponto de quebra preferido é um espaço da letra onde nenhum acorde
 * esteja sendo cortado ao meio.
 */

const isBlank = (ch: string | undefined) => ch === undefined || ch === ' '

function leadingSpaces(s: string): number {
  if (s.trim().length === 0) return Infinity
  return s.length - s.trimStart().length
}

function findBreak(chord: string, lyric: string, maxCols: number): number {
  const min = Math.max(1, Math.floor(maxCols * 0.5))
  const chordOk = (b: number) => isBlank(chord[b - 1]) || isBlank(chord[b])

  // 1) Espaço na letra + acorde inteiro
  for (let b = maxCols; b >= min; b--) {
    if ((isBlank(lyric[b]) || isBlank(lyric[b - 1])) && chordOk(b)) return b
  }
  // 2) Pelo menos não corta acorde
  for (let b = maxCols; b >= min; b--) {
    if (chordOk(b)) return b
  }
  return maxCols
}

/** Quebra um par acorde/letra em vários pares que cabem em `maxCols` colunas. */
export function wrapChordLyric(chord: string, lyric: string, maxCols: number): [string, string][] {
  let c = chord.replace(/\s+$/, '')
  let l = lyric.replace(/\s+$/, '')
  if (!maxCols || maxCols < 10) return [[c, l]]

  const out: [string, string][] = []
  while (Math.max(c.length, l.length) > maxCols) {
    const b = findBreak(c, l, maxCols)
    out.push([c.slice(0, b).replace(/\s+$/, ''), l.slice(0, b).replace(/\s+$/, '')])
    c = c.slice(b)
    l = l.slice(b)
    // Remove o recuo comum para a continuação começar na margem
    const lead = Math.min(leadingSpaces(c), leadingSpaces(l))
    if (lead === Infinity) { c = ''; l = ''; break }
    c = c.slice(lead)
    l = l.slice(lead)
  }
  out.push([c, l])
  return out
}

/** Linha de letra que pode ficar logo abaixo de uma linha de acordes. */
export function isLyricLine(line: string | undefined, isChordLine: (l: string) => boolean, isSectionLine: (l: string) => boolean): boolean {
  if (!line || line.trim().length === 0) return false
  if (/^\s*\[([^\]]+)\]/.test(line)) return false
  return !isChordLine(line) && !isSectionLine(line)
}
