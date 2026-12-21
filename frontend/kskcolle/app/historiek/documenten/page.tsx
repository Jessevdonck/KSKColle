"use client"

import { useCallback, useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { Download, Loader2 } from "lucide-react"
import { PageShell } from "@/components/ui/page"
import { clubbladen, clubbladTitel, type Clubblad } from "@/data/clubbladen"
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

const historisch: ArchiefDocument[] = [
  {
    slug: "historische-documenten",
    title: "Historische documenten",
    subtitle: "Verzameling van historische documenten en archiefstukken",
    keywords: "archief archiefstukken",
    group: "Historische documenten",
    pdfUrl: "/pdf/HistorischeDocumenten.pdf",
    downloadUrl: "/pdf/HistorischeDocumenten.pdf",
  },
  {
    slug: "jubileumboek-1994",
    title: "Jubileumboek 1994",
    subtitle: "25 jaar KSK Colle Sint-Niklaas",
    keywords: "1994 jubileum",
    group: "Historische documenten",
    pdfUrl: "/pdf/Julileumboek1994.pdf",
    downloadUrl: "/pdf/Julileumboek1994.pdf",
  },
]

function clubbladDocument(c: Clubblad): ArchiefDocument {
  return {
    slug: c.slug,
    title: `Clubblad ${clubbladTitel(c)}`,
    subtitle: c.periode ?? (c.jaar ? String(c.jaar) : undefined),
    keywords: `${c.jaar ?? ""} clubblad nummer`,
    group: "Clubbladen",
    pdfUrl: `/pdf/clubbladen/${c.slug}`,
    downloadUrl: `/pdf/clubbladen/${c.slug}?download`,
  }
}

const documenten: ArchiefDocument[] = [...historisch, ...clubbladen.map(clubbladDocument)]
const standaard = documenten[0].slug

function slugFromUrl(): string {
  const slug = new URLSearchParams(window.location.search).get("doc")
  return slug && documenten.some((d) => d.slug === slug) ? slug : standaard
}

export default function HistorischeDocumentenPage() {
  const [slug, setSlug] = useState(standaard)
  const doc = documenten.find((d) => d.slug === slug) ?? documenten[0]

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
        <PdfFlipbook key={doc.slug} url={doc.pdfUrl} downloadUrl={doc.downloadUrl} title={doc.title} className="h-full" />
      </div>
    </PageShell>
  )
}
