"use client"

import { useCallback, useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { Download, FileText, Loader2 } from "lucide-react"
import { PageHeader, PageShell } from "@/components/ui/page"
import { clubbladen, clubbladTitel, type Clubblad } from "@/data/clubbladen"
import DocumentPicker, { type PickerItem } from "./DocumentPicker"

// pdf.js en page-flip enkel in de browser laden
const PdfFlipbook = dynamic(() => import("@/components/flipbook/PdfFlipbook"), {
  ssr: false,
  loading: () => (
    <div className="keep-light flex h-full items-center justify-center rounded-lg bg-neutral-900 text-white/70">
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
      <PageHeader
        icon={FileText}
        title="Historische documenten"
        subtitle="De geschiedenis van KSK Colle Sint-Niklaas in documenten, jubileumboeken, archiefstukken en clubbladen"
      />

      <section className="overflow-hidden rounded-lg border border-border/50 bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 md:px-4">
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
        <div className="h-[calc(100svh-13rem)] min-h-[420px] px-2 pb-2 md:px-3 md:pb-3">
          <PdfFlipbook key={doc.slug} url={doc.pdfUrl} downloadUrl={doc.downloadUrl} title={doc.title} className="h-full" />
        </div>
      </section>
    </PageShell>
  )
}
