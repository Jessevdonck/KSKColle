"use client"

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  BrickWall,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  Flame,
  Flower2,
  Gauge,
  GraduationCap,
  Handshake,
  Layers,
  Leaf,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sun,
  Swords,
  Target,
  Trophy,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react"
import { fmtPoints, type PersonaIcon, type Wrapped, type WrappedOpponent, type WrappedTournament } from "@/lib/wrapped"
import { renderShareCard, shortName } from "./shareCard"
import ChessKing, { type Mood } from "./ChessKing"

/* -------------------------------------------------------------------------- */
/*  Tijdlijn per slide                                                        */
/*                                                                            */
/*  Elke slide krijgt `t`: het aantal milliseconden dat ze al in beeld is      */
/*  (pauzeren bevriest t). Onderdelen verschijnen op vaste momenten, zodat de  */
/*  informatie stukje voor stukje binnenkomt in plaats van alles tegelijk.     */
/* -------------------------------------------------------------------------- */

type Icon = LucideIcon
type Host = { text: string; mood: Mood }
/** Extra tijd na de laatste animatie van een slide, om rustig te lezen voor hij vanzelf verdergaat */
const READ_TIME = 12000
/** Hoe lang een slide in totaal blijft staan */
const stayOf = (s: { duration: number }) => s.duration + READ_TIME

type Slide = { key: string; bg: string; duration: number; render: (t: number) => ReactNode; host?: Host }

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3)
/** Voortgang 0→1 van een animatie die op `at` start en `ms` duurt */
const anim = (t: number, at: number, ms: number) => easeOut((t - at) / ms)

/** Verschijnt (omhoog schuiven + infaden) zodra t het tijdstip `at` bereikt. */
function Step({ t, at, children, className = "" }: { t: number; at: number; children: ReactNode; className?: string }) {
  const shown = t >= at
  return (
    <div className={`transition-all duration-700 ease-out ${shown ? "translate-y-0 opacity-100 blur-0" : "translate-y-5 opacity-0 blur-[2px]"} ${className}`}>
      {children}
    </div>
  )
}

/** Getal dat optelt vanaf tijdstip `at`. */
function Count({ t, at, to, ms = 1200, decimals = 0, suffix = "" }: { t: number; at: number; to: number; ms?: number; decimals?: number; suffix?: string }) {
  const v = to * anim(t, at, ms)
  return (
    <span className="tabular-nums">
      {decimals ? v.toFixed(decimals).replace(".", ",") : Math.round(v)}
      {suffix}
    </span>
  )
}

const Kicker = ({ children }: { children: ReactNode }) => (
  <p className="text-[13px] font-bold uppercase tracking-[0.22em] text-white/70">{children}</p>
)

const PAWN =
  "M32 7a8 8 0 0 1 5 14.2c2.3.4 4 1.5 4 3.3s-1.3 2.8-3.4 3.3C38 37 41.5 43 45 47h2.5a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3h-31a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3H19c3.5-4 7-10 6.4-19.2-2.1-.5-3.4-1.6-3.4-3.3s1.7-2.9 4-3.3A8 8 0 0 1 32 7Z"
const KNIGHT =
  "M27 6l2.5 4.5C39 11 47 18 48 30c.8 8.5-1.5 13-1.5 17H49a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3h3c0-6 3-10 7.5-14.5 1.5-1.5 2-3.5 1.5-5.5-2 2.5-5 3.5-8 4l-4.5 3.5c-1.5 1.2-3.8.8-4.8-.8l-1-1.6c-.8-1.4-.6-3.1.5-4.3L22 14.5 21.5 7.5l3 3Z"

/**
 * Schaakstukken als eigen SVG: Unicode-glyphs (♟ ♙ ♞) worden op iOS/Android als
 * emoji getoond, ook met U+FE0E, waardoor wit en zwart een andere stijl krijgen.
 * Grootte volgt de font-size (1em), kleur volgt `currentColor`.
 */
const Piece = ({ kind, className = "" }: { kind: "white-pawn" | "black-pawn" | "knight"; className?: string }) => (
  <svg viewBox="0 0 64 64" className={`inline-block h-[1em] w-[1em] shrink-0 ${className}`} aria-hidden>
    {kind === "knight" ? (
      <path d={KNIGHT} fill="currentColor" />
    ) : kind === "white-pawn" ? (
      <path d={PAWN} fill="#fff" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round" />
    ) : (
      <path d={PAWN} fill="#0b0b1a" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round" />
    )}
  </svg>
)

const CATEGORY: Record<WrappedTournament["category"], { icon: Icon; label: string }> = {
  herfst: { icon: Leaf, label: "Herfst" },
  lente: { icon: Flower2, label: "Lente" },
  blitz: { icon: Zap, label: "Blitz" },
  zomer: { icon: Sun, label: "Zomer" },
  jeugd: { icon: GraduationCap, label: "Jeugd" },
  overige: { icon: Trophy, label: "Toernooi" },
}

const PERSONA_ICON: Record<PersonaIcon, Icon> = {
  swords: Swords,
  gauge: Gauge,
  flame: Flame,
  handshake: Handshake,
  moon: Moon,
  layers: Layers,
  shield: Shield,
  wall: BrickWall,
  crown: Crown,
}

const RESULT_COLOR = { 1: "#34d399", 0.5: "#fcd34d", 0: "#fb7185" } as const

/* ------------------------------ Graphics ---------------------------------- */

/** Clublogo dat zacht inzoomt op het startscherm */
function ClubLogo({ t }: { t: number }) {
  const p = anim(t, 150, 900)
  return (
    <div
      className="flex h-40 w-40 items-center justify-center rounded-full bg-white shadow-2xl ring-8 ring-white/15"
      style={{ opacity: p, transform: `scale(${0.6 + 0.4 * p}) rotate(${(1 - p) * -10}deg)` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo.png" alt="KSK Colle" width={128} height={128} className="h-32 w-32 object-contain" draggable={false} />
    </div>
  )
}

/** Eén vakje per partij, chronologisch ingekleurd: groen = winst, geel = remise, rood = verlies. */
function GameGrid({ t, at, scores }: { t: number; at: number; scores: number[] }) {
  const step = Math.min(70, 2600 / Math.max(scores.length, 1))
  const cols = scores.length > 60 ? 12 : scores.length > 30 ? 10 : 8
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {scores.map((s, i) => {
        const p = anim(t, at + i * step, 300)
        return (
          <div
            key={i}
            className="aspect-square rounded-[4px]"
            style={{
              background: RESULT_COLOR[s as 1 | 0.5 | 0],
              opacity: p,
              transform: `scale(${0.3 + 0.7 * p})`,
            }}
          />
        )
      })}
    </div>
  )
}

/** Staafjes per maand (september → augustus); de drukste maand licht op. */
function MonthBars({ t, at, months }: { t: number; at: number; months: Wrapped["months"] }) {
  const max = Math.max(...months.map((m) => m.games), 1)
  const top = months.findIndex((m) => m.games === max)
  return (
    <div className="flex h-44 items-end gap-1.5">
      {months.map((m, i) => {
        const p = anim(t, at + i * 110, 600)
        return (
          <div key={m.label} className="flex flex-1 flex-col items-center gap-1.5">
            <span className="text-[11px] font-black tabular-nums" style={{ opacity: m.games ? p : 0 }}>
              {m.games || ""}
            </span>
            <div className="flex h-32 w-full items-end">
              <div
                className={`w-full rounded-t-md ${i === top ? "bg-amber-300" : "bg-white/70"}`}
                style={{ height: `${(m.games / max) * 100 * p}%`, minHeight: m.games ? 3 : 0 }}
              />
            </div>
            <span className={`text-[10px] font-bold uppercase ${i === top ? "text-amber-200" : "text-white/60"}`}>{m.label}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Medaille met plaats erin (goud/zilver/brons), anders een neutrale badge. */
function RankBadge({ rank, shared }: { rank: number; shared: boolean }) {
  const colors: Record<number, [string, string]> = {
    1: ["#fde68a", "#d97706"],
    2: ["#f1f5f9", "#94a3b8"],
    3: ["#fed7aa", "#c2410c"],
  }
  const [light, dark] = colors[rank] ?? ["rgba(255,255,255,0.25)", "rgba(255,255,255,0.1)"]
  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center" title={shared ? "Gedeelde plaats" : undefined}>
      <svg viewBox="0 0 48 48" className="absolute inset-0">
        <defs>
          <radialGradient id={`medal-${rank}`} cx="35%" cy="30%">
            <stop offset="0%" stopColor={light} />
            <stop offset="100%" stopColor={dark} />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="21" fill={`url(#medal-${rank})`} stroke="rgba(255,255,255,0.6)" strokeWidth="2" />
        <circle cx="24" cy="24" r="16" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="1.5" />
      </svg>
      <span className={`relative text-lg font-black ${rank <= 3 ? "text-black/75" : "text-white"}`}>{rank}</span>
    </div>
  )
}

/** Donut met winst/remise/verlies die segment per segment tekent. */
function ResultDonut({ t, at, wins, draws, losses, children }: { t: number; at: number; wins: number; draws: number; losses: number; children: ReactNode }) {
  const total = wins + draws + losses || 1
  const C = 2 * Math.PI * 42
  const segs = [
    { n: wins, color: RESULT_COLOR[1], start: 0 },
    { n: draws, color: RESULT_COLOR[0.5], start: wins },
    { n: losses, color: RESULT_COLOR[0], start: wins + draws },
  ]
  return (
    <div className="relative mx-auto aspect-square w-56">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="12" />
        {segs.map((s, i) => {
          const p = anim(t, at + i * 650, 700)
          const len = (s.n / total) * C * p
          return (
            <circle
              key={i}
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke={s.color}
              strokeWidth="12"
              strokeDasharray={`${len} ${C}`}
              strokeDashoffset={-(s.start / total) * C}
            />
          )
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

/** ELIO-verloop als lijn met vlak eronder, getekend van links naar rechts. */
function RatingChart({ t, at, points }: { t: number; at: number; points: number[] }) {
  if (points.length < 2) return null
  const W = 300
  const H = 120
  const min = Math.min(...points) - 10
  const max = Math.max(...points) + 10
  const xy = points.map((p, i) => [(i / (points.length - 1)) * W, H - ((p - min) / (max - min)) * H] as const)
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ")
  const p = anim(t, at, 1600)
  return (
    <svg viewBox={`-8 -12 ${W + 16} ${H + 24}`} className="w-full overflow-visible">
      <defs>
        <linearGradient id="rating-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="white" stopOpacity="0.35" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <clipPath id="rating-clip">
          <rect x="-8" y="-12" width={(W + 16) * p} height={H + 24} />
        </clipPath>
      </defs>
      <g clipPath="url(#rating-clip)">
        <path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#rating-fill)" />
        <path d={line} fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <circle cx={xy[0][0]} cy={xy[0][1]} r="6" fill="white" opacity={anim(t, at, 200)} />
      <circle cx={xy.at(-1)![0]} cy={xy.at(-1)![1]} r="8" fill="white" stroke="rgba(0,0,0,0.2)" strokeWidth="3" opacity={anim(t, at + 1500, 300)} />
    </svg>
  )
}

/** Badge voor de persona: ring met stralen en het icoon in het midden. */
function PersonaBadge({ t, at, icon: IconCmp }: { t: number; at: number; icon: Icon }) {
  const p = anim(t, at, 900)
  return (
    <div className="relative mx-auto h-56 w-56" style={{ transform: `scale(${0.4 + 0.6 * p}) rotate(${-25 * (1 - p)}deg)`, opacity: p }}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 animate-[spin_30s_linear_infinite]">
        {Array.from({ length: 24 }, (_, i) => (
          <rect key={i} x="98" y="2" width="4" height="22" rx="2" fill="white" opacity={i % 2 ? 0.25 : 0.55} transform={`rotate(${i * 15} 100 100)`} />
        ))}
      </svg>
      <svg viewBox="0 0 200 200" className="absolute inset-0">
        <defs>
          <linearGradient id="badge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="68" fill="url(#badge)" />
        <circle cx="100" cy="100" r="58" fill="none" stroke="rgba(0,0,0,0.15)" strokeWidth="3" strokeDasharray="4 6" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <IconCmp className="h-20 w-20 text-amber-950" strokeWidth={1.75} />
      </div>
    </div>
  )
}

/* ----------------------------- Presentator -------------------------------- */

/** Het figuurtje schuift onderaan binnen en typt zijn commentaar in een tekstballon. */
function Presenter({ t, host }: { t: number; host: Host }) {
  const enter = anim(t, 150, 650)
  const chars = Math.max(0, Math.floor((t - 750) / 26))
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end gap-1 px-3 pb-2">
      <style>{"@keyframes kkbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}"}</style>
      <div className="shrink-0" style={{ transform: `translateY(${(1 - enter) * 140}px) rotate(${(1 - enter) * -12}deg)` }}>
        <ChessKing mood={host.mood} className="w-[108px] animate-[kkbob_2.8s_ease-in-out_infinite] [&>svg]:h-auto [&>svg]:w-full" />
      </div>
      <div
        className="relative mb-24 max-w-[240px] rounded-2xl rounded-bl-[4px] bg-white px-3.5 py-2.5 text-gray-900 shadow-xl transition-all duration-300"
        style={{ opacity: anim(t, 650, 250), transform: `scale(${0.85 + 0.15 * anim(t, 650, 300)})`, transformOrigin: "bottom left" }}
      >
        <p className="text-sm font-bold leading-snug">
          {host.text.slice(0, chars)}
          <span className="invisible">{host.text.slice(chars)}</span>
        </p>
      </div>
    </div>
  )
}

/** Wat het figuurtje zegt bij elke slide, afhankelijk van de cijfers. */
function hostLines(w: Wrapped, firstName: string): Record<string, Host> {
  const n = w.totals.games
  const pct = Math.round(w.totals.pct)
  const best = Math.min(...w.tournaments.map((t) => t.rank ?? 99))
  const delta = w.elio.delta
  return {
    intro: { mood: "wink", text: `Hallo ${firstName}! Ik neem je mee door je seizoen.` },
    path: {
      mood: "smile",
      text: w.tournaments.length >= 3 ? "Herfst, lente, blitz, zomer: jij was overal van de partij." : "Een heel seizoen schaak. Daar gaan we!",
    },
    games: {
      mood: n >= 30 ? "wow" : "smile",
      text: n >= 30 ? `${n} partijen?! Woon jij eigenlijk in het clublokaal?` : n >= 15 ? "Mooi aantal partijen. Daar heb ik respect voor." : "Elke partij telt. Letterlijk.",
    },
    months: { mood: "wink", text: `In ${w.busiestMonth?.month ?? "die maand"} was je niet weg te slaan van het bord.` },
    journey: {
      mood: best === 1 ? "proud" : "smile",
      text: best === 1 ? "Een eerste plaats! Dat noteer ik in het clubverslag." : best <= 3 ? "Op het podium. Zo hoort het." : "Mooi parcours door het seizoen.",
    },
    score: {
      mood: pct >= 60 ? "proud" : pct >= 45 ? "smile" : "wink",
      text: pct >= 70 ? `${pct} procent. Dat is koninklijk niveau.` : pct >= 50 ? "Meer dan de helft binnengehaald. Netjes!" : "Punten zijn niet alles. Toch?",
    },
    bestwin: { mood: "wow", text: "Die heb je mooi te pakken gehad!" },
    streak: { mood: "wow", text: `${w.longestWinStreak} keer op rij. Wie hield jou nog tegen?` },
    rivals: { mood: "wink", text: "Vriendschap stopt aan het schaakbord." },
    rating: {
      mood: delta == null ? "smile" : delta > 0 ? "proud" : "smile",
      text: delta == null ? "Je rating, zwart op wit." : delta > 0 ? "Omhoog! Hoger, altijd hoger." : delta < 0 ? "Een dipje. Volgend seizoen slaan we terug." : "Rotsvast. Geen punt verloren.",
    },
    persona: { mood: "proud", text: "Ik zei het toch: echt koninklijk." },
    summary: { mood: "wink", text: "Download hem en laat de hele club meegenieten!" },
  }
}

/* ------------------------------- Slides ----------------------------------- */

function buildSlides(w: Wrapped, firstName: string): Slide[] {
  const slides: Slide[] = []

  slides.push({
    key: "intro",
    bg: "from-indigo-950 via-violet-900 to-fuchsia-800",
    duration: 6000,
    render: (t) => (
      <div className="flex h-full flex-col items-center justify-center gap-7 text-center">
        <ClubLogo t={t} />
        <div className="space-y-2">
          <Step t={t} at={1500}>
            <Kicker>KSK Colle Wrapped</Kicker>
          </Step>
          <Step t={t} at={1900}>
            <h1 className="text-6xl font-black leading-none tracking-tight">{w.label}</h1>
          </Step>
          <Step t={t} at={2700}>
            <p className="pt-2 text-xl font-bold">
              {w.ongoing ? `${firstName}, zo ver staat je seizoen.` : `${firstName}, dit was jouw seizoen.`}
            </p>
          </Step>
        </div>
      </div>
    ),
  })

  const played = new Set(w.tournaments.map((x) => x.category))
  const path: WrappedTournament["category"][] = ["herfst", "lente", "blitz", "zomer"]
  slides.push({
    key: "path",
    bg: "from-violet-900 via-purple-800 to-indigo-900",
    duration: 5500,
    render: (t) => (
      <div className="flex h-full flex-col justify-center gap-10">
        <Step t={t} at={0}>
          <p className="text-3xl font-black leading-tight">Van de eerste zet in september…</p>
        </Step>
        <div className="relative flex items-center justify-between px-2">
          <div className="absolute left-8 right-8 top-7 h-1 rounded-full bg-white/15" />
          <div className="absolute left-8 top-7 h-1 rounded-full bg-white" style={{ width: `calc((100% - 4rem) * ${anim(t, 700, 2200)})` }} />
          {path.map((c, i) => {
            const { icon: I, label } = CATEGORY[c]
            const on = played.has(c)
            const p = anim(t, 700 + i * 650, 400)
            return (
              <div key={c} className="relative flex flex-col items-center gap-2" style={{ opacity: 0.25 + 0.75 * p, transform: `scale(${0.7 + 0.3 * p})` }}>
                <div className={`flex h-14 w-14 items-center justify-center rounded-full ${on ? "bg-white text-violet-900" : "border-2 border-dashed border-white/40 bg-violet-900 text-white/50"}`}>
                  <I className="h-7 w-7" />
                </div>
                <span className={`text-xs font-bold uppercase tracking-widest ${on ? "" : "text-white/50"}`}>{label}</span>
              </div>
            )
          })}
        </div>
        <Step t={t} at={3300}>
          <p className="text-right text-3xl font-black leading-tight">…tot de laatste in augustus.</p>
        </Step>
      </div>
    ),
  })

  slides.push({
    key: "games",
    bg: "from-fuchsia-800 via-rose-700 to-orange-600",
    duration: 8500,
    render: (t) => (
      <div className="flex h-full flex-col justify-center gap-5">
        <Step t={t} at={0}>
          <Kicker>Je zat aan het bord voor</Kicker>
        </Step>
        <Step t={t} at={500}>
          <p className="text-[6.5rem] font-black leading-[0.85]">
            <Count t={t} at={500} to={w.totals.games} />
          </p>
          <p className="text-3xl font-black">partijen</p>
        </Step>
        <Step t={t} at={1900}>
          <p className="mb-2 text-sm font-semibold text-white/80">Elk vakje is één partij, in volgorde gespeeld:</p>
          <GameGrid t={t} at={2100} scores={w.games.map((g) => g.score)} />
          <div className="mt-3 flex gap-4 text-xs font-bold text-white/85" style={{ opacity: anim(t, 4600, 500) }}>
            {[
              [RESULT_COLOR[1], "winst"],
              [RESULT_COLOR[0.5], "remise"],
              [RESULT_COLOR[0], "verlies"],
            ].map(([c, l]) => (
              <span key={l} className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm" style={{ background: c }} /> {l}
              </span>
            ))}
          </div>
        </Step>
        <Step t={t} at={5600}>
          <p className="text-lg font-semibold">
            op <b>{w.evenings}</b> speeldagen, tegen <b>{w.opponents.unique}</b> verschillende tegenstanders.
          </p>
        </Step>
      </div>
    ),
  })

  if (w.busiestMonth && w.months.filter((m) => m.games > 0).length >= 2) {
    slides.push({
      key: "months",
      bg: "from-orange-600 via-amber-600 to-rose-700",
      duration: 6000,
      render: (t) => (
        <div className="flex h-full flex-col justify-center gap-6">
          <Step t={t} at={0}>
            <Kicker>Je seizoen per maand</Kicker>
          </Step>
          <Step t={t} at={300}>
            <MonthBars t={t} at={400} months={w.months} />
          </Step>
          <Step t={t} at={2400}>
            <p className="text-3xl font-black leading-tight">In {w.busiestMonth!.month} ging je helemaal los:</p>
          </Step>
          <Step t={t} at={3200}>
            <p className="text-5xl font-black text-amber-200">
              <Count t={t} at={3200} to={w.busiestMonth!.games} ms={800} /> partijen
            </p>
          </Step>
        </div>
      ),
    })
  }

  const tourStart = 900
  const tourStep = 1300
  slides.push({
    key: "journey",
    bg: "from-emerald-900 via-teal-800 to-cyan-700",
    duration: tourStart + w.tournaments.length * tourStep + 2500,
    render: (t) => (
      <div className="flex h-full flex-col justify-center gap-6">
        <Step t={t} at={0}>
          <Kicker>Je toernooien</Kicker>
          <h2 className="mt-1 text-4xl font-black">
            {w.tournaments.length === 1 ? "Eén toernooi" : `${w.tournaments.length} toernooien`}
          </h2>
        </Step>
        <div className="relative pl-9">
          <div
            className="absolute bottom-6 left-[13px] top-6 w-0.5 origin-top bg-white/30"
            style={{ transform: `scaleY(${anim(t, tourStart - 300, w.tournaments.length * tourStep)})` }}
          />
          <div className="space-y-4">
            {w.tournaments.map((tour, i) => {
              const at = tourStart + i * tourStep
              const { icon: I } = CATEGORY[tour.category]
              return (
                <div key={tour.tournamentId} className="relative">
                  <div
                    className="absolute -left-9 top-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-white text-teal-900"
                    style={{ transform: `translateY(-50%) scale(${anim(t, at, 400)})` }}
                  >
                    <I className="h-4 w-4" />
                  </div>
                  <Step t={t} at={at + 150}>
                    <div className="flex items-center gap-3 rounded-2xl bg-white/10 py-2.5 pl-4 pr-2.5 backdrop-blur">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-lg font-black">{shortName(tour)}</p>
                        <p className="text-sm text-white/80">
                          {fmtPoints(tour.points)} op {tour.games}
                          {tour.rank == null && !tour.finished && " · nog niet afgesloten"}
                          {tour.rank != null && tour.players ? ` · ${tour.players} deelnemers` : ""}
                        </p>
                      </div>
                      {tour.rank != null && (
                        <div style={{ opacity: anim(t, at + 650, 300), transform: `scale(${0.3 + 0.7 * anim(t, at + 650, 450)})` }}>
                          <RankBadge rank={tour.rank} shared={tour.shared} />
                        </div>
                      )}
                    </div>
                  </Step>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    ),
  })

  const whitePct = w.white.games ? (w.white.points / w.white.games) * 100 : null
  const blackPct = w.black.games ? (w.black.points / w.black.games) * 100 : null
  slides.push({
    key: "score",
    bg: "from-sky-900 via-blue-800 to-indigo-800",
    duration: 8000,
    render: (t) => (
      <div className="flex h-full flex-col justify-center gap-6">
        <Step t={t} at={0}>
          <Kicker>Je score over het hele seizoen</Kicker>
        </Step>
        <ResultDonut t={t} at={500} wins={w.totals.wins} draws={w.totals.draws} losses={w.totals.losses}>
          <p className="text-5xl font-black">
            <Count t={t} at={500} to={w.totals.pct} ms={2000} suffix="%" />
          </p>
          <p className="text-sm font-bold text-white/75">{fmtPoints(w.totals.points)} punten</p>
        </ResultDonut>
        <Step t={t} at={2600} className="grid grid-cols-3 text-center">
          {(
            [
              [w.totals.wins, "winst", RESULT_COLOR[1]],
              [w.totals.draws, "remise", RESULT_COLOR[0.5]],
              [w.totals.losses, "verlies", RESULT_COLOR[0]],
            ] as const
          ).map(([n, l, c]) => (
            <div key={l}>
              <p className="text-3xl font-black" style={{ color: c }}>
                {n}
              </p>
              <p className="text-xs font-bold uppercase tracking-widest text-white/70">{l}</p>
            </div>
          ))}
        </Step>
        {whitePct != null && blackPct != null && (
          <Step t={t} at={4200} className="grid grid-cols-2 gap-3">
            <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-indigo-950">
              <Piece kind="white-pawn" className="text-5xl" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest opacity-60">Met wit</p>
                <p className="text-2xl font-black">
                  <Count t={t} at={4400} to={whitePct} ms={900} suffix="%" />
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-black/50 px-4 py-3">
              <Piece kind="black-pawn" className="text-5xl" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest opacity-60">Met zwart</p>
                <p className="text-2xl font-black">
                  <Count t={t} at={4400} to={blackPct} ms={900} suffix="%" />
                </p>
              </div>
            </div>
          </Step>
        )}
      </div>
    ),
  })

  if (w.bestWin) {
    const b = w.bestWin
    const mine = b.myRating ?? 0
    const theirs = b.opponentRating ?? 0
    const top = Math.max(mine, theirs, 1)
    const floor = Math.min(mine, theirs) * 0.8
    const bar = (v: number) => ((v - floor) / (top - floor || 1)) * 100
    slides.push({
      key: "bestwin",
      bg: "from-amber-700 via-orange-700 to-red-800",
      duration: 7500,
      render: (t) => (
        <div className="flex h-full flex-col justify-center gap-6">
          <Step t={t} at={0}>
            <Kicker>Je mooiste overwinning</Kicker>
          </Step>
          <div style={{ opacity: anim(t, 500, 400), transform: `translateX(${-80 * (1 - anim(t, 500, 700))}px)` }}>
            <Piece kind="knight" className="text-[6rem] text-white drop-shadow-[0_6px_12px_rgba(0,0,0,0.35)]" />
          </div>
          <Step t={t} at={1300}>
            <p className="text-lg font-semibold text-white/80">Je klopte</p>
            <p className="text-5xl font-black leading-tight">{b.opponentName}</p>
          </Step>
          {mine > 0 && theirs > 0 && (
            <Step t={t} at={2600} className="space-y-2">
              {(
                [
                  ["Jij", mine, "bg-white/60"],
                  [b.opponentName.split(" ")[0], theirs, "bg-white"],
                ] as const
              ).map(([l, v, c], i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="w-20 truncate text-sm font-bold">{l}</span>
                  <div className="h-6 flex-1 rounded-full bg-black/20">
                    <div className={`h-full rounded-full ${c}`} style={{ width: `${bar(v) * anim(t, 2800 + i * 300, 900)}%` }} />
                  </div>
                  <span className="w-12 text-right font-black tabular-nums">{v}</span>
                </div>
              ))}
            </Step>
          )}
          <Step t={t} at={4300}>
            <p className="text-xl font-bold">
              {b.diff != null && b.diff > 0 ? `${b.diff} punten sterker op papier. En toch won jij.` : "Een zege om in te kaderen."}
            </p>
            <p className="mt-1 text-sm font-semibold text-white/75">
              {shortName({ name: b.tournamentName, className: b.className })} · met {b.isWhite ? "wit" : "zwart"}
            </p>
          </Step>
        </div>
      ),
    })
  }

  if (w.longestWinStreak >= 2) {
    const n = w.longestWinStreak
    const shown = Math.min(n, 16)
    slides.push({
      key: "streak",
      bg: "from-rose-800 via-red-700 to-orange-600",
      duration: 3000 + shown * 180 + 2000,
      render: (t) => (
        <div className="flex h-full flex-col justify-center gap-6">
          <Step t={t} at={0}>
            <Kicker>Je langste winstreeks</Kicker>
          </Step>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: shown }, (_, i) => {
              const p = anim(t, 600 + i * 180, 300)
              return (
                <div
                  key={i}
                  className="h-9 w-9 rounded-md border-2 border-white/60"
                  style={{ background: `rgba(52,211,153,${p})`, transform: `scale(${0.6 + 0.4 * p})` }}
                />
              )
            })}
          </div>
          <Step t={t} at={700}>
            <p className="text-[7rem] font-black leading-[0.85]">
              <Count t={t} at={600} to={n} ms={shown * 180} />
            </p>
            <p className="text-3xl font-black">zeges op rij</p>
          </Step>
          {w.longestUnbeatenStreak > n && (
            <Step t={t} at={1200 + shown * 180}>
              <p className="text-lg font-semibold">
                En <b>{w.longestUnbeatenStreak}</b> partijen op rij zonder verlies.
              </p>
            </Step>
          )}
        </div>
      ),
    })
  }

  const { mostPlayed, victim, nemesis } = w.opponents
  const rivals: Array<{ icon: Icon; label: string; o: WrappedOpponent; line: string }> = []
  if (mostPlayed)
    rivals.push({
      icon: Handshake,
      label: "Vaste sparringpartner",
      o: mostPlayed,
      line: `${mostPlayed.games} keer tegenover elkaar, ${fmtPoints(mostPlayed.points)}–${fmtPoints(mostPlayed.games - mostPlayed.points)}`,
    })
  if (victim && victim.id !== mostPlayed?.id) rivals.push({ icon: Target, label: "Favoriete slachtoffer", o: victim, line: `${victim.wins} keer van gewonnen` })
  if (nemesis) rivals.push({ icon: Swords, label: "Aartsvijand", o: nemesis, line: `${nemesis.losses} keer van verloren. Revanche volgend seizoen?` })
  if (rivals.length) {
    slides.push({
      key: "rivals",
      bg: "from-slate-900 via-purple-900 to-violet-800",
      duration: 1500 + rivals.length * 2300,
      render: (t) => (
        <div className="flex h-full flex-col justify-center gap-4">
          <Step t={t} at={0}>
            <Kicker>Vrienden en vijanden</Kicker>
          </Step>
          {rivals.map((r, i) => {
            const at = 700 + i * 2300
            const I = r.icon
            return (
              <Step key={r.label} t={t} at={at}>
                <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4 backdrop-blur">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-violet-900">
                    <I className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-white/60">{r.label}</p>
                    <p className="truncate text-xl font-black">{r.o.name}</p>
                    <p className="text-sm text-white/80" style={{ opacity: anim(t, at + 700, 400) }}>
                      {r.line}
                    </p>
                  </div>
                </div>
              </Step>
            )
          })}
        </div>
      ),
    })
  }

  if (w.elio.end != null || w.blitz.delta != null || w.performance != null) {
    const up = (w.elio.delta ?? 0) >= 0
    slides.push({
      key: "rating",
      bg: up ? "from-emerald-800 via-green-700 to-teal-600" : "from-blue-950 via-indigo-900 to-slate-700",
      duration: 8000,
      render: (t) => (
        <div className="flex h-full flex-col justify-center gap-5">
          <Step t={t} at={0}>
            <Kicker>Je rating</Kicker>
          </Step>
          {w.elio.delta != null ? (
            <>
              <Step t={t} at={400}>
                <p className="text-lg font-bold text-white/80">ELIO {w.elio.start} bij de start</p>
              </Step>
              <Step t={t} at={800}>
                <RatingChart t={t} at={900} points={w.elio.history.map((p) => p.rating)} />
              </Step>
              <Step t={t} at={2600}>
                <p className="text-[5.5rem] font-black leading-none">
                  {w.elio.delta > 0 ? "+" : w.elio.delta < 0 ? "−" : "±"}
                  <Count t={t} at={2600} to={Math.abs(w.elio.delta)} ms={900} />
                </p>
                <p className="text-xl font-bold">en je eindigde op {w.elio.end}</p>
              </Step>
            </>
          ) : (
            w.elio.end != null && (
              <Step t={t} at={400}>
                <p className="text-lg font-bold text-white/80">Je ELIO</p>
                <p className="text-[6rem] font-black leading-none">
                  <Count t={t} at={500} to={w.elio.end} ms={1500} />
                </p>
              </Step>
            )
          )}
          <div className="flex flex-wrap gap-3">
            {w.blitz.delta != null && (
              <Step t={t} at={4300}>
                <div className="rounded-2xl bg-white/15 px-4 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-white/70">Blitz-ELIO</p>
                  <p className="text-2xl font-black">
                    {w.blitz.delta > 0 ? "+" : ""}
                    {w.blitz.delta} <span className="text-base font-bold text-white/75">naar {w.blitz.end}</span>
                  </p>
                </div>
              </Step>
            )}
            {w.performance != null && (
              <Step t={t} at={5000}>
                <div className="rounded-2xl bg-white/15 px-4 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-white/70">Prestatierating</p>
                  <p className="text-2xl font-black">{w.performance}</p>
                </div>
              </Step>
            )}
          </div>
        </div>
      ),
    })
  }

  slides.push({
    key: "persona",
    bg: "from-fuchsia-900 via-purple-800 to-indigo-900",
    duration: 6500,
    render: (t) => (
      <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
        <Step t={t} at={0}>
          <Kicker>{firstName}, dit seizoen was jij</Kicker>
        </Step>
        <PersonaBadge t={t} at={1000} icon={PERSONA_ICON[w.persona.icon]} />
        <Step t={t} at={2200}>
          <h2 className="text-5xl font-black">{w.persona.title}</h2>
        </Step>
        <Step t={t} at={3000}>
          <p className="mx-auto max-w-sm text-lg font-semibold text-white/85">{w.persona.description}</p>
        </Step>
      </div>
    ),
  })

  return slides
}

/** Laatste slide: de samenvatting, met een knop om ze als afbeelding te downloaden. */
function SummarySlide({ t, w, name, onRestart }: { t: number; w: Wrapped; name: string; onRestart: () => void }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const PersonaI = PERSONA_ICON[w.persona.icon]

  const download = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const blob = await renderShareCard(w, name)
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `kskcolle-wrapped-${w.label}.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      setMessage("Gedownload. Deel hem gerust!")
    } catch {
      setMessage("Downloaden lukte niet, probeer opnieuw.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full flex-col justify-center gap-4">
      <Step t={t} at={0}>
        <Kicker>Jouw seizoen in één beeld</Kicker>
      </Step>
      <Step t={t} at={300}>
        <div className="rounded-3xl bg-white/10 p-5 ring-1 ring-white/20 backdrop-blur">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-pink-200">KSK Colle Wrapped · {w.label}</p>
          <p className="mt-1 text-2xl font-black">{name}</p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-amber-200">
            <PersonaI className="h-4 w-4" /> {w.persona.title}
          </p>
          <div className="mt-4 grid grid-cols-4 gap-2 text-center">
            {[
              [String(w.totals.games), "partijen"],
              [`${Math.round(w.totals.pct)}%`, "score"],
              [String(w.totals.wins), "zeges"],
              [String(w.longestWinStreak), "op rij"],
            ].map(([v, l]) => (
              <div key={l} className="rounded-xl bg-white/10 py-2">
                <p className="text-xl font-black tabular-nums">{v}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/65">{l}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-[3px]">
            {w.games.map((g, i) => (
              <span key={i} className="h-2.5 w-2.5 rounded-[2px]" style={{ background: RESULT_COLOR[g.score as 1 | 0.5 | 0] }} />
            ))}
          </div>
          <div className="mt-3 space-y-1 text-sm font-semibold text-white/90">
            {w.tournaments.map((tour) => (
              <p key={tour.tournamentId} className="flex justify-between gap-2">
                <span className="truncate">{shortName(tour)}</span>
                <span className="shrink-0 tabular-nums text-white/75">
                  {fmtPoints(tour.points)}/{tour.games}
                  {tour.rank != null && ` · ${tour.rank}e`}
                </span>
              </p>
            ))}
            {w.bestWin && (
              <p className="flex justify-between gap-2 pt-1">
                <span className="truncate">Beste zege: {w.bestWin.opponentName}</span>
                <span className="shrink-0 tabular-nums text-white/75">{w.bestWin.opponentRating ?? ""}</span>
              </p>
            )}
            {w.elio.delta != null && w.elio.delta !== 0 && (
              <p className="flex justify-between gap-2">
                <span>ELIO</span>
                <span className="tabular-nums text-white/75">
                  {w.elio.delta > 0 ? "+" : ""}
                  {w.elio.delta} → {w.elio.end}
                </span>
              </p>
            )}
          </div>
        </div>
      </Step>
      <Step t={t} at={900} className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={download}
          className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-black text-violet-900 shadow-lg transition hover:scale-105 disabled:opacity-60"
        >
          <Download className="h-4 w-4" /> {busy ? "Bezig…" : "Deel je Wrapped"}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-3 font-bold transition hover:bg-white/25"
        >
          <RotateCcw className="h-4 w-4" /> Opnieuw
        </button>
      </Step>
      {message && <p className="text-sm font-semibold text-white/85">{message}</p>}
    </div>
  )
}

/**
 * Wrapped als story: schermvullende slides met voortgangsbalkjes. Rechts tikken = verder,
 * links = terug, ingedrukt houden = pauze. Pijltjestoetsen, spatie en Escape werken ook.
 */
export default function WrappedStory({
  wrapped,
  name,
  closeHref,
}: {
  wrapped: Wrapped
  name: string
  closeHref: string
}) {
  const firstName = name.split(" ")[0]
  const slides = useMemo<Slide[]>(() => {
    const lines = hostLines(wrapped, firstName)
    return [
      ...buildSlides(wrapped, firstName),
      { key: "summary", bg: "from-indigo-950 via-violet-900 to-pink-800", duration: 2500, render: () => null },
    ].map((s) => ({ ...s, host: lines[s.key] }))
  }, [wrapped, firstName])

  const [index, setIndex] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const pressStart = useRef(0)
  const isLast = index === slides.length - 1
  const duration = stayOf(slides[index])

  useEffect(() => {
    setIndex(0)
    setElapsed(0)
  }, [wrapped.season])

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => Math.max(0, Math.min(slides.length - 1, i + delta)))
      setElapsed(0)
    },
    [slides.length],
  )

  // Klok van de huidige slide; op het einde naar de volgende (de samenvatting blijft staan)
  const elapsedRef = useRef(0)
  elapsedRef.current = elapsed
  useEffect(() => {
    if (paused || held) return
    let e = elapsedRef.current
    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      e += now - last
      last = now
      if (e >= duration) {
        if (isLast) {
          setElapsed(duration)
          return
        }
        go(1)
        return
      }
      setElapsed(e)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [index, duration, isLast, paused, held, go])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1)
      else if (e.key === "ArrowLeft") go(-1)
      else if (e.key === " ") {
        e.preventDefault()
        setPaused((p) => !p)
      } else if (e.key === "Escape") window.location.assign(closeHref)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go, closeHref])

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const slide = slides[index]
  const isInteractive = (el: EventTarget) => !!(el as HTMLElement).closest("button, a, select")

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-neutral-950 text-white">
      <div
        className={`relative h-full w-full touch-manipulation select-none overflow-hidden bg-gradient-to-br ${slide.bg} sm:h-[min(92vh,860px)] sm:w-[min(92vw,480px)] sm:rounded-3xl sm:shadow-2xl`}
        onPointerDown={(e) => {
          if (isInteractive(e.target)) return
          pressStart.current = Date.now()
          setHeld(true)
        }}
        onPointerUp={(e) => {
          setHeld(false)
          if (isInteractive(e.target) || isLast) return
          if (Date.now() - pressStart.current > 300) return
          const rect = e.currentTarget.getBoundingClientRect()
          go(e.clientX - rect.left < rect.width / 3 ? -1 : 1)
        }}
        onPointerLeave={() => setHeld(false)}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{ backgroundImage: "conic-gradient(#fff 25%, transparent 0 50%, #fff 0 75%, transparent 0)", backgroundSize: "56px 56px" }}
        />
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-black/20 blur-3xl" />

        <div className="absolute inset-x-0 top-0 z-10 flex gap-1 px-3 pt-3">
          {slides.map((s, i) => (
            <div key={s.key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              <div
                className="h-full rounded-full bg-white"
                style={{ width: i < index ? "100%" : i === index ? `${Math.min(1, elapsed / stayOf(s)) * 100}%` : "0%" }}
              />
            </div>
          ))}
        </div>
        <div className="absolute right-2 top-5 z-10 flex gap-1">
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
          <Link href={closeHref} className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Sluiten">
            <X className="h-5 w-5" />
          </Link>
        </div>

        <div key={slide.key} className={`absolute inset-0 overflow-y-auto px-7 pt-16 animate-in fade-in duration-500 ${slide.host ? "pb-44" : "pb-10"}`}>
          {isLast ? <SummarySlide t={elapsed} w={wrapped} name={name} onRestart={() => go(-slides.length)} /> : slide.render(elapsed)}
        </div>

        {slide.host && <Presenter key={`host-${slide.key}`} t={elapsed} host={slide.host} />}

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
