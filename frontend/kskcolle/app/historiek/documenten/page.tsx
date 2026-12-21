"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { Download, Loader2 } from "lucide-react"
import { PageShell } from "@/components/ui/page"
import { clubbladen, clubbladTitel, laadClubbladen, type Clubblad } from "@/data/clubbladen"
import DocumentPicker, { type PickerItem } from "./DocumentPicker"

// pdf.js en page-flip enkel in de browser laden
const PdfFlipbook = dynamic(() => import("@/components/flipbook/PdfFlipbook"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-muted-foreground">
      <Loader2 className="animate-spin" size={32} />
    </div>
  ),
})

interface ArchiefDocument extends PickerItem {
  pdfUrl: string
  downloadUrl: string
}

// /pdf/* wordt een jaar lang "immutable" gecachet. Verander je een PDF, verhoog dan PDF_VERSIE,
// anders combineert pdf.js stukken uit de oude cache met de nieuwe PDF en blijft hij laden.
const PDF_VERSIE = 2

const historisch: ArchiefDocument[] = [
  {
    slug: "historische-documenten",
    title: "Historische documenten",
    subtitle: "Verzameling van historische documenten en archiefstukken",
    keywords: "archief archiefstukken",
    group: "Historische documenten",
    pdfUrl: `/pdf/HistorischeDocumenten.pdf?v=${PDF_VERSIE}`,
    downloadUrl: `/pdf/HistorischeDocumenten.pdf?v=${PDF_VERSIE}`,
  },
  {
    slug: "jubileumboek-1994",
    title: "Jubileumboek 1994",
    subtitle: "25 jaar KSK Colle Sint-Niklaas",
    keywords: "1994 jubileum",
    group: "Historische documenten",
    pdfUrl: `/pdf/Julileumboek1994.pdf?v=${PDF_VERSIE}`,
    downloadUrl: `/pdf/Julileumboek1994.pdf?v=${PDF_VERSIE}`,
  },
]

function clubbladDocument(c: Clubblad): ArchiefDocument {
  return {
    slug: c.slug,
    title: `Clubblad ${clubbladTitel(c)}`,
    subtitle: c.periode ?? (c.jaar ? String(c.jaar) : undefined),
    keywords: `${c.jaar ?? ""} ${c.naam ?? ""} clubblad nummer`,
    group: "Clubbladen",
    pdfUrl: `/pdf/clubbladen/${c.slug}`,
    downloadUrl: `/pdf/clubbladen/${c.slug}?download`,
  }
}

const standaard = historisch[0].slug

function slugFromUrl(): string {
  return new URLSearchParams(window.location.search).get("doc") || standaard
}

export default function HistorischeDocumentenPage() {
  // Eerst de vaste lijst (meteen beschikbaar), daarna de actuele lijst uit de Drive-map
  const [bladen, setBladen] = useState<Clubblad[]>(clubbladen)
  const [lijstGeladen, setLijstGeladen] = useState(false)
  const [slug, setSlug] = useState(standaard)

  useEffect(() => {
    let actief = true
    laadClubbladen().then((lijst) => {
      if (!actief) return
      setBladen(lijst)
      setLijstGeladen(true)
    })
    return () => {
      actief = false
    }
  }, [])

  const documenten = useMemo(() => [...historisch, ...bladen.map(clubbladDocument)], [bladen])
  const gevonden = documenten.find((d) => d.slug === slug)
  // Een link naar een nieuw blad: even wachten op de actuele lijst i.p.v. iets anders te tonen
  const wachten = !gevonden && !lijstGeladen
  const doc = gevonden ?? documenten[0]

  // Een gedeelde link (?doc=...) opent meteen het juiste document
  useEffect(() => {
    setSlug(slugFromUrl())
    const onPop = () => setSlug(slugFromUrl())
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  const select = useCallback((next: string) => {
    const url = new URL(window.location.href)
    if (next === standaard) url.searchParams.delete("doc")
    else url.searchParams.set("doc", next)
    window.history.pushState(null, "", url)
    setSlug(next)
  }, [])

  return (
    <PageShell>
      <h1 className="sr-only">Historische documenten</h1>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <DocumentPicker items={documenten} value={doc.slug} onChange={select} />
        <a
          href={doc.downloadUrl}
          download
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-mainAccent px-3 py-1.5 text-sm font-medium text-mainAccent transition hover:bg-mainAccent hover:text-white"
        >
          <Download size={15} />
          Download
        </a>
      </div>
      <div className="mt-3 h-[calc(100svh-10rem)] min-h-[420px]">
        {wachten ? (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <Loader2 className="animate-spin" size={32} />
          </div>
        ) : (
          <PdfFlipbook key={doc.slug} url={doc.pdfUrl} downloadUrl={doc.downloadUrl} title={doc.title} className="h-full" />
        )}
      </div>
    </PageShell>
  )
}
