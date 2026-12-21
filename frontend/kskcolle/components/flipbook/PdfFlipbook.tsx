"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react"
import type { PDFDocumentProxy } from "pdfjs-dist"
import type { PageFlip } from "page-flip/dist/js/page-flip.module.js"
import "./flipbook.css"

/**
 * Bladerbare weergave van een PDF, zoals een tijdschrift: pagina's draaien om
 * met een animatie (page-flip), en worden pas gerenderd (pdf.js) wanneer je ze
 * bijna bekijkt. Grote scans laden zo vlot: pdf.js haalt via Range-verzoeken
 * alleen de stukken van de PDF op die het nodig heeft.
 */

interface PdfFlipbookProps {
  /** Adres van de PDF (zelfde domein, met ondersteuning voor Range-verzoeken) */
  url: string
  downloadUrl?: string
  /** Toegankelijke naam van de viewer */
  title: string
  className?: string
}

type Layout = { pageW: number; pageH: number; spread: boolean }

/** Hoeveel pagina's rond de huidige pagina we vooraf renderen */
const PRELOAD_AHEAD = 4
const PRELOAD_BEHIND = 2

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null
function loadPdfjs() {
  if (!pdfjsPromise) {
    // De "legacy"-build werkt ook op oudere tablets en Safari-versies
    pdfjsPromise = import("pdfjs-dist/legacy/build/pdf.mjs").then((mod) => {
      const pdfjs = mod as unknown as typeof import("pdfjs-dist")
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString()
      return pdfjs
    })
  }
  return pdfjsPromise
}

function computeLayout(availW: number, availH: number, aspect: number, numPages: number): Layout {
  const hSpread = Math.min(availH, availW / (2 * aspect))
  const hSingle = Math.min(availH, availW / aspect)
  // Twee pagina's naast elkaar zodra die niet veel kleiner worden dan één pagina alleen
  const spread = numPages > 1 && availW >= 640 && hSpread >= hSingle * 0.8
  const pageH = Math.max(120, Math.floor(spread ? hSpread : hSingle))
  return { pageW: Math.floor(pageH * aspect), pageH, spread }
}

async function renderPageToUrl(pdf: PDFDocumentProxy, pageNumber: number, targetWidth: number) {
  const page = await pdf.getPage(pageNumber)
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: targetWidth / base.width })
  const canvas = document.createElement("canvas")
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  const ctx = canvas.getContext("2d")!
  await page.render({ canvas, canvasContext: ctx, viewport }).promise
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88))
  canvas.width = canvas.height = 0
  return blob ? URL.createObjectURL(blob) : null
}

export default function PdfFlipbook({ url, downloadUrl, title, className = "" }: PdfFlipbookProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)

  const pdfRef = useRef<PDFDocumentProxy | null>(null)
  const flipRef = useRef<PageFlip | null>(null)
  const pageElsRef = useRef<HTMLElement[]>([])
  const currentRef = useRef(0)
  /** Gerenderde pagina's: index -> { url, breedte in pixels } */
  const cacheRef = useRef(new Map<number, { url: string; width: number }>())
  const queueRef = useRef<number[]>([])
  const busyRef = useRef(false)
  const layoutRef = useRef<Layout | null>(null)

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [numPages, setNumPages] = useState(0)
  const [aspect, setAspect] = useState(0.707)
  const [layout, setLayout] = useState<Layout | null>(null)
  const [current, setCurrent] = useState(0)

  // ---- PDF laden ----
  useEffect(() => {
    let cancelled = false
    let doc: PDFDocumentProxy | null = null
    const cache = cacheRef.current
    ;(async () => {
      try {
        const pdfjs = await loadPdfjs()
        const task = pdfjs.getDocument({
          url,
          // Volledige PDF op de achtergrond binnenhalen (streaming), en via
          // Range-verzoeken eerst de stukken die de eerste pagina's nodig hebben
          rangeChunkSize: 1024 * 1024,
        })
        doc = await task.promise
        if (cancelled) {
          doc.destroy()
          return
        }
        const first = await doc.getPage(1)
        const vp = first.getViewport({ scale: 1 })
        pdfRef.current = doc
        setAspect(vp.width / vp.height)
        setNumPages(doc.numPages)
        setStatus("ready")
      } catch (err) {
        console.error("PDF kon niet geladen worden", err)
        if (!cancelled) setStatus("error")
      }
    })()
    return () => {
      cancelled = true
      queueRef.current = []
      doc?.destroy()
      pdfRef.current = null
      cache.forEach((v) => URL.revokeObjectURL(v.url))
      cache.clear()
    }
  }, [url])

  // ---- Afmetingen bepalen (en opnieuw bij venstergrootte) ----
  const measure = useCallback(() => {
    const stage = stageRef.current
    if (!stage || !numPages) return
    const rect = stage.getBoundingClientRect()
    const next = computeLayout(rect.width - (rect.width >= 640 ? 112 : 0), rect.height, aspect, numPages)
    const prev = layoutRef.current
    if (prev && prev.pageW === next.pageW && prev.pageH === next.pageH && prev.spread === next.spread) return
    layoutRef.current = next
    setLayout(next)
  }, [aspect, numPages])

  useLayoutEffect(() => {
    measure()
  }, [measure])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const onResize = () => {
      clearTimeout(timer)
      timer = setTimeout(measure, 150)
    }
    window.addEventListener("resize", onResize)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("resize", onResize)
    }
  }, [measure])

  // ---- Renderen van pagina's ----
  const applyToPage = useCallback((index: number) => {
    const el = pageElsRef.current[index]
    const cached = cacheRef.current.get(index)
    if (!el || !cached) return
    const img = el.querySelector("img")
    if (img && img.src !== cached.url) img.src = cached.url
    el.dataset.loaded = "true"
  }, [])

  const pump = useCallback(async () => {
    if (busyRef.current) return
    busyRef.current = true
    try {
      while (queueRef.current.length) {
        const index = queueRef.current.shift()!
        const pdf = pdfRef.current
        const lay = layoutRef.current
        if (!pdf || !lay) break
        const wanted = Math.min(1800, Math.ceil(lay.pageW * Math.min(window.devicePixelRatio || 1, 2)))
        const cached = cacheRef.current.get(index)
        if (cached && cached.width >= wanted * 0.9) {
          applyToPage(index)
          continue
        }
        try {
          const objectUrl = await renderPageToUrl(pdf, index + 1, wanted)
          if (pdfRef.current !== pdf) break
          if (objectUrl) {
            if (cached) URL.revokeObjectURL(cached.url)
            cacheRef.current.set(index, { url: objectUrl, width: wanted })
            applyToPage(index)
          }
        } catch (err) {
          console.warn(`Pagina ${index + 1} kon niet gerenderd worden`, err)
        }
      }
    } finally {
      busyRef.current = false
    }
  }, [applyToPage])

  const schedule = useCallback(
    (center: number) => {
      const n = pdfRef.current?.numPages ?? 0
      const order: number[] = [center, center + 1]
      for (let d = 2; d <= PRELOAD_AHEAD + 1; d++) order.push(center + d)
      for (let d = 1; d <= PRELOAD_BEHIND; d++) order.push(center - d)
      queueRef.current = order.filter((i, k, arr) => i >= 0 && i < n && arr.indexOf(i) === k)
      pump()
    },
    [pump],
  )

  // ---- Boek opbouwen (opnieuw bij andere afmetingen) ----
  useEffect(() => {
    const host = hostRef.current
    if (status !== "ready" || !layout || !host) return
    let disposed = false
    let flip: PageFlip | null = null

    ;(async () => {
      const { PageFlip } = await import("page-flip/dist/js/page-flip.module.js")
      if (disposed) return

      const book = document.createElement("div")
      host.appendChild(book)

      const pages: HTMLElement[] = []
      for (let i = 0; i < numPages; i++) {
        const page = document.createElement("div")
        page.className = "flipbook-page"
        page.dataset.loaded = "false"
        if (i === 0 || i === numPages - 1) page.dataset.density = "hard"
        const img = document.createElement("img")
        img.alt = `Pagina ${i + 1}`
        img.draggable = false
        page.appendChild(img)
        pages.push(page)
      }
      pageElsRef.current = pages

      flip = new PageFlip(book, {
        width: layout.pageW,
        height: layout.pageH,
        size: "fixed",
        maxWidth: layout.pageW,
        autoSize: true,
        usePortrait: true,
        showCover: true,
        startPage: Math.min(currentRef.current, numPages - 1),
        flippingTime: 700,
        maxShadowOpacity: 0.35,
        mobileScrollSupport: false,
        showPageCorners: true,
      })
      flip.loadFromHTML(pages)
      flip.on("flip", (e) => {
        const index = Number(e.data)
        currentRef.current = index
        setCurrent(index)
        schedule(index)
      })
      flipRef.current = flip

      const start = flip.getCurrentPageIndex()
      currentRef.current = start
      setCurrent(start)
      pages.forEach((_, i) => applyToPage(i))
      schedule(start)
    })()

    return () => {
      disposed = true
      try {
        flip?.destroy()
      } catch {
        /* al opgeruimd */
      }
      flipRef.current = null
      host.innerHTML = ""
    }
  }, [status, layout, numPages, schedule, applyToPage])

  // ---- Bediening ----
  const next = useCallback(() => flipRef.current?.flipNext(), [])
  const prev = useCallback(() => flipRef.current?.flipPrev(), [])
  const goTo = useCallback(
    (index: number) => {
      const flip = flipRef.current
      if (!flip) return
      flip.turnToPage(index)
      const real = flip.getCurrentPageIndex()
      currentRef.current = real
      setCurrent(real)
      schedule(real)
    },
    [schedule],
  )


  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault()
        next()
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault()
        prev()
      } else if (e.key === "Home") goTo(0)
      else if (e.key === "End") goTo(numPages - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [next, prev, goTo, numPages])

  const spread = layout?.spread ?? false
  const visible: number[] =
    spread && current > 0 && current + 1 < numPages ? [current, current + 1] : [current]
  const atStart = current <= 0
  const atEnd = visible[visible.length - 1] >= numPages - 1
  // Gesloten boek (voor- of achterkant alleen) netjes in het midden zetten
  const bookShift =
    !layout?.spread ? 0 : current === 0 ? -layout.pageW / 2 : visible.length === 1 ? layout.pageW / 2 : 0

  return (
    <div
      ref={stageRef}
      className={`relative flex items-center justify-center ${className}`}
      role="region"
      aria-label={title}
    >
      {status === "loading" && (
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="animate-spin" size={32} />
          <span className="text-sm">Document laden…</span>
        </div>
      )}
      {status === "error" && (
        <div className="max-w-sm text-center text-muted-foreground">
          <p className="mb-3">Dit document kon niet geladen worden.</p>
          {downloadUrl && (
            <a href={downloadUrl} className="text-mainAccent underline">
              Download de PDF
            </a>
          )}
        </div>
      )}
      {status === "ready" && layout && (
        <div
          ref={hostRef}
          className="relative drop-shadow-xl"
          style={{
            width: layout.spread ? layout.pageW * 2 : layout.pageW,
            height: layout.pageH,
            transform: `translateX(${bookShift}px)`,
            transition: "transform 0.5s ease",
          }}
        />
      )}

      {status === "ready" && (
        <>
          <button
            type="button"
            onClick={prev}
            disabled={atStart}
            aria-label="Vorige pagina"
            className="absolute left-0 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/35 p-2 text-white transition hover:bg-black/60 disabled:opacity-0 sm:block"
          >
            <ChevronLeft size={26} />
          </button>
          <button
            type="button"
            onClick={next}
            disabled={atEnd}
            aria-label="Volgende pagina"
            className="absolute right-0 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/35 p-2 text-white transition hover:bg-black/60 disabled:opacity-0 sm:block"
          >
            <ChevronRight size={26} />
          </button>
        </>
      )}
    </div>
  )
}
