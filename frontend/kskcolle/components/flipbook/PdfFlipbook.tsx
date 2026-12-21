"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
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
  title: string
  subtitle?: string
  onClose: () => void
}

type Layout = { pageW: number; pageH: number; spread: boolean }

const ZOOM_LEVELS = [1, 1.5, 2, 3]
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

export default function PdfFlipbook({ url, downloadUrl, title, subtitle, onClose }: PdfFlipbookProps) {
  const rootRef = useRef<HTMLDivElement>(null)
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
  const [zoom, setZoom] = useState(1)
  const [fullscreen, setFullscreen] = useState(false)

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

  // ---- Achtergrond niet laten scrollen + toetsenbord ----
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  // ---- Afmetingen bepalen (en opnieuw bij venstergrootte) ----
  const measure = useCallback(() => {
    const stage = stageRef.current
    if (!stage || !numPages) return
    const rect = stage.getBoundingClientRect()
    const next = computeLayout(rect.width - 16, rect.height - 16, aspect, numPages)
    const prev = layoutRef.current
    if (prev && prev.pageW === next.pageW && prev.pageH === next.pageH && prev.spread === next.spread) return
    layoutRef.current = next
    setLayout(next)
  }, [aspect, numPages])

  useLayoutEffect(() => {
    measure()
  }, [measure, fullscreen])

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

  const toggleFullscreen = useCallback(() => {
    const el = rootRef.current
    if (!el) return
    if (document.fullscreenElement) document.exitFullscreen?.()
    else el.requestFullscreen?.().catch(() => {})
  }, [])

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener("fullscreenchange", onChange)
    return () => document.removeEventListener("fullscreenchange", onChange)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== "range") return
      if (e.key === "Escape") {
        if (zoom > 1) setZoom(1)
        else if (!document.fullscreenElement) onClose()
      } else if (zoom === 1 && (e.key === "ArrowRight" || e.key === "PageDown")) {
        e.preventDefault()
        next()
      } else if (zoom === 1 && (e.key === "ArrowLeft" || e.key === "PageUp")) {
        e.preventDefault()
        prev()
      } else if (zoom === 1 && e.key === "Home") goTo(0)
      else if (zoom === 1 && e.key === "End") goTo(numPages - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [zoom, next, prev, goTo, onClose, numPages])

  // Zichtbare pagina's (voor paginanummer en zoom)
  const spread = layout?.spread ?? false
  const visible: number[] =
    spread && current > 0 && current + 1 < numPages ? [current, current + 1] : [current]
  const pageLabel = numPages
    ? `${visible.map((i) => i + 1).join("–")} / ${numPages}`
    : ""
  const atStart = current <= 0
  const bookShift =
    !layout?.spread ? 0 : current === 0 ? -layout.pageW / 2 : visible.length === 1 ? layout.pageW / 2 : 0
  const atEnd = visible[visible.length - 1] >= numPages - 1

  const zoomIndex = ZOOM_LEVELS.indexOf(zoom)

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[100] flex flex-col bg-neutral-900 text-white"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Bovenbalk */}
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2 md:px-4">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold md:text-base">{title}</div>
          {subtitle && <div className="truncate text-xs text-white/60">{subtitle}</div>}
        </div>
        <ToolbarButton
          label="Uitzoomen"
          onClick={() => setZoom(ZOOM_LEVELS[Math.max(0, zoomIndex - 1)])}
          disabled={status !== "ready" || zoomIndex <= 0}
        >
          <ZoomOut size={18} />
        </ToolbarButton>
        <ToolbarButton
          label="Inzoomen"
          onClick={() => setZoom(ZOOM_LEVELS[Math.min(ZOOM_LEVELS.length - 1, zoomIndex + 1)])}
          disabled={status !== "ready" || zoomIndex >= ZOOM_LEVELS.length - 1}
        >
          <ZoomIn size={18} />
        </ToolbarButton>
        <ToolbarButton label={fullscreen ? "Volledig scherm sluiten" : "Volledig scherm"} onClick={toggleFullscreen} className="hidden sm:inline-flex">
          {fullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </ToolbarButton>
        {downloadUrl && (
          <a
            href={downloadUrl}
            download
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-white/80 transition hover:bg-white/10 hover:text-white"
            title="Download PDF"
            aria-label="Download PDF"
          >
            <Download size={18} />
          </a>
        )}
        <ToolbarButton label="Sluiten" onClick={onClose}>
          <X size={20} />
        </ToolbarButton>
      </div>

      {/* Boek */}
      <div ref={stageRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-2">
        {status === "loading" && (
          <div className="flex flex-col items-center gap-3 text-white/70">
            <Loader2 className="animate-spin" size={32} />
            <span className="text-sm">Document laden…</span>
          </div>
        )}
        {status === "error" && (
          <div className="max-w-sm text-center text-white/80">
            <p className="mb-3">Dit document kon niet geladen worden.</p>
            {downloadUrl && (
              <a href={downloadUrl} className="underline hover:text-white">
                Download de PDF
              </a>
            )}
          </div>
        )}
        {status === "ready" && layout && (
          <div
            ref={hostRef}
            className="relative drop-shadow-2xl"
            style={{
              width: layout.spread ? layout.pageW * 2 : layout.pageW,
              height: layout.pageH,
              visibility: zoom > 1 ? "hidden" : "visible",
              // Gesloten boek (voor- of achterkant alleen) netjes in het midden zetten
              transform: `translateX(${bookShift}px)`,
              transition: "transform 0.5s ease",
            }}
          />
        )}

        {status === "ready" && zoom === 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              disabled={atStart}
              aria-label="Vorige pagina"
              className="absolute left-1 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white transition hover:bg-black/70 disabled:opacity-0 sm:block md:left-3"
            >
              <ChevronLeft size={28} />
            </button>
            <button
              type="button"
              onClick={next}
              disabled={atEnd}
              aria-label="Volgende pagina"
              className="absolute right-1 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white transition hover:bg-black/70 disabled:opacity-0 sm:block md:right-3"
            >
              <ChevronRight size={28} />
            </button>
          </>
        )}

        {status === "ready" && zoom > 1 && layout && pdfRef.current && (
          <ZoomView pdf={pdfRef.current} pages={visible} width={layout.pageW * zoom} />
        )}
      </div>

      {/* Onderbalk */}
      {status === "ready" && (
        <div className="flex items-center gap-3 border-t border-white/10 px-3 py-2 md:px-4">
          <ToolbarButton label="Vorige pagina" onClick={zoom > 1 ? () => goTo(Math.max(0, current - (spread ? 2 : 1))) : prev} disabled={atStart}>
            <ChevronLeft size={20} />
          </ToolbarButton>
          <input
            type="range"
            min={0}
            max={Math.max(0, numPages - 1)}
            value={current}
            onChange={(e) => goTo(Number(e.target.value))}
            className="h-1 flex-1 cursor-pointer accent-white"
            aria-label="Ga naar pagina"
          />
          <ToolbarButton label="Volgende pagina" onClick={zoom > 1 ? () => goTo(Math.min(numPages - 1, current + (spread && current > 0 ? 2 : 1))) : next} disabled={atEnd}>
            <ChevronRight size={20} />
          </ToolbarButton>
          <span className="min-w-[4.5rem] text-right text-sm tabular-nums text-white/80">{pageLabel}</span>
        </div>
      )}
    </div>
  )
}

function ToolbarButton({
  label,
  onClick,
  disabled,
  className = "",
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-white/80 transition hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-30 ${className}`}
    >
      {children}
    </button>
  )
}

/** Ingezoomde weergave: de zichtbare pagina('s) scherp gerenderd, met scrollen om te verschuiven */
function ZoomView({ pdf, pages, width }: { pdf: PDFDocumentProxy; pages: number[]; width: number }) {
  const [urls, setUrls] = useState<(string | null)[]>([])
  const key = pages.join(",")

  useEffect(() => {
    let cancelled = false
    const made: string[] = []
    setUrls([])
    ;(async () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const target = Math.min(3200, Math.ceil(width * dpr))
      const result: (string | null)[] = []
      for (const index of key.split(",").map(Number)) {
        const u = await renderPageToUrl(pdf, index + 1, target).catch(() => null)
        if (u) made.push(u)
        if (cancelled) break
        result.push(u)
        setUrls([...result])
      }
    })()
    return () => {
      cancelled = true
      made.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [pdf, key, width])

  return (
    <div className="absolute inset-0 overflow-auto">
      <div className="flex min-h-full min-w-max items-start justify-center gap-1 p-4">
        {pages.map((p, i) => (
          <div key={p} className="flex items-center justify-center bg-white" style={{ width }}>
            {urls[i] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={urls[i]!} alt={`Pagina ${p + 1}`} style={{ width }} draggable={false} />
            ) : (
              <div className="flex items-center justify-center text-neutral-400" style={{ width, height: width * 1.41 }}>
                <Loader2 className="animate-spin" size={28} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
