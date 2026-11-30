'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Mede a largura útil do elemento e a proporção largura/altura de um
 * caractere da fonte monospace. Com isso dá para saber quantas colunas
 * cabem em qualquer tamanho de fonte, ou que fonte faz N colunas caberem.
 * Recalcula ao redimensionar a tela ou girar o celular.
 */
export function useCharColumns<T extends HTMLElement>(active = true) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  const [charRatio, setCharRatio] = useState(0.6)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const probe = document.createElement('span')
    probe.textContent = 'M'.repeat(100)
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:0;font-size:100px;font-weight:700'
    document.body.appendChild(probe)

    function measure() {
      if (!el) return
      const cs = getComputedStyle(el)
      probe.style.fontFamily = cs.fontFamily
      // letter-spacing vem em px para a fonte do elemento; converte para a fonte do probe
      const spacingEm = (parseFloat(cs.letterSpacing) || 0) / (parseFloat(cs.fontSize) || 1)
      probe.style.letterSpacing = `${spacingEm}em`
      const ratio = probe.getBoundingClientRect().width / 100 / 100
      if (ratio) setCharRatio(ratio)
      // Desconta as bordas/padding das caixas de seção (refrão, ponte...)
      setWidth(Math.max(0, el.clientWidth - 8))
    }

    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('beforeprint', measure)
    window.addEventListener('afterprint', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('beforeprint', measure)
      window.removeEventListener('afterprint', measure)
      probe.remove()
    }
  }, [active])

  return { ref, width, charRatio }
}

const DEFAULT_FONT = 8
const MIN_FONT = 5
const MAX_FONT = 24

/**
 * Tamanho da fonte da cifra. No modo automático (padrão) a fonte diminui
 * até a maior linha caber inteira na tela, como num PDF. Ao usar A-/A+
 * o usuário assume o controle; linhas maiores que a tela são quebradas.
 */
export function useCifraFont<T extends HTMLElement>(content: string, active = true) {
  const { ref, width, charRatio } = useCharColumns<T>(active)
  const [fontSize, setFontSize] = useState(DEFAULT_FONT)
  const [autoFit, setAutoFit] = useState(true)

  const maxLen = longestLine(content)
  const fitSize = width && maxLen ? width / (maxLen * charRatio) : DEFAULT_FONT
  const effectiveFont = autoFit
    ? Math.max(MIN_FONT, Math.min(DEFAULT_FONT, fitSize))
    : fontSize
  const cols = width ? Math.floor(width / (effectiveFont * charRatio)) : 0

  function decrease() {
    setAutoFit(false)
    setFontSize(Math.max(MIN_FONT, Math.ceil(effectiveFont) - 1))
  }

  function increase() {
    setAutoFit(false)
    setFontSize(Math.min(MAX_FONT, Math.floor(effectiveFont) + 1))
  }

  return {
    ref,
    fontSize: effectiveFont,
    cols,
    autoFit,
    decrease,
    increase,
    resetFit: () => setAutoFit(true),
  }
}

/** Maior linha (em caracteres) do conteúdo. */
export function longestLine(content: string): number {
  return content.split('\n').reduce((max, l) => Math.max(max, l.replace(/\s+$/, '').length), 0)
}
