"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { format } from "date-fns"
import { nl } from "date-fns/locale"
import { ArrowRight, Calendar, ChevronLeft, ChevronRight, Heart, Puzzle, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getRecentArticles } from "../api/index"
import { Article, articleThumbnailUrl } from "../../data/article"
import NextGameCard from "./NextGameCard"
import UitstappenCard from "./UitstappenCard"
import PlayerLink from "@/app/components/PlayerLink"
import { isFeestperiode } from "@/lib/feestdagen"
import Sneeuw from "./feestdagen/Sneeuw"
import Kerstslinger from "./feestdagen/Kerstslinger"
import Kerstmuts from "./feestdagen/Kerstmuts"
import feest from "./feestdagen/Feestdagen.module.css"

const MAX_ARTIKELS = 4

const textPreview = (content: string, maxLength = 160) => {
  const cleaned = content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
  return cleaned.length <= maxLength ? cleaned : `${cleaned.substring(0, maxLength).trim()}…`
}

/**
 * Homepage: welkom en newsfeed links, rechts een zijkolom met je volgende partij,
 * de puzzel van de dag en de aankomende uitstappen. Rond de feestdagen in kerstsfeer.
 */
const HeroHomepage = ({ feestperiode }: { feestperiode: boolean }) => {
  // De server geeft de beginwaarde (geen verspringende tekst); de browser corrigeert als die pagina al wat ouder is
  const [feestdagen, setFeestdagen] = useState(feestperiode)
  useEffect(() => setFeestdagen(isFeestperiode()), [])

  const [articles, setArticles] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Enkel de 4 recentste artikels, groot getoond; de rest via "Alle artikels"
    getRecentArticles(MAX_ARTIKELS)
      .then(setArticles)
      .catch((error: unknown) => console.error("Error fetching recent articles:", error))
      .finally(() => setLoading(false))
  }, [])

  // Afstand tot de bovenkant (hoogte van de menubalk), zodat de clubfoto precies het hele scherm vult
  const heroRef = useRef<HTMLElement>(null)
  const [navHeight, setNavHeight] = useState(60)
  useEffect(() => {
    const update = () => {
      const hero = heroRef.current
      if (hero) setNavHeight(hero.getBoundingClientRect().top + window.scrollY)
    }
    update()
    // De menubalk kan later verschijnen of van hoogte veranderen: opnieuw meten bij elke wijziging
    const observer = new ResizeObserver(update)
    observer.observe(document.body)
    document.querySelectorAll("nav").forEach((nav) => observer.observe(nav))
    window.addEventListener("resize", update)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [])

  return (
    <div className="text-white">
      {/* Startscherm: clubfoto over het volledige scherm, welkomtekst in het midden van de vrije ruimte */}
      <section ref={heroRef} className="relative flex flex-col overflow-hidden" style={{ minHeight: `calc(100svh - ${navHeight}px)` }}>
        <div
          className="absolute inset-0 transform-gpu bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url('/images/Clubfoto.jpg')", transform: "translateZ(0)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/40 to-black/75" />
        {feestdagen && (
          <>
            <div className="absolute inset-0 bg-[#0d2747]/35" />
            <Sneeuw />
            <Kerstslinger />
          </>
        )}

        <div className={`container relative z-10 mx-auto flex flex-1 flex-col items-center justify-center px-4 pb-6 text-center ${feestdagen ? "pt-[4.5rem]" : "pt-6"}`}>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight drop-shadow-2xl sm:text-5xl [@media(min-height:880px)]:lg:text-6xl">
            Welkom bij
            <span
              className={`relative mx-auto block w-fit font-black text-mainAccent ${feestdagen ? "mt-3" : "mt-1"}`}
              style={{ textShadow: "3px 3px 6px rgba(0,0,0,0.9), 0 0 30px rgba(0,0,0,0.8)" }}
            >
              KSK Colle
              {feestdagen && <Kerstmuts />}
            </span>
          </h1>
          {feestdagen ? (
            <p className="mt-3 text-2xl font-semibold text-white drop-shadow-lg sm:text-3xl">Prettige feestdagen!</p>
          ) : (
            <p className="mt-3 text-lg font-medium text-white drop-shadow-lg sm:text-xl">
              De gezelligste schaakclub van het Waasland!
            </p>
          )}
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

        {/* Onderaan, nog op de foto en meteen in beeld: newsfeed links, zijkolom rechts */}
        <div className="container relative z-10 mx-auto grid items-end gap-6 px-4 pb-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8 lg:pb-8">
          <div className="min-w-0">
            {loading ? null : articles.length > 0 ? <Newsfeed articles={articles} feestdagen={feestdagen} /> : null}
          </div>
          <aside className={`space-y-3 ${feestdagen ? feest.sneeuwranden : ""}`}>
            <NextGameCard />
            <UitstappenCard />
            <PuzzleCard />
          </aside>
        </div>
      </section>
    </div>
  )
}

/** Link naar de puzzel onderaan de pagina (altijd als laatste in de zijkolom). */
function PuzzleCard() {
  return (
    <Link
      href="/#puzzel"
      className="group flex items-center gap-3 rounded-xl border border-white/15 bg-black/40 p-3 text-white shadow-lg backdrop-blur-md transition-colors hover:border-mainAccent/60"
    >
      <span className="rounded-lg bg-mainAccent/20 p-2 transition-colors group-hover:bg-mainAccent/30">
        <Puzzle className="h-6 w-6 text-mainAccent" />
      </span>
      <span className="min-w-0 flex-1 text-sm font-medium text-white/90">Probeer de schaakpuzzel</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-white/50 transition-transform group-hover:translate-x-0.5 group-hover:text-mainAccent" />
    </Link>
  )
}

/** Horizontaal schuivende rij artikelkaarten (vegen op gsm, pijltjes op desktop). */
function Newsfeed({ articles, feestdagen }: { articles: Article[]; feestdagen: boolean }) {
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

  const arrow = "h-8 w-8 rounded-full border border-white/20 bg-black/40 text-white hover:bg-white/15 hover:text-mainAccent disabled:opacity-30"

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-white drop-shadow-lg">Newsfeed</h2>
        <div className="flex items-center gap-1.5">
          {(canPrev || canNext) && (
            <>
              <Button size="icon" variant="ghost" className={`hidden sm:inline-flex ${arrow}`} onClick={() => scrollBy(-1)} disabled={!canPrev} aria-label="Vorige artikels">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" className={`hidden sm:inline-flex ${arrow}`} onClick={() => scrollBy(1)} disabled={!canNext} aria-label="Volgende artikels">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          )}
          <Link href="/articles">
            <Button
              variant="outline"
              size="sm"
              className="h-8 border-white/20 bg-black/40 text-white backdrop-blur-md hover:border-mainAccent/50 hover:bg-white/15 hover:text-mainAccent"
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
          <ArticleCard key={article.article_id} article={article} feestdagen={feestdagen} />
        ))}
      </div>
    </section>
  )
}

function ArticleCard({ article, feestdagen }: { article: Article; feestdagen: boolean }) {
  const thumb = articleThumbnailUrl(article)
  const date = article.published_at ?? article.created_at
  return (
    <Link
      data-card
      href={`/articles/${article.article_id}`}
      className={`group flex w-[80%] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-white/15 bg-black/40 shadow-lg backdrop-blur-md transition-colors hover:border-mainAccent/60 sm:w-[calc((100%-12px)/2)] lg:w-[calc((100%-36px)/4)] ${feestdagen ? feest.sneeuwrand : ""}`}
    >
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-white/5">
        {thumb ? (
          <Image
            src={thumb}
            alt={article.title}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 80vw, (max-width: 1024px) 50vw, 300px"
            unoptimized
          />
        ) : (
          <Image src="/images/logo.png" alt="" fill className="object-contain p-8 opacity-40" sizes="300px" unoptimized />
        )}
        {typeof article.like_count === "number" && (
          <span
            className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur-sm"
            title={`${article.like_count} keer 'vind ik leuk'`}
            aria-label={`${article.like_count} likes`}
          >
            <Heart className={`h-3 w-3 ${article.like_count > 0 ? "fill-mainAccent text-mainAccent" : "text-white/80"}`} />
            <span className="tabular-nums">{article.like_count}</span>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        <h3 className="line-clamp-2 text-base font-semibold leading-snug text-white transition-colors group-hover:text-mainAccent">
          {article.title}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-white/70 [@media(min-height:880px)]:line-clamp-3">{article.excerpt || textPreview(article.content)}</p>
        <div className="mt-auto flex items-center gap-2.5 pt-2.5 text-xs text-white/60">
          <span className="flex min-w-0 items-center gap-1">
            <User className="h-3 w-3 shrink-0" />
            <PlayerLink
              voornaam={article.author.voornaam}
              achternaam={article.author.achternaam}
              className="truncate"
              nested
            />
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
