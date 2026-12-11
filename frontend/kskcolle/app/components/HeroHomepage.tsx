"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { format } from "date-fns"
import { nl } from "date-fns/locale"
import { ArrowRight, Calendar, ChevronLeft, ChevronRight, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getRecentArticles } from "../api/index"
import { Article, articleThumbnailUrl } from "../../data/article"
import NextGameCard from "./NextGameCard"
import UitstappenCard from "./UitstappenCard"

const textPreview = (content: string, maxLength = 160) => {
  const cleaned = content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
  return cleaned.length <= maxLength ? cleaned : `${cleaned.substring(0, maxLength).trim()}…`
}

/**
 * Homepage: hero met de clubfoto, daaronder de newsfeed met rechts een zijkolom
 * (je volgende partij en de aankomende uitstappen, enkel als er iets te tonen is).
 * Hero en newsfeed vullen samen precies het eerste scherm: de foto neemt de vrije ruimte,
 * zodat er bij het laden niets van de volgende secties onder de newsfeed piept.
 */
const HeroHomepage = () => {
  const [articles, setArticles] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getRecentArticles(12)
      .then(setArticles)
      .catch((error: unknown) => console.error("Error fetching recent articles:", error))
      .finally(() => setLoading(false))
  }, [])

  // Afstand tot de bovenkant (hoogte van de menubalk), zodat hero + newsfeed exact het scherm vullen
  const topRef = useRef<HTMLDivElement>(null)
  const [navHeight, setNavHeight] = useState(56)
  useEffect(() => {
    const update = () => {
      const el = topRef.current
      if (el) setNavHeight(el.getBoundingClientRect().top + window.scrollY)
    }
    update()
    // De menubalk wordt soms pas na deze component getekend (of verandert van hoogte, bv. na
    // inloggen): bij elke wijziging in de pagina boven de hero opnieuw meten. De body groeit
    // wanneer de menubalk verschijnt, dus die observeren vangt ook een later toegevoegde nav.
    const observer = new ResizeObserver(update)
    observer.observe(document.body)
    document.querySelectorAll("nav, header").forEach((el) => observer.observe(el))
    window.addEventListener("resize", update)
    window.addEventListener("load", update)
    const raf = requestAnimationFrame(update)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", update)
      window.removeEventListener("load", update)
    }
  }, [])

  return (
    <div ref={topRef} className="flex flex-col" style={{ minHeight: `calc(100svh - ${navHeight}px)` }}>
      {/* Startscherm: clubfoto met welkomtekst; groeit tot de newsfeed onderaan het scherm staat */}
      <section className="relative flex min-h-[300px] flex-1 flex-col overflow-hidden text-white">
        <div
          className="absolute inset-0 transform-gpu bg-cover bg-[center_65%] bg-no-repeat"
          style={{ backgroundImage: "url('/images/Clubfoto.jpg')", transform: "translateZ(0)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/45 to-black/70" />

        <div className="container relative z-10 mx-auto flex flex-1 flex-col items-center justify-center px-4 py-8 text-center">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight drop-shadow-2xl sm:text-5xl lg:text-6xl">
            Welkom bij
            <span
              className="mt-1 block font-black text-mainAccent"
              style={{ textShadow: "3px 3px 6px rgba(0,0,0,0.9), 0 0 30px rgba(0,0,0,0.8)" }}
            >
              KSK Colle
            </span>
          </h1>
          <p className="mt-3 text-lg font-medium text-white drop-shadow-lg sm:text-xl">
            De gezelligste schaakclub van het Waasland!
          </p>
          <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="#contact">
              <Button variant="accent" size="lg" className="rounded-xl px-6 font-semibold" data-cy="contact">
                Contact
                <ChevronRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/about">
              <Button
                variant="outline"
                size="lg"
                className="rounded-xl border-2 border-white/60 bg-black/40 px-6 font-semibold text-white hover:border-mainAccent hover:bg-mainAccent hover:text-white"
                data-cy="about"
              >
                Over ons
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Newsfeed links, zijkolom rechts (op gsm eronder). Een lege zijkolom verdwijnt volledig. */}
      <section className="bg-surface py-6 lg:py-8">
        <div className="container mx-auto flex flex-col gap-6 px-4 lg:flex-row lg:items-start lg:gap-8">
          <div className="min-w-0 flex-1">
            {loading ? (
              <div className="h-[340px]" aria-hidden />
            ) : articles.length > 0 ? (
              <Newsfeed articles={articles} />
            ) : (
              <p className="text-sm text-neutral-500">Nog geen artikels.</p>
            )}
          </div>
          <aside className="space-y-3 empty:hidden lg:w-[320px] lg:shrink-0 lg:pt-11">
            <NextGameCard />
            <UitstappenCard />
          </aside>
        </div>
      </section>
    </div>
  )
}

/** Horizontaal schuivende rij artikelkaarten (vegen op gsm, pijltjes op desktop). */
function Newsfeed({ articles }: { articles: Article[] }) {
  const rowRef = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const updateArrows = () => {
    const el = rowRef.current
    if (!el) return
    setCanPrev(el.scrollLeft > 4)
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }

  useEffect(() => {
    updateArrows()
    window.addEventListener("resize", updateArrows)
    return () => window.removeEventListener("resize", updateArrows)
  }, [articles])

  const scrollBy = (dir: 1 | -1) => {
    const el = rowRef.current
    if (!el) return
    const card = el.querySelector<HTMLElement>("[data-card]")
    const step = card ? card.offsetWidth + 12 : el.clientWidth * 0.8
    el.scrollBy({ left: dir * step, behavior: "smooth" })
  }

  const arrow = "h-8 w-8 rounded-full border border-neutral-200 bg-surface text-textColor hover:bg-neutral-100 hover:text-mainAccent disabled:opacity-30"

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-textColor">Newsfeed</h2>
        <div className="flex items-center gap-1.5">
          <Button size="icon" variant="ghost" className={`hidden sm:inline-flex ${arrow}`} onClick={() => scrollBy(-1)} disabled={!canPrev} aria-label="Vorige artikels">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className={`hidden sm:inline-flex ${arrow}`} onClick={() => scrollBy(1)} disabled={!canNext} aria-label="Volgende artikels">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Link href="/articles">
            <Button
              variant="outline"
              size="sm"
              className="h-8 border-neutral-200 bg-surface text-textColor hover:border-mainAccent/50 hover:bg-neutral-100 hover:text-mainAccent"
            >
              Alle artikels
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      <div
        ref={rowRef}
        onScroll={updateArrows}
        // Rand zacht laten uitlopen waar er nog kaarten volgen
        style={{
          maskImage: canNext ? "linear-gradient(to right, black calc(100% - 48px), transparent)" : undefined,
          WebkitMaskImage: canNext ? "linear-gradient(to right, black calc(100% - 48px), transparent)" : undefined,
        }}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {articles.map((article) => (
          <ArticleCard key={article.article_id} article={article} />
        ))}
      </div>
    </section>
  )
}

function ArticleCard({ article }: { article: Article }) {
  const thumb = articleThumbnailUrl(article)
  const date = article.published_at ?? article.created_at
  return (
    <Link
      data-card
      href={`/articles/${article.article_id}`}
      className="group flex w-[72%] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-neutral-200 bg-surface shadow-sm transition-colors hover:border-mainAccent/60 hover:shadow-md sm:w-[210px]"
    >
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-neutral-100">
        {thumb ? (
          <Image
            src={thumb}
            alt={article.title}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 72vw, 210px"
            unoptimized
          />
        ) : (
          <Image src="/images/logo.png" alt="" fill className="object-contain p-8 opacity-40" sizes="210px" unoptimized />
        )}
      </div>
      <div className="flex flex-1 flex-col p-3">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-textColor transition-colors group-hover:text-mainAccent">
          {article.title}
        </h3>
        <p className="mt-1 line-clamp-3 text-xs text-neutral-600">{article.excerpt || textPreview(article.content)}</p>
        <div className="mt-auto flex items-center gap-2.5 pt-2 text-[11px] text-neutral-500">
          <span className="flex min-w-0 items-center gap-1">
            <User className="h-3 w-3 shrink-0" />
            <span className="truncate">
              {article.author.voornaam} {article.author.achternaam}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <Calendar className="h-3 w-3" />
            {format(new Date(date), "d MMM", { locale: nl })}
          </span>
        </div>
      </div>
    </Link>
  )
}

export default HeroHomepage
