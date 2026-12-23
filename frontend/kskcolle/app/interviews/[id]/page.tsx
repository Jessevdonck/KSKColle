import { notFound } from "next/navigation"
import { ArrowLeft, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { interviews } from "@/data/interviews"
import Link from "next/link"
import Image from "next/image"

interface InterviewPageProps {
  params: Promise<{
    id: string
  }>
}

// Opmaak van de HTML in data/interviews.ts: alinea's, foto's met bijschrift en schaakdiagrammen
const INHOUD_STIJL = [
  "max-w-none text-base leading-relaxed sm:text-lg sm:leading-relaxed",
  "[&_p]:mb-4 [&_p:last-child]:mb-0 [&_p.midden]:text-center",
  "[&_sup]:text-[0.7em]",
  "[&_figure]:my-6 [&_figure]:text-center",
  "[&_img]:mx-auto [&_img]:h-auto [&_img]:max-h-[36rem] [&_img]:w-auto [&_img]:max-w-full [&_img]:rounded-lg",
  "[&_img.diagram]:w-72 [&_img.diagram]:rounded-none",
  "[&_figcaption]:mt-2 [&_figcaption]:text-sm [&_figcaption]:text-gray-600",
  // Twee foto's naast elkaar (onder elkaar op gsm)
  "[&_div.paar]:my-6 [&_div.paar]:grid [&_div.paar]:items-end [&_div.paar]:gap-6 sm:[&_div.paar]:grid-cols-2 [&_div.paar_figure]:my-0",
  "[&_figure.paar>div]:grid [&_figure.paar>div]:items-end [&_figure.paar>div]:gap-6 sm:[&_figure.paar>div]:grid-cols-2",
  "[&_blockquote]:my-6 [&_blockquote]:rounded-lg [&_blockquote]:border [&_blockquote]:border-gray-300 [&_blockquote]:p-4",
].join(" ")

export default async function InterviewPage({ params }: InterviewPageProps) {
  const { id } = await params
  const interview = interviews.find((i) => i.id === id)

  if (!interview) {
    notFound()
  }

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="bg-surface shadow-sm border-b">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Link href="/interviews">
            <Button variant="ghost" className="mb-4 -ml-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Terug naar interviews
            </Button>
          </Link>

          <div className="flex flex-col md:flex-row gap-6 items-start">
            <div className="relative w-32 h-32 rounded-lg overflow-hidden flex-shrink-0">
              <Image
                src={interview.imageUrl || "/placeholder.svg"}
                alt={interview.name}
                fill
                className="object-cover"
              />
            </div>

            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">{interview.title}</h1>

              <div className="flex items-center gap-4 text-sm text-gray-600">
                <div className="flex items-center gap-1">
                  <User className="h-4 w-4" />
                  {interview.author}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Card className="shadow-md border-neutral-200">
          <CardContent className="p-6">
            <div
              className={INHOUD_STIJL}
              dangerouslySetInnerHTML={{ __html: interview.content }}
            />
          </CardContent>
        </Card>
      </main>
    </div>
  )
}

export async function generateStaticParams() {
  return interviews.map((interview) => ({
    id: interview.id,
  }))
}

export async function generateMetadata({ params }: InterviewPageProps) {
  const { id } = await params
  const interview = interviews.find((i) => i.id === id)

  if (!interview) {
    return {
      title: "Interview niet gevonden",
    }
  }

  return {
    title: `${interview.title} | KSK Colle Sint-Niklaas`,
    description: interview.excerpt,
  }
}
