"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { BookOpen, Download, FileText, Newspaper } from "lucide-react"
import { PageHeader, PageShell, Panel } from "@/components/ui/page"
import { clubbladen, clubbladTitel, type Clubblad } from "@/data/clubbladen"

// pdf.js en page-flip pas laden wanneer iemand een document opent
const PdfFlipbook = dynamic(() => import("@/components/flipbook/PdfFlipbook"), { ssr: false })

interface ArchiefDocument {
  slug: string
  title: string
  subtitle?: string
  description?: string
  pdfUrl: string
  downloadUrl: string
  cover: string
  pages: number
}

const uitgelicht: ArchiefDocument[] = [
  {
    slug: "jubileumboek-1994",
    title: "Jubileumboek 1994",
    subtitle: "25 jaar KSK Colle Sint-Niklaas",
    description: "Jubileumboek ter gelegenheid van het 25-jarig bestaan van KSK Colle Sint-Niklaas.",
    pdfUrl: "/pdf/Julileumboek1994.pdf",
    downloadUrl: "/pdf/Julileumboek1994.pdf",
    cover: "/images/archief/jubileumboek-1994.jpg",
    pages: 72,
  },
  {
    slug: "historische-documenten",
    title: "Historische documenten",
    subtitle: "Archiefstukken",
    description: "Verzameling van historische documenten en archiefstukken van KSK Colle Sint-Niklaas.",
    pdfUrl: "/pdf/HistorischeDocumenten.pdf",
    downloadUrl: "/pdf/HistorischeDocumenten.pdf",
    cover: "/images/archief/historische-documenten.jpg",
    pages: 82,
  },
]

function clubbladDocument(c: Clubblad): ArchiefDocument {
  return {
    slug: c.slug,
    title: `Clubblad ${clubbladTitel(c)}`,
    subtitle: c.periode ?? (c.jaar ? String(c.jaar) : undefined),
    pdfUrl: `/pdf/clubbladen/${c.slug}`,
    downloadUrl: `/pdf/clubbladen/${c.slug}?download`,
    cover: `/images/archief/${c.slug}.jpg`,
    pages: c.paginas,
  }
}

const alleDocumenten: ArchiefDocument[] = [...uitgelicht, ...clubbladen.map(clubbladDocument)]

/** Clubbladen per jaargang, met de jaartallen die we kennen */
function groepeerPerJaargang(lijst: Clubblad[]) {
  const groepen = new Map<string, Clubblad[]>()
  for (const c of lijst) {
    const key = `${c.jaargang}${c.bis ? "-bis" : ""}`
    if (!groepen.has(key)) groepen.set(key, [])
    groepen.get(key)!.push(c)
  }
  return [...groepen.values()].map((items) => {
    const jaren = items.map((c) => c.jaar).filter((j): j is number => j != null)
    const van = jaren.length ? Math.min(...jaren) : null
    const tot = jaren.length ? Math.max(...jaren) : null
    const jaartal = van == null ? null : van === tot ? String(van) : `${van}–${tot}`
    const eerste = items[0]
    return {
      key: `${eerste.jaargang}${eerste.bis ? "-bis" : ""}`,
      titel: `Jaargang ${eerste.jaargang}${eerste.bis ? " bis" : ""}`,
      jaartal,
      items,
    }
  })
}

function readDocParam(): string | null {
  if (typeof window === "undefined") return null
  return new URLSearchParams(window.location.search).get("doc")
}

export default function HistorischeDocumentenPage() {
  const [openSlug, setOpenSlug] = useState<string | null>(null)
  const groepen = useMemo(() => groepeerPerJaargang(clubbladen), [])
  const open = alleDocumenten.find((d) => d.slug === openSlug) ?? null

  // Een gedeelde link (?doc=...) opent meteen het juiste document; "terug" sluit het
  useEffect(() => {
    setOpenSlug(readDocParam())
    const onPop = () => setOpenSlug(readDocParam())
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  const openDocument = useCallback((slug: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set("doc", slug)
    window.history.pushState({ doc: slug }, "", url)
    setOpenSlug(slug)
  }, [])

  const closeDocument = useCallback(() => {
    if (window.history.state?.doc) {
      window.history.back()
    } else {
      const url = new URL(window.location.href)
      url.searchParams.delete("doc")
      window.history.replaceState(null, "", url)
      setOpenSlug(null)
    }
  }, [])

  const eersteJaar = Math.min(...clubbladen.map((c) => c.jaar ?? 9999))
  const laatsteJaar = Math.max(...clubbladen.map((c) => c.jaar ?? 0))

  return (
    <PageShell>
      <PageHeader
        icon={FileText}
        title="Historische documenten"
        subtitle="De geschiedenis van KSK Colle Sint-Niklaas in jubileumboeken, archiefstukken en clubbladen. Klik op een document om erin te bladeren."
      />

      {/* Uitgelicht */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {uitgelicht.map((doc) => (
          <Panel key={doc.slug} bodyClassName="p-0">
            <div className="flex gap-4 p-4">
              <button
                type="button"
                onClick={() => openDocument(doc.slug)}
                className="group relative w-28 shrink-0 sm:w-32"
                aria-label={`${doc.title} openen`}
              >
                <Cover src={doc.cover} alt={doc.title} />
              </button>
              <div className="flex min-w-0 flex-1 flex-col">
                <h2 className="text-base font-semibold text-gray-900">{doc.title}</h2>
                {doc.subtitle && <p className="text-xs text-muted-foreground">{doc.subtitle}</p>}
                {doc.description && <p className="mt-2 text-sm text-gray-700">{doc.description}</p>}
                <p className="mt-1 text-xs text-muted-foreground">{doc.pages} pagina&apos;s</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-3">
                  <button
                    type="button"
                    onClick={() => openDocument(doc.slug)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-mainAccent px-3 py-1.5 text-sm font-medium text-white transition hover:bg-mainAccentDark"
                  >
                    <BookOpen size={15} />
                    Bladeren
                  </button>
                  <a
                    href={doc.downloadUrl}
                    download
                    className="inline-flex items-center gap-1.5 rounded-md border border-mainAccent px-3 py-1.5 text-sm font-medium text-mainAccent transition hover:bg-mainAccent hover:text-white"
                  >
                    <Download size={15} />
                    Download
                  </a>
                </div>
              </div>
            </div>
          </Panel>
        ))}
      </div>

      {/* Clubbladen */}
      <Panel
        icon={Newspaper}
        title="Clubbladen"
        subtitle={`${clubbladen.length} gescande nummers van ons clubblad, ${eersteJaar}–${laatsteJaar}`}
      >
        <div className="space-y-6">
          {groepen.map((groep) => (
            <section key={groep.key} aria-labelledby={`jaargang-${groep.key}`}>
              <h3 id={`jaargang-${groep.key}`} className="mb-2 flex items-baseline gap-2 border-b border-border/50 pb-1">
                <span className="text-sm font-semibold text-gray-900">{groep.titel}</span>
                {groep.jaartal && <span className="text-xs text-muted-foreground">{groep.jaartal}</span>}
              </h3>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                {groep.items.map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => openDocument(c.slug)}
                    className="group text-left"
                    aria-label={`Clubblad ${clubbladTitel(c)} openen`}
                  >
                    <Cover src={`/images/archief/${c.slug}.jpg`} alt={`Cover clubblad ${clubbladTitel(c)}`} />
                    <div className="mt-1.5 text-xs font-medium text-gray-900">Nr. {c.nummer}</div>
                    <div className="truncate text-[11px] leading-tight text-muted-foreground">
                      {c.periode ?? (c.jaar ? c.jaar : "\u00a0")}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </Panel>

      {open && (
        <PdfFlipbook
          key={open.slug}
          url={open.pdfUrl}
          downloadUrl={open.downloadUrl}
          title={open.title}
          subtitle={open.subtitle}
          onClose={closeDocument}
        />
      )}
    </PageShell>
  )
}

function Cover({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="relative aspect-[320/452] overflow-hidden rounded-sm bg-neutral-100 shadow-md ring-1 ring-black/5 transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/15 to-transparent" />
      <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/25 group-hover:opacity-100">
        <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-gray-900 shadow">
          <BookOpen size={13} />
          Bladeren
        </span>
      </div>
    </div>
  )
}
