"use client"

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Download, Pause, Play, RotateCcw, Share2, X } from "lucide-react"
import { fmtPoints, type Wrapped, type WrappedOpponent, type WrappedTournament } from "@/lib/wrapped"
import { renderShareCard, shortName } from "./shareCard"

type Slide = { key: string; bg: string; duration: number; render: (active: boolean) => ReactNode }

const CATEGORY_EMOJI: Record<WrappedTournament["category"], string> = {
  herfst: "🍂",
  lente: "🌷",
  blitz: "⚡",
  zomer: "☀️",
  jeugd: "🧒",
  overige: "♟️",
}

/** Telt op van 0 naar `target` zodra de slide actief wordt. */
function useCountUp(target: number, active: boolean, ms = 1200) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (!active) {
      setValue(0)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      setValue(target * (1 - Math.pow(1 - t, 3)))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, active, ms])
  return value
}

function CountUp({ to, active, decimals = 0, suffix = "" }: { to: number; active: boolean; decimals?: number; suffix?: string }) {
  const v = useCountUp(to, active)
  return (
    <span className="tabular-nums">
      {decimals ? v.toFixed(decimals).replace(".", ",") : Math.round(v)}
      {suffix}
    </span>
  )
}

/** Laat een element binnenschuiven met een vertraging (in ms) zodra de slide actief is. */
function Reveal({ active, delay = 0, children, className = "" }: { active: boolean; delay?: number; children: ReactNode; className?: string }) {
  return (
    <div
      className={`transition-all duration-700 ease-out ${active ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"} ${className}`}
      style={{ transitionDelay: active ? `${delay}ms` : "0ms" }}
    >
      {children}
    </div>
  )
}

const Kicker = ({ children }: { children: ReactNode }) => (
  <p className="text-sm font-bold uppercase tracking-[0.2em] text-white/70">{children}</p>
)

const rankText = (t: WrappedTournament) =>
  t.rank == null ? (t.finished ? "" : "nog niet afgesloten") : `${t.shared ? "gedeeld " : ""}${t.rank}e${t.players ? ` van ${t.players}` : ""}`

const medal = (rank: number | null) => (rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : null)

function Sparkline({ points, active }: { points: number[]; active: boolean }) {
  if (points.length < 2) return null
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const d = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${(i / (points.length - 1)) * 300},${90 - ((p - min) / span) * 80}`)
    .join(" ")
  return (
    <svg viewBox="-6 0 312 100" className="h-24 w-full max-w-xs overflow-visible">
      <path
        d={d}
        fill="none"
        stroke="white"
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={active ? 0 : 1}
        style={{ transition: "stroke-dashoffset 1.6s ease-out 0.4s" }}
      />
    </svg>
  )
}

function OpponentCard({ label, emoji, o, line, active, delay }: { label: string; emoji: string; o: WrappedOpponent; line: string; active: boolean; delay: number }) {
  return (
    <Reveal active={active} delay={delay}>
      <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4 backdrop-blur">
        <span className="text-4xl">{emoji}</span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-white/60">{label}</p>
          <p className="truncate text-xl font-black">{o.name}</p>
          <p className="text-sm text-white/80">{line}</p>
        </div>
      </div>
    </Reveal>
  )
}

function buildSlides(w: Wrapped, name: string, avatarUrl: string | null, seasonPicker: ReactNode): Slide[] {
  const firstName = name.split(" ")[0]
  const slides: Slide[] = []

  slides.push({
    key: "intro",
    bg: "from-indigo-950 via-violet-900 to-fuchsia-700",
    duration: 5000,
    render: (a) => (
      <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
        <Reveal active={a}>
          <p className="text-6xl">♟️</p>
        </Reveal>
        <Reveal active={a} delay={200}>
          <Kicker>KSK Colle Wrapped</Kicker>
          <h1 className="mt-3 text-5xl font-black leading-none sm:text-6xl">{w.label}</h1>
        </Reveal>
        <Reveal active={a} delay={500} className="flex flex-col items-center gap-3">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="h-24 w-24 rounded-full border-4 border-white/80 object-cover shadow-xl" />
          ) : null}
          <p className="text-2xl font-bold">{name}</p>
          <p className="max-w-xs text-white/80">
            {w.ongoing ? "Je seizoen tot nu toe" : "Herfst, lente, blitz, zomer: dit was jouw seizoen"}
          </p>
        </Reveal>
        <Reveal active={a} delay={800}>{seasonPicker}</Reveal>
      </div>
    ),
  })

  slides.push({
    key: "games",
    bg: "from-fuchsia-700 via-rose-600 to-orange-500",
    duration: 6000,
    render: (a) => (
      <div className="flex h-full flex-col justify-center gap-6">
        <Reveal active={a}>
          <Kicker>Dit seizoen speelde je</Kicker>
        </Reveal>
        <Reveal active={a} delay={150}>
          <p className="text-[7rem] font-black leading-none sm:text-[9rem]">
            <CountUp to={w.totals.games} active={a} />
          </p>
          <p className="text-3xl font-black">partijen</p>
        </Reveal>
        <Reveal active={a} delay={900} className="space-y-2 text-lg font-semibold text-white/90">
          <p>op <b>{w.evenings}</b> verschillende speeldagen</p>
          <p>tegen <b>{w.opponents.unique}</b> verschillende tegenstanders</p>
          {w.busiestMonth && w.busiestMonth.games > 1 && (
            <p>
              In <b>{w.busiestMonth.month}</b> ging je los: <b>{w.busiestMonth.games}</b> partijen
            </p>
          )}
        </Reveal>
      </div>
    ),
  })

  slides.push({
    key: "journey",
    bg: "from-emerald-800 via-teal-700 to-cyan-600",
    duration: 4000 + w.tournaments.length * 900,
    render: (a) => (
      <div className="flex h-full flex-col justify-center gap-5">
        <Reveal active={a}>
          <Kicker>Jouw seizoen, toernooi per toernooi</Kicker>
          <h2 className="mt-2 text-4xl font-black">
            {w.tournaments.length === 1 ? "1 toernooi" : `${w.tournaments.length} toernooien`}
          </h2>
        </Reveal>
        <div className="space-y-3">
          {w.tournaments.map((t, i) => (
            <Reveal key={t.tournamentId} active={a} delay={400 + i * 450}>
              <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3 backdrop-blur">
                <span className="text-3xl">{CATEGORY_EMOJI[t.category]}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-black">{shortName(t)}</p>
                  <p className="text-sm text-white/80">
                    {fmtPoints(t.points)}/{t.games} punten
                    {rankText(t) && <> · {rankText(t)}</>}
                  </p>
                </div>
                {medal(t.rank) && <span className="text-3xl">{medal(t.rank)}</span>}
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    ),
  })

  const whitePct = w.white.games ? Math.round((w.white.points / w.white.games) * 100) : null
  const blackPct = w.black.games ? Math.round((w.black.points / w.black.games) * 100) : null
  slides.push({
    key: "score",
    bg: "from-sky-800 via-blue-700 to-indigo-700",
    duration: 6500,
    render: (a) => (
      <div className="flex h-full flex-col justify-center gap-6">
        <Reveal active={a}>
          <Kicker>Je scoorde</Kicker>
          <p className="text-[6.5rem] font-black leading-none sm:text-[8rem]">
            <CountUp to={w.totals.pct} active={a} suffix="%" />
          </p>
          <p className="text-xl font-semibold text-white/85">{fmtPoints(w.totals.points)} punten uit {w.totals.games} partijen</p>
        </Reveal>
        <div className="space-y-3">
          {[
            { label: "Winst", n: w.totals.wins, color: "bg-emerald-400" },
            { label: "Remise", n: w.totals.draws, color: "bg-amber-300" },
            { label: "Verlies", n: w.totals.losses, color: "bg-rose-400" },
          ].map((row, i) => (
            <Reveal key={row.label} active={a} delay={500 + i * 200}>
              <div className="flex items-center gap-3">
                <span className="w-20 font-bold">{row.label}</span>
                <div className="h-7 flex-1 overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`h-full rounded-full ${row.color} transition-all duration-1000 ease-out`}
                    style={{ width: a ? `${(row.n / w.totals.games) * 100}%` : "0%", transitionDelay: `${700 + i * 200}ms` }}
                  />
                </div>
                <span className="w-10 text-right text-xl font-black tabular-nums">{row.n}</span>
              </div>
            </Reveal>
          ))}
        </div>
        {whitePct != null && blackPct != null && (
          <Reveal active={a} delay={1400}>
            <div className="flex gap-3">
              <div className="flex-1 rounded-2xl bg-white p-3 text-indigo-950">
                <p className="text-xs font-bold uppercase tracking-widest opacity-60">Met wit</p>
                <p className="text-3xl font-black">{whitePct}%</p>
              </div>
              <div className="flex-1 rounded-2xl bg-black/60 p-3">
                <p className="text-xs font-bold uppercase tracking-widest opacity-60">Met zwart</p>
                <p className="text-3xl font-black">{blackPct}%</p>
              </div>
            </div>
          </Reveal>
        )}
      </div>
    ),
  })

  if (w.bestWin) {
    const b = w.bestWin
    slides.push({
      key: "bestwin",
      bg: "from-amber-600 via-orange-600 to-red-700",
      duration: 6000,
      render: (a) => (
        <div className="flex h-full flex-col justify-center gap-6">
          <Reveal active={a}>
            <Kicker>Je mooiste scalp</Kicker>
          </Reveal>
          <Reveal active={a} delay={300}>
            <p className="text-6xl">🗡️</p>
            <p className="mt-3 text-5xl font-black leading-tight">{b.opponentName}</p>
            {b.opponentRating && <p className="mt-2 text-2xl font-bold text-white/85">rating {b.opponentRating}</p>}
          </Reveal>
          <Reveal active={a} delay={900} className="space-y-2 text-lg font-semibold text-white/90">
            {b.diff != null && b.diff > 0 && (
              <p>
                Dat is <b>{b.diff}</b> punten hoger dan jij. Respect.
              </p>
            )}
            <p>
              {shortName({ name: b.tournamentName, className: b.className })} · met {b.isWhite ? "wit" : "zwart"}
            </p>
            {w.upsets > 1 && <p>En je deed dat nog {w.upsets - 1} keer tegen een veel sterkere speler.</p>}
          </Reveal>
        </div>
      ),
    })
  }

  if (w.longestWinStreak >= 2 || w.longestUnbeatenStreak >= 3) {
    slides.push({
      key: "streak",
      bg: "from-red-700 via-rose-700 to-pink-600",
      duration: 5500,
      render: (a) => (
        <div className="flex h-full flex-col justify-center gap-6">
          <Reveal active={a}>
            <Kicker>Langste winstreeks</Kicker>
          </Reveal>
          <Reveal active={a} delay={200}>
            <p className="text-[8rem] font-black leading-none">
              <CountUp to={w.longestWinStreak} active={a} />
            </p>
            <p className="text-3xl leading-none">{"🔥".repeat(Math.min(w.longestWinStreak, 8))}</p>
            <p className="mt-2 text-2xl font-black">{w.longestWinStreak === 1 ? "zege" : "zeges op rij"}</p>
          </Reveal>
          {w.longestUnbeatenStreak > w.longestWinStreak && (
            <Reveal active={a} delay={1000}>
              <p className="text-lg font-semibold text-white/90">
                En <b>{w.longestUnbeatenStreak}</b> partijen op rij ongeslagen 🧱
              </p>
            </Reveal>
          )}
        </div>
      ),
    })
  }

  const { mostPlayed, victim, nemesis } = w.opponents
  if (mostPlayed || victim || nemesis) {
    slides.push({
      key: "rivals",
      bg: "from-slate-900 via-purple-900 to-violet-700",
      duration: 7000,
      render: (a) => (
        <div className="flex h-full flex-col justify-center gap-4">
          <Reveal active={a}>
            <Kicker>Je tegenstanders</Kicker>
            <h2 className="mt-2 text-4xl font-black">Vrienden & vijanden</h2>
          </Reveal>
          {mostPlayed && (
            <OpponentCard
              label="Vaste sparringpartner"
              emoji="🤝"
              o={mostPlayed}
              line={`${mostPlayed.games} keer tegenover elkaar · ${fmtPoints(mostPlayed.points)}–${fmtPoints(mostPlayed.games - mostPlayed.points)}`}
              active={a}
              delay={400}
            />
          )}
          {victim && victim.id !== mostPlayed?.id && (
            <OpponentCard label="Favoriete slachtoffer" emoji="🎯" o={victim} line={`${victim.wins} keer van gewonnen`} active={a} delay={900} />
          )}
          {nemesis && (
            <OpponentCard label="Aartsvijand" emoji="😈" o={nemesis} line={`${nemesis.losses} keer van verloren. Wraak volgend seizoen?`} active={a} delay={1400} />
          )}
        </div>
      ),
    })
  }

  if (w.elio.end != null || w.blitz.delta != null || w.performance != null) {
    const up = (w.elio.delta ?? 0) >= 0
    slides.push({
      key: "rating",
      bg: up ? "from-emerald-700 via-green-600 to-lime-500" : "from-blue-900 via-indigo-800 to-slate-700",
      duration: 6500,
      render: (a) => (
        <div className="flex h-full flex-col justify-center gap-6">
          <Reveal active={a}>
            <Kicker>Je rating</Kicker>
          </Reveal>
          {w.elio.delta != null && (
            <Reveal active={a} delay={200}>
              <p className="text-[6rem] font-black leading-none">
                {w.elio.delta > 0 ? "+" : w.elio.delta < 0 ? "−" : "±"}
                <CountUp to={Math.abs(w.elio.delta)} active={a} />
              </p>
              <p className="text-2xl font-bold">
                ELIO {w.elio.start} → {w.elio.end}
              </p>
              <Sparkline points={w.elio.history.map((p) => p.rating)} active={a} />
            </Reveal>
          )}
          {w.elio.delta == null && w.elio.end != null && (
            <Reveal active={a} delay={200}>
              <p className="text-2xl font-bold text-white/85">Je ELIO</p>
              <p className="text-[6rem] font-black leading-none">
                <CountUp to={w.elio.end} active={a} />
              </p>
            </Reveal>
          )}
          <Reveal active={a} delay={1100} className="flex flex-wrap gap-3">
            {w.blitz.delta != null && (
              <div className="rounded-2xl bg-white/15 px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-widest text-white/70">Blitz-ELIO</p>
                <p className="text-2xl font-black">
                  {w.blitz.delta > 0 ? "+" : ""}
                  {w.blitz.delta} <span className="text-base font-bold text-white/75">→ {w.blitz.end}</span>
                </p>
              </div>
            )}
            {w.performance != null && (
              <div className="rounded-2xl bg-white/15 px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-widest text-white/70">Prestatierating</p>
                <p className="text-2xl font-black">{w.performance}</p>
              </div>
            )}
          </Reveal>
        </div>
      ),
    })
  }

  slides.push({
    key: "persona",
    bg: "from-fuchsia-800 via-purple-700 to-indigo-800",
    duration: 6000,
    render: (a) => (
      <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
        <Reveal active={a}>
          <Kicker>{firstName}, jij bent…</Kicker>
        </Reveal>
        <div
          className={`text-[8rem] leading-none transition-all duration-700 ${a ? "scale-100 rotate-0 opacity-100" : "scale-50 -rotate-12 opacity-0"}`}
          style={{ transitionDelay: a ? "600ms" : "0ms" }}
        >
          {w.persona.emoji}
        </div>
        <Reveal active={a} delay={1100}>
          <h2 className="text-5xl font-black">{w.persona.title}</h2>
          <p className="mx-auto mt-3 max-w-sm text-lg font-semibold text-white/85">{w.persona.description}</p>
        </Reveal>
      </div>
    ),
  })

  return slides
}

function SummarySlide({ w, name, profileHref, active, onRestart }: { w: Wrapped; name: string; profileHref: string; active: boolean; onRestart: () => void }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const share = async (download: boolean) => {
    setBusy(true)
    setMessage(null)
    try {
      const blob = await renderShareCard(w, name)
      const file = new File([blob], `kskcolle-wrapped-${w.label}.png`, { type: "image/png" })
      if (!download && typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Mijn KSK Colle Wrapped ${w.label}` })
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
        setMessage("Afbeelding gedownload")
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setMessage("Delen lukte niet, probeer downloaden")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full flex-col justify-center gap-4">
      <Reveal active={active}>
        <Kicker>KSK Colle Wrapped · {w.label}</Kicker>
        <h2 className="mt-1 text-3xl font-black">{name}</h2>
        <p className="text-lg font-bold text-amber-200">
          {w.persona.emoji} {w.persona.title}
        </p>
      </Reveal>
      <Reveal active={active} delay={200} className="grid grid-cols-2 gap-2">
        {[
          [String(w.totals.games), "partijen"],
          [`${Math.round(w.totals.pct)}%`, "score"],
          [`${w.totals.wins}/${w.totals.draws}/${w.totals.losses}`, "W / R / V"],
          [String(w.longestWinStreak), "zeges op rij"],
        ].map(([v, l]) => (
          <div key={l} className="rounded-2xl bg-white/10 p-3">
            <p className="text-3xl font-black tabular-nums">{v}</p>
            <p className="text-xs font-bold uppercase tracking-widest text-white/70">{l}</p>
          </div>
        ))}
      </Reveal>
      <Reveal active={active} delay={400} className="space-y-1 text-sm font-semibold text-white/90">
        {w.bestWin && <p>🗡️ Beste zege: {w.bestWin.opponentName}{w.bestWin.opponentRating ? ` (${w.bestWin.opponentRating})` : ""}</p>}
        {w.elio.delta != null && w.elio.delta !== 0 && (
          <p>
            📈 ELIO {w.elio.delta > 0 ? "+" : ""}
            {w.elio.delta} → {w.elio.end}
          </p>
        )}
        {w.tournaments.map((t) => (
          <p key={t.tournamentId}>
            {medal(t.rank) ?? CATEGORY_EMOJI[t.category]} {shortName(t)}: {fmtPoints(t.points)}/{t.games}
            {t.rank != null && ` · ${t.shared ? "gedeeld " : ""}${t.rank}e`}
          </p>
        ))}
      </Reveal>
      <Reveal active={active} delay={600} className="flex flex-wrap gap-2 pt-2">
        <button
          type="button"
          disabled={busy}
          onClick={(e) => {
            e.stopPropagation()
            share(false)
          }}
          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 font-black text-violet-900 shadow-lg transition hover:scale-105 disabled:opacity-60"
        >
          <Share2 className="h-4 w-4" /> Delen
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={(e) => {
            e.stopPropagation()
            share(true)
          }}
          className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2.5 font-bold transition hover:bg-white/25 disabled:opacity-60"
        >
          <Download className="h-4 w-4" /> Afbeelding
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRestart()
          }}
          className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2.5 font-bold transition hover:bg-white/25"
        >
          <RotateCcw className="h-4 w-4" /> Opnieuw
        </button>
      </Reveal>
      {message && <p className="text-sm font-semibold text-white/80">{message}</p>}
      <Reveal active={active} delay={700}>
        <Link href={profileHref} onClick={(e) => e.stopPropagation()} className="text-sm font-semibold text-white/75 underline underline-offset-4 hover:text-white">
          Naar het profiel
        </Link>
      </Reveal>
    </div>
  )
}

/**
 * Wrapped als "story" (zoals Spotify Wrapped): schermvullende slides met voortgangsbalkjes.
 * Tik rechts = volgende, links = vorige, ingedrukt houden = pauze. Pijltjestoetsen en spatie werken ook.
 */
export default function WrappedStory({
  wrapped,
  name,
  avatarUrl,
  profileHref,
  seasonPicker,
}: {
  wrapped: Wrapped
  name: string
  avatarUrl: string | null
  profileHref: string
  seasonPicker: ReactNode
}) {
  const slides = useMemo(() => {
    const base = buildSlides(wrapped, name, avatarUrl, seasonPicker)
    return [
      ...base,
      {
        key: "summary",
        bg: "from-indigo-950 via-violet-900 to-pink-700",
        duration: 0,
        render: () => null,
      },
    ]
  }, [wrapped, name, avatarUrl, seasonPicker])

  const [index, setIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const pressStart = useRef(0)
  const isLast = index === slides.length - 1

  // Nieuw seizoen gekozen: terug naar het begin
  useEffect(() => {
    setIndex(0)
    setProgress(0)
  }, [wrapped.season])

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => Math.max(0, Math.min(slides.length - 1, i + delta)))
      setProgress(0)
    },
    [slides.length],
  )

  // Automatisch verder na de duur van de slide (pauzeren behoudt de voortgang)
  const progressRef = useRef(0)
  progressRef.current = progress
  useEffect(() => {
    if (isLast || paused || held) return
    const duration = slides[index].duration
    let elapsed = progressRef.current * duration
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      elapsed += now - last
      last = now
      if (elapsed >= duration) {
        go(1)
        return
      }
      setProgress(elapsed / duration)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [index, isLast, paused, held, slides, go])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1)
      else if (e.key === "ArrowLeft") go(-1)
      else if (e.key === " ") {
        e.preventDefault()
        setPaused((p) => !p)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go])

  // Achterliggende pagina niet laten scrollen
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const slide = slides[index]

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black text-white">
      <div
        className={`relative h-full w-full select-none overflow-hidden bg-gradient-to-br ${slide.bg} transition-[background] duration-700 sm:h-[min(92vh,860px)] sm:w-[min(92vw,480px)] sm:rounded-3xl sm:shadow-2xl`}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button, a, select")) return
          pressStart.current = Date.now()
          setHeld(true)
        }}
        onPointerUp={(e) => {
          setHeld(false)
          if ((e.target as HTMLElement).closest("button, a, select")) return
          if (Date.now() - pressStart.current > 300) return // ingedrukt gehouden = pauze, geen tik
          const rect = e.currentTarget.getBoundingClientRect()
          go(e.clientX - rect.left < rect.width / 3 ? -1 : 1)
        }}
        onPointerLeave={() => setHeld(false)}
      >
        {/* Schaakbordpatroon op de achtergrond */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "conic-gradient(#fff 25%, transparent 0 50%, #fff 0 75%, transparent 0)",
            backgroundSize: "64px 64px",
          }}
        />

        {/* Voortgangsbalkjes */}
        <div className="absolute inset-x-0 top-0 z-10 flex gap-1 px-3 pt-3">
          {slides.map((s, i) => (
            <div key={s.key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              <div
                className="h-full rounded-full bg-white"
                style={{ width: i < index ? "100%" : i === index ? `${isLast ? 100 : progress * 100}%` : "0%" }}
              />
            </div>
          ))}
        </div>
        <div className="absolute right-2 top-6 z-10 flex gap-1">
          {!isLast && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label={paused ? "Verder afspelen" : "Pauzeren"}
            >
              {paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
            </button>
          )}
          <Link href={profileHref} className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Sluiten">
            <X className="h-5 w-5" />
          </Link>
        </div>

        {/* Slides: allemaal gerenderd zodat de in-animaties opnieuw spelen bij terugkeren */}
        {slides.map((s, i) => (
          <div
            key={s.key}
            className={`absolute inset-0 overflow-y-auto px-7 pb-10 pt-16 transition-opacity duration-500 ${i === index ? "opacity-100" : "pointer-events-none opacity-0"}`}
            aria-hidden={i !== index}
          >
            {s.key === "summary" ? (
              <SummarySlide w={wrapped} name={name} profileHref={profileHref} active={i === index} onRestart={() => go(-slides.length)} />
            ) : (
              s.render(i === index)
            )}
          </div>
        ))}

        {/* Pijlen voor desktop */}
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={index === 0}
          className="absolute left-1 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-black/20 p-1.5 text-white/80 hover:bg-black/40 disabled:opacity-0 sm:block"
          aria-label="Vorige"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={isLast}
          className="absolute right-1 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-black/20 p-1.5 text-white/80 hover:bg-black/40 disabled:opacity-0 sm:block"
          aria-label="Volgende"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}
