'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Mede quantas colunas (caracteres monospace) cabem na largura do elemento.
 * Recalcula ao redimensionar a tela, girar o celular ou mudar a fonte.
 */
export function useCharColumns<T extends HTMLElement>(fontSize: number, active = true) {
  const ref = useRef<T>(null)
  const [cols, setCols] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const probe = document.createElement('span')
    probe.textContent = 'M'.repeat(100)
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:0'
    document.body.appendChild(probe)

    function measure() {
      if (!el) return
      const cs = getComputedStyle(el)
      probe.style.fontFamily = cs.fontFamily
      probe.style.fontSize = cs.fontSize
      probe.style.fontWeight = '700'
      const charWidth = probe.getBoundingClientRect().width / 100
      if (!charWidth) return
      // Desconta as bordas/padding das caixas de seção (refrão, ponte...)
      const width = el.clientWidth - 8
      setCols(Math.max(10, Math.floor(width / charWidth)))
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
  }, [fontSize, active])

  return { ref, cols }
}
