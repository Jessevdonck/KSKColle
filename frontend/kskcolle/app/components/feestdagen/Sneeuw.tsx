"use client"

import { useEffect, useRef } from "react"

interface Vlok {
  x: number
  y: number
  straal: number
  snelheid: number
  zwaai: number
  fase: number
  dekking: number
}

const MAX_VLOKKEN = 280

const nieuweVlok = (breedte: number, hoogte: number): Vlok => {
  // Diepte: kleine vlokken ver weg vallen traag en zijn fletser, grote dichtbij vallen sneller
  const diepte = Math.random() ** 2
  return {
    x: Math.random() * breedte,
    y: Math.random() * hoogte,
    straal: 1 + diepte * 3.4,
    snelheid: 22 + diepte * 48,
    zwaai: 6 + Math.random() * 16,
    fase: Math.random() * Math.PI * 2,
    dekking: 0.45 + diepte * 0.45,
  }
}

/**
 * Vallende sneeuw die het bovenliggende (relatieve) element vult. Tekent enkel als het in beeld is.
 * Wie op zijn toestel minder beweging instelde, krijgt stilstaande vlokken.
 */
export default function Sneeuw() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const minderBeweging = window.matchMedia("(prefers-reduced-motion: reduce)")
    let breedte = 0
    let hoogte = 0
    let vlokken: Vlok[] = []
    let frame = 0
    let vorige = 0
    let inBeeld = true

    const teken = (tijd: number) => {
      ctx.clearRect(0, 0, breedte, hoogte)
      ctx.fillStyle = "#fff"
      for (const v of vlokken) {
        ctx.globalAlpha = v.dekking
        ctx.beginPath()
        ctx.arc(v.x + Math.sin(tijd / 1600 + v.fase) * v.zwaai, v.y, v.straal, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const stap = (tijd: number) => {
      // Na een pauze (ander tabblad) niet in een keer verspringen
      const seconden = Math.min((tijd - vorige) / 1000, 0.05)
      vorige = tijd
      for (const v of vlokken) {
        v.y += v.snelheid * seconden
        if (v.y - v.straal > hoogte) {
          v.y = -v.straal
          v.x = Math.random() * breedte
        }
      }
      teken(tijd)
      frame = requestAnimationFrame(stap)
    }

    const herstart = () => {
      cancelAnimationFrame(frame)
      if (minderBeweging.matches) {
        teken(0)
      } else if (inBeeld) {
        vorige = performance.now()
        frame = requestAnimationFrame(stap)
      }
    }

    const pasMaatAan = () => {
      const nieuweBreedte = canvas.clientWidth
      const nieuweHoogte = canvas.clientHeight
      if (nieuweBreedte === breedte && nieuweHoogte === hoogte) return
      // Bestaande vlokken meeschalen, zodat de sneeuw niet verspringt als de pagina nog groeit
      for (const v of vlokken) {
        v.x *= nieuweBreedte / (breedte || 1)
        v.y *= nieuweHoogte / (hoogte || 1)
      }
      breedte = nieuweBreedte
      hoogte = nieuweHoogte
      const schaal = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(breedte * schaal)
      canvas.height = Math.round(hoogte * schaal)
      ctx.setTransform(schaal, 0, 0, schaal, 0, 0)
      const aantal = Math.min(MAX_VLOKKEN, Math.round((breedte * hoogte) / 4500))
      vlokken = vlokken.slice(0, aantal)
      while (vlokken.length < aantal) vlokken.push(nieuweVlok(breedte, hoogte))
      herstart()
    }

    const maatObserver = new ResizeObserver(pasMaatAan)
    maatObserver.observe(canvas)
    const beeldObserver = new IntersectionObserver(([entry]) => {
      inBeeld = entry.isIntersecting
      herstart()
    })
    beeldObserver.observe(canvas)
    minderBeweging.addEventListener("change", herstart)

    return () => {
      cancelAnimationFrame(frame)
      maatObserver.disconnect()
      beeldObserver.disconnect()
      minderBeweging.removeEventListener("change", herstart)
    }
  }, [])

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
}
