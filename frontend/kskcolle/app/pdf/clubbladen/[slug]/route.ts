import { findClubblad, clubbladTitel } from "@/data/clubbladen"

/**
 * Geeft een clubblad-PDF door vanaf Google Drive, op ons eigen domein.
 *
 * Zo kan de bladerviewer (pdf.js) de PDF lezen zonder CORS-problemen en met
 * Range-verzoeken: alleen de pagina's die je bekijkt worden opgehaald.
 * Alleen bestanden uit data/clubbladen.ts worden doorgegeven.
 */

const DRIVE_DOWNLOAD = "https://drive.usercontent.google.com/download"

const PASS_HEADERS = ["content-length", "content-range", "accept-ranges", "last-modified", "etag"]

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  const blad = findClubblad(slug.replace(/\.pdf$/, ""))
  if (!blad) {
    return new Response("Niet gevonden", { status: 404 })
  }

  const url = `${DRIVE_DOWNLOAD}?id=${encodeURIComponent(blad.driveId)}&export=download&confirm=t`
  const range = request.headers.get("range")

  let upstream: Response
  try {
    upstream = await fetch(url, {
      headers: range ? { Range: range } : {},
      redirect: "follow",
      cache: "no-store",
      signal: request.signal,
    })
  } catch {
    return new Response("Clubblad kon niet opgehaald worden", { status: 502 })
  }

  // Drive antwoordt met een HTML-pagina bij fouten (bv. te veel downloads)
  const type = upstream.headers.get("content-type") || ""
  if (!upstream.ok || type.includes("text/html")) {
    upstream.body?.cancel()
    if (upstream.status === 416) {
      return new Response(null, { status: 416, headers: { "content-range": `bytes */${blad.bytes}` } })
    }
    return new Response("Clubblad kon niet opgehaald worden", { status: 502 })
  }

  const headers = new Headers({
    "content-type": "application/pdf",
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=86400, s-maxage=604800",
  })
  for (const name of PASS_HEADERS) {
    const value = upstream.headers.get(name)
    if (value) headers.set(name, value)
  }

  const download = new URL(request.url).searchParams.has("download")
  const filename = `KSK Colle clubblad - ${clubbladTitel(blad)}${blad.periode ? ` - ${blad.periode}` : ""}.pdf`
    .replace(/[^\w\s.,()-]/g, "")
  headers.set(
    "content-disposition",
    `${download ? "attachment" : "inline"}; filename="${filename}"`,
  )

  return new Response(upstream.body, { status: upstream.status, headers })
}
