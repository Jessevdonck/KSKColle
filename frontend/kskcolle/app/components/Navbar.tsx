"use client"

import Link from "next/link"
import {
  Home,
  Users,
  Trophy,
  BarChartBigIcon as ChartColumnBig,
  CalendarDays,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  Globe,
  PersonStanding,
  BookOpen,
  History,
  Puzzle,
} from "lucide-react"
import { type ReactNode, useState, useEffect, useMemo } from "react"
import { usePathname } from "next/navigation"
import LoginSheet from "./LoginSheet"
import { useAuth } from "../contexts/auth"
import ProfileDropdown from "./ProfileDropdown"
import useUnreadNotifications from "../../components/useUnreadNotifications"
import useSWR from "swr"
import { getAll } from "../api/index"

// Google Drive-album "Foto's Jeugdwerking" op de fotopagina
const YOUTH_PHOTOS_ALBUM = "/photos/1cc466kF5jK0SAkWVfx0DBlwmPG6Heynv"

interface Tournament {
  tournament_id: number
  naam: string
  finished: boolean
  rounds: Array<{
    ronde_datum: Date
  }>
}

function isBlitzTournament(naam: string): boolean {
  const name = naam.toLowerCase()
  return (
    name.includes('blitz') ||
    name.includes('snel') ||
    name.includes('snelschaak') ||
    name.includes('blitzkampioenschap')
  )
}

function getLastRoundDate(tournament: Tournament): Date | null {
  const sortedRounds = [...tournament.rounds].sort((a, b) => {
    const dateA = new Date(a.ronde_datum).getTime()
    const dateB = new Date(b.ronde_datum).getTime()
    return dateB - dateA
  })
  return sortedRounds.length > 0 ? new Date(sortedRounds[0].ronde_datum) : null
}

function pickLatestTournament(
  current: Tournament | null,
  currentDate: Date | null,
  candidate: Tournament,
  candidateDate: Date | null,
): Tournament {
  if (!current) return candidate
  if (candidateDate && currentDate && candidateDate > currentDate) return candidate
  if (!currentDate && candidateDate) return candidate
  if (!currentDate && !candidateDate && candidate.tournament_id > current.tournament_id) {
    return candidate
  }
  return current
}

export default function Navbar() {
  const { isAuthed } = useAuth()
  const unreadCount = useUnreadNotifications(isAuthed)
  const pathname = usePathname()
  const [isClient, setIsClient] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isMobileAboutOpen, setIsMobileAboutOpen] = useState(false)
  const [isMobileYouthOpen, setIsMobileYouthOpen] = useState(false)
  const [isMobileTournamentOpen, setIsMobileTournamentOpen] = useState(false)
  const [isMobileLinksOpen, setIsMobileLinksOpen] = useState(false)
  const [isMobileHistoryOpen, setIsMobileHistoryOpen] = useState(false)

  // Home is only "active" on an exact match; every other top-level item is
  // active on its own route and any nested route below it.
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)
  const isGroupActive = (prefixes: string[]) =>
    prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  const navTriggerClass = (active: boolean) =>
    `flex items-center gap-1.5 whitespace-nowrap font-medium transition-colors text-sm px-2 2xl:px-2.5 py-1.5 rounded-md cursor-pointer ${
      active ? "bg-mainAccent/10 text-mainAccent" : "hover:bg-mainAccent/10 hover:text-mainAccent"
    }`
  const navLinkClass = (href: string) => navTriggerClass(isActive(href)).replace(" cursor-pointer", "")

  // Fetch tournaments for navbar shortcuts (herfst, lente, blitz, zomer)
  const { data: tournaments = [] } = useSWR<Tournament[]>(
    'tournament?active=true&is_youth=false',
    getAll,
    { dedupingInterval: 10 * 60 * 1000 }, // 10 minutes
  )

  const { latestHerfst, latestLente, latestBlitz, latestZomer } = useMemo(() => {
    let latestHerfst: Tournament | null = null
    let latestLente: Tournament | null = null
    let latestZomer: Tournament | null = null
    let latestHerfstDate: Date | null = null
    let latestLenteDate: Date | null = null
    let latestZomerDate: Date | null = null

    const blitzEditions = new Map<
      string,
      { representative: Tournament; lastRoundDate: Date | null }
    >()

    tournaments.forEach((tournament) => {
      const name = tournament.naam.toLowerCase()
      const isHerfst = name.includes('herfst') || name.includes('herfstcompetitie')
      const isLente = name.includes('lente') || name.includes('lentecompetitie')
      const isZomer = name.includes('zomer')
      const lastRoundDate = getLastRoundDate(tournament)

      if (isHerfst) {
        latestHerfst = pickLatestTournament(latestHerfst, latestHerfstDate, tournament, lastRoundDate)
        if (latestHerfst === tournament) latestHerfstDate = lastRoundDate
      }

      if (isLente) {
        latestLente = pickLatestTournament(latestLente, latestLenteDate, tournament, lastRoundDate)
        if (latestLente === tournament) latestLenteDate = lastRoundDate
      }

      if (isZomer) {
        latestZomer = pickLatestTournament(latestZomer, latestZomerDate, tournament, lastRoundDate)
        if (latestZomer === tournament) latestZomerDate = lastRoundDate
      }

      if (isBlitzTournament(tournament.naam)) {
        const editionKey = tournament.naam
        const existing = blitzEditions.get(editionKey)
        if (!existing) {
          blitzEditions.set(editionKey, { representative: tournament, lastRoundDate })
        } else {
          if (
            lastRoundDate &&
            (!existing.lastRoundDate || lastRoundDate > existing.lastRoundDate)
          ) {
            existing.lastRoundDate = lastRoundDate
          }
          if (tournament.tournament_id < existing.representative.tournament_id) {
            existing.representative = tournament
          }
        }
      }
    })

    let latestBlitz: Tournament | null = null
    let latestBlitzDate: Date | null = null
    for (const edition of blitzEditions.values()) {
      latestBlitz = pickLatestTournament(
        latestBlitz,
        latestBlitzDate,
        edition.representative,
        edition.lastRoundDate,
      )
      if (latestBlitz === edition.representative) latestBlitzDate = edition.lastRoundDate
    }

    return { latestHerfst, latestLente, latestBlitz, latestZomer }
  }, [tournaments])

  useEffect(() => {
    setIsClient(true)
  }, [])

  // Close mobile menu when route changes
  useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [pathname])

  // Subtle shadow once the page scrolls, so the bar reads as "floating" over content
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  if (!isClient) {
    return null
  }

  return (
    <nav
      className={`bg-surface/95 backdrop-blur-sm text-textColor px-4 py-3 sticky top-0 z-50 transition-shadow duration-200 ${
        isScrolled ? "shadow-md" : "shadow-sm"
      }`}
    >
      <div className="container mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <img 
            src="/images/logo.png" 
            alt="KSK Colle Logo" 
            width={32} 
            height={32} 
            className="object-contain"
          />
          <span className="text-lg 2xl:text-xl font-bold text-textColor whitespace-nowrap">KSK Colle</span>
        </Link>

        <div className="hidden xl:flex items-center gap-0.5 2xl:gap-1">
          {/* Home */}
          <Link href="/" className={navLinkClass("/")}>
            <Home size={14} className="hidden 2xl:block shrink-0" />
            <span>Home</span>
          </Link>

          {/* About Us Dropdown */}
          <div className="relative group">
            <div className={navTriggerClass(isGroupActive(["/about", "/locatie", "/photos", "/articles", "/contact"]))}>
              <Users size={14} className="hidden 2xl:block shrink-0" />
              <span>Over Ons</span>
              <ChevronDown size={12} className="group-hover:rotate-180 transition-transform duration-200" />
            </div>
            <div className="absolute top-full left-0 mt-1 w-48 bg-surface border border-gray-100 rounded-xl shadow-xl ring-1 ring-black/5 opacity-0 invisible -translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50">
              <div className="py-2">
                <Link href="/about" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Club Info
                </Link>
                <Link href="/locatie" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Locatie
                </Link>
                <Link href="/contact" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Contact
                </Link>
                <Link href="/photos" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Foto&apos;s
                </Link>
                <Link href="/articles" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Artikels
                </Link>
                <a href="https://frbe-kbsb.odoo.com/nl/players?club_name=KSK+Edg.+Colle+Sint-Niklaas+(410)" target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  FIDE Elo KSK Colle
                </a>
              </div>
            </div>
          </div>

          {/* Kalender */}
          <Link href="/calendar" className={navLinkClass("/calendar")}>
            <CalendarDays size={14} className="hidden 2xl:block shrink-0" />
            <span>Kalender</span>
          </Link>

          {/* Tournaments Dropdown */}
          <div className="relative group">
            <div className={navTriggerClass(isGroupActive(["/toernooien", "/rapidtoernooi"]))}>
              <Trophy size={14} className="hidden 2xl:block shrink-0" />
              <span>Toernooien</span>
              <ChevronDown size={12} className="group-hover:rotate-180 transition-transform duration-200" />
            </div>
            <div className="absolute top-full left-0 mt-1 w-56 bg-surface border border-gray-100 rounded-xl shadow-xl ring-1 ring-black/5 opacity-0 invisible -translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50">
              <div className="py-2">
                <Link href="/toernooien" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Interne toernooien
                </Link>
                <Link href="/toernooien/megaschaak" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Megaschaak
                </Link>
                <Link href="/toernooien/reglement" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Reglementen
                </Link>
                <a href="https://www.schaakligaoostvlaanderen.be/ovic" target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Oost-Vlaamse Interclub
                </a>
                <a href="https://interclub.web.app/club/410/players" target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Interclub
                </a>
                {(latestHerfst || latestLente || latestBlitz || latestZomer) && (
                  <>
                    <div className="border-t border-gray-100 my-2"></div>
                    {latestHerfst && (
                      <Link href={`/toernooien/${latestHerfst.tournament_id}`} className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                        Herfstcompetitie
                      </Link>
                    )}
                    {latestLente && (
                      <Link href={`/toernooien/${latestLente.tournament_id}`} className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                        Lentecompetitie
                      </Link>
                    )}
                    {latestBlitz && (
                      <Link href={`/toernooien/${latestBlitz.tournament_id}`} className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                        Blitzkampioenschap
                      </Link>
                    )}
                    {latestZomer && (
                      <Link href={`/toernooien/${latestZomer.tournament_id}`} className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                        Zomertoernooi
                      </Link>
                    )}
                    <div className="border-t border-gray-100 my-2"></div>
                    <Link href="/rapidtoernooi" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                      Rapidtoernooi Volwassenen
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Spelers */}
          <Link href="/spelers" className={navLinkClass("/spelers")}>
            <ChartColumnBig size={14} className="hidden 2xl:block shrink-0" />
            <span>Spelers</span>
          </Link>

          {/* Schaaklessen */}
          <Link href="/schaaklessen" className={navLinkClass("/schaaklessen")}>
            <BookOpen size={14} className="hidden 2xl:block shrink-0" />
            <span>Schaaklessen</span>
          </Link>

          {/* Historiek Dropdown */}
          <div className="relative group">
            <div className={navTriggerClass(isGroupActive(["/erelijsten", "/historiek", "/nationale-elo", "/interviews"]))}>
              <History size={14} className="hidden 2xl:block shrink-0" />
              <span>Historiek</span>
              <ChevronDown size={12} className="group-hover:rotate-180 transition-transform duration-200" />
            </div>
            <div className="absolute top-full left-0 mt-1 w-56 bg-surface border border-gray-100 rounded-xl shadow-xl ring-1 ring-black/5 opacity-0 invisible -translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50">
              <div className="py-2">
                <Link href="/erelijsten" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Erelijsten
                </Link>
                <Link href="/historiek/documenten" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Historische Documenten
                </Link>
                <Link href="/nationale-elo" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Nationaal ELO Archief
                </Link>
                <Link href="/interviews" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Interviews met Clubleden
                </Link>
              </div>
            </div>
          </div>

          {/* Puzzels */}
          {isAuthed && (
            <Link href="/puzzels" className={navLinkClass("/puzzels")}>
              <Puzzle size={14} className="hidden 2xl:block shrink-0" />
              <span>Puzzels</span>
            </Link>
          )}

          {/* External Links Dropdown */}
          <div className="relative group">
            <div className={navTriggerClass(false)}>
              <Globe size={14} className="hidden 2xl:block shrink-0" />
              <span>Links</span>
              <ChevronDown size={12} className="group-hover:rotate-180 transition-transform duration-200" />
            </div>
            <div className="absolute top-full left-0 mt-1 w-48 bg-surface border border-gray-100 rounded-xl shadow-xl ring-1 ring-black/5 opacity-0 invisible -translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50">
              <div className="py-2">
                <a href="https://blog.frbe-kbsb-ksb.be/nl/" target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  KBSB
                </a>
                <a href="https://blog.frbe-kbsb-ksb.be/nl/kalender/" target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  KBSB Toernooien
                </a>
                <a href="https://www.fide.com/" target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  FIDE
                </a>
                <a href="https://www.vlaamseschaakfederatie.be/" target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  VSF
                </a>
                <a href="https://www.schaakligaoostvlaanderen.be/" target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Liga Oost-Vlaanderen
                </a>
              </div>
            </div>
          </div>

          {/* Jeugd werking: apart gezet als eigen "afdeling" */}
          <span aria-hidden className="mx-1.5 2xl:mx-2 h-5 w-px bg-gray-200" />
          <div className="relative group">
            <div
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-sm font-semibold cursor-pointer transition-colors ${
                isGroupActive(["/youth"])
                  ? "border-mainAccent bg-mainAccent text-white"
                  : "border-mainAccent/40 bg-mainAccent/10 text-mainAccent hover:bg-mainAccent/20"
              }`}
            >
              <PersonStanding size={14} className="shrink-0" />
              <span>Jeugd</span>
              <ChevronDown size={12} className="group-hover:rotate-180 transition-transform duration-200" />
            </div>
            <div className="absolute top-full right-0 mt-1 w-64 bg-surface border border-gray-100 rounded-xl shadow-xl ring-1 ring-black/5 opacity-0 invisible -translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50">
              <div className="py-2">
                <Link href="/youth/info" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Info
                </Link>
                <Link href="/youth/leden" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Jeugdleden
                </Link>
                <Link href="/youth/calendar" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Kalender
                </Link>
                <Link href="/youth/tournaments" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Jeugdkampioenschap
                </Link>
                <Link href="/youth/zomerkampen" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Zomerkampen
                </Link>
                <Link href="/youth/info-ovjk-2025" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Info OVJK 2026
                </Link>
                <Link href="/youth/sponsoring-ovjk-2025" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Sponsoring OVJK 2026
                </Link>
                <a href="https://sites.google.com/view/vlaams-jeugdschaakcriterium/homepage" target="_blank" rel="noopener noreferrer" className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Vlaams Jeugdschaakcriterium
                </a>
                <Link href={YOUTH_PHOTOS_ALBUM} className="block px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                  Foto&apos;s Jeugdwerking
                </Link>
              </div>
            </div>
          </div>

        </div>

        <div className="xl:hidden flex items-center gap-1">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="relative text-textColor hover:text-mainAccent hover:bg-mainAccent/10 transition-colors p-2 rounded-md"
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            {isAuthed && unreadCount > 0 && !isMobileMenuOpen && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-white" />
            )}
          </button>
        </div>

        <div className="hidden xl:flex items-center shrink-0 pl-2">
          {isAuthed ? <ProfileDropdown /> : <LoginSheet />}
        </div>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="xl:hidden absolute top-full left-0 right-0 bg-surface shadow-xl rounded-b-2xl border-t border-gray-100 max-h-[calc(100vh-80px)] flex flex-col">
          {/* Scrollable Menu Content */}
          <div className="overflow-y-auto flex-1">
            <div className="container mx-auto py-4 space-y-4">
              {/* Home */}
              <NavItem href="/" icon={<Home size={18} />} text="Home" onClick={() => setIsMobileMenuOpen(false)} />
              
            {/* Mobile About Us Dropdown */}
            <div className="space-y-2">
              <button
                onClick={() => setIsMobileAboutOpen(!isMobileAboutOpen)}
                className="flex items-center justify-between w-full font-medium text-gray-800 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2.5 rounded-lg"
              >
                <div className="flex items-center space-x-2">
                  <Users size={18} />
                  <span>Over Ons</span>
                </div>
                {isMobileAboutOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {isMobileAboutOpen && (
                <div className="ml-4 space-y-0.5 border-l border-gray-100 pl-2">
                  <Link
                    href="/about"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Club Info
                  </Link>
                  <Link
                    href="/locatie"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Locatie
                  </Link>
                  <Link
                    href="/contact"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Contact
                  </Link>
                  <Link
                    href="/photos"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Foto&apos;s
                  </Link>
                  <Link
                    href="/articles"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Artikels
                  </Link>
                  <a
                    href="https://frbe-kbsb.odoo.com/nl/players?club_name=KSK+Edg.+Colle+Sint-Niklaas+(410)"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    FIDE Elo KSK Colle
                  </a>
                </div>
              )}
            </div>

            {/* Mobile Kalender */}
            <NavItem href="/calendar" icon={<CalendarDays size={18} />} text="Kalender" onClick={() => setIsMobileMenuOpen(false)} />

            {/* Mobile Tournaments Dropdown */}
            <div className="space-y-2">
              <button
                onClick={() => setIsMobileTournamentOpen(!isMobileTournamentOpen)}
                className="flex items-center justify-between w-full font-medium text-gray-800 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2.5 rounded-lg"
              >
                <div className="flex items-center space-x-2">
                  <Trophy size={18} />
                  <span>Toernooien</span>
                </div>
                {isMobileTournamentOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {isMobileTournamentOpen && (
                <div className="ml-4 space-y-0.5 border-l border-gray-100 pl-2">
                  <Link
                    href="/toernooien"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Interne toernooien
                  </Link>
                  <Link
                    href="/toernooien/megaschaak"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Megaschaak
                  </Link>
                  <Link
                    href="/toernooien/reglement"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Reglementen
                  
                  </Link>
                  <a
                    href="https://www.schaakligaoostvlaanderen.be/ovic"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Oost-Vlaamse Interclub
                  </a>
                  <a
                    href="https://interclub.web.app/club/410/players"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Interclub
                  </a>
                  {(latestHerfst || latestLente || latestBlitz || latestZomer) && (
                    <>
                      <div className="border-t border-gray-200 my-2"></div>
                      {latestHerfst && (
                        <Link
                          href={`/toernooien/${latestHerfst.tournament_id}`}
                          className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          Herfstcompetitie
                        </Link>
                      )}
                      {latestLente && (
                        <Link
                          href={`/toernooien/${latestLente.tournament_id}`}
                          className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          Lentecompetitie
                        </Link>
                      )}
                      {latestBlitz && (
                        <Link
                          href={`/toernooien/${latestBlitz.tournament_id}`}
                          className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          Blitzkampioenschap
                        </Link>
                      )}
                      {latestZomer && (
                        <Link
                          href={`/toernooien/${latestZomer.tournament_id}`}
                          className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          Zomertoernooi
                        </Link>
                      )}
                      <div className="border-t border-gray-200 my-2"></div>
                      <Link
                        href="/rapidtoernooi"
                        className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        Rapidtoernooi Volwassenen
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Spelers */}
            <NavItem href="/spelers" icon={<ChartColumnBig size={18} />} text="Spelers" onClick={() => setIsMobileMenuOpen(false)} />

            {/* Mobile Schaaklessen */}
            <NavItem href="/schaaklessen" icon={<BookOpen size={18} />} text="Schaaklessen" onClick={() => setIsMobileMenuOpen(false)} />

            {/* Mobile Historiek Dropdown */}
            <div className="space-y-2">
              <button
                onClick={() => setIsMobileHistoryOpen(!isMobileHistoryOpen)}
                className="flex items-center justify-between w-full font-medium text-gray-800 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2.5 rounded-lg"
              >
                <div className="flex items-center space-x-2">
                  <History size={18} />
                  <span>Historiek</span>
                </div>
                {isMobileHistoryOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {isMobileHistoryOpen && (
                <div className="ml-4 space-y-0.5 border-l border-gray-100 pl-2">
                  <Link
                    href="/erelijsten"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Erelijsten
                  </Link>
                  <Link
                    href="/historiek/documenten"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Historische Documenten
                  </Link>
                  <Link
                    href="/nationale-elo"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Nationaal ELO Archief
                  </Link>
                  <Link
                    href="/interviews"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Interviews met Clubleden
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile Puzzels */}
            {isAuthed && (
              <NavItem href="/puzzels" icon={<Puzzle size={18} />} text="Puzzels" onClick={() => setIsMobileMenuOpen(false)} />
            )}

            {/* Mobile External Links Dropdown */}
            <div className="space-y-2">
              <button
                onClick={() => setIsMobileLinksOpen(!isMobileLinksOpen)}
                className="flex items-center justify-between w-full font-medium text-gray-800 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2.5 rounded-lg"
              >
                <div className="flex items-center space-x-2">
                  <Globe size={18} />
                  <span>Links</span>
                </div>
                {isMobileLinksOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {isMobileLinksOpen && (
                <div className="ml-4 space-y-0.5 border-l border-gray-100 pl-2">
                  <a
                    href="https://blog.frbe-kbsb-ksb.be/nl/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    KBSB
                  </a>
                  <a
                    href="https://blog.frbe-kbsb-ksb.be/nl/kalender/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    KBSB Toernooien
                  </a>
                  <a
                    href="https://www.fide.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    FIDE
                  </a>
                  <a
                    href="https://www.vlaamseschaakfederatie.be/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    VSF
                  </a>
                  <a
                    href="https://www.schaakligaoostvlaanderen.be/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Liga Oost-Vlaanderen
                  </a>
                </div>
              )}
            </div>

            {/* Mobile Youth Dropdown: apart gezet als eigen "afdeling" */}
            <div className="space-y-2 border-t border-gray-100 pt-4">
              <button
                onClick={() => setIsMobileYouthOpen(!isMobileYouthOpen)}
                className="flex items-center justify-between w-full font-semibold text-mainAccent bg-mainAccent/10 border border-mainAccent/30 hover:bg-mainAccent/20 transition-colors px-3 py-2.5 rounded-lg"
              >
                <div className="flex items-center space-x-2">
                  <PersonStanding size={18} />
                  <span>Jeugd</span>
                </div>
                {isMobileYouthOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {isMobileYouthOpen && (
                <div className="ml-4 space-y-0.5 border-l border-gray-100 pl-2">
                  <Link
                    href="/youth/info"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Info
                  </Link>
                  <Link
                    href="/youth/leden"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Jeugdleden
                  </Link>
                  <Link
                    href="/youth/calendar"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Kalender
                  </Link>
                  <Link
                    href="/youth/tournaments"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Jeugdkampioenschap
                  </Link>
                  <Link
                    href="/youth/zomerkampen"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Zomerkampen
                  </Link>
                  <Link
                    href="/youth/info-ovjk-2025"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Info OVJK 2026
                  </Link>
                  <Link
                    href="/youth/sponsoring-ovjk-2025"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Sponsoring OVJK 2026
                  </Link>
                  <a
                    href="https://sites.google.com/view/vlaams-jeugdschaakcriterium/homepage"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Vlaams Jeugdschaakcriterium
                  </a>
                  <Link
                    href={YOUTH_PHOTOS_ALBUM}
                    className="block font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Foto&apos;s Jeugdwerking
                  </Link>
                </div>
              )}
            </div>

          </div>
          </div>

          {/* Profile - Fixed at bottom */}
          <div className="border-t border-gray-100 bg-surface px-4 py-3 flex items-center gap-3 sticky bottom-0 z-10">
            {isAuthed ? (
              <>
                <ProfileDropdown />
                <span className="text-sm font-medium text-gray-700 flex-1">
                  {isAuthed && typeof window !== 'undefined' && localStorage.getItem('user')
                    ? JSON.parse(localStorage.getItem('user') || '{}')?.voornaam || 'Profiel'
                    : 'Profiel'}
                </span>
              </>
            ) : (
              <LoginSheet />
            )}
          </div>
        </div>
      )}
    </nav>
  )
}
interface NavItemProps {
  href: string
  icon: ReactNode
  text: string
  onClick?: () => void
}

function NavItem({ href, icon, text, onClick }: NavItemProps) {
  const pathname = usePathname()
  const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)
  return (
    <Link
      href={href}
      className={`flex items-center gap-2.5 font-medium transition-colors px-3 py-2.5 rounded-lg ${
        active ? "bg-mainAccent/10 text-mainAccent" : "hover:bg-mainAccent/10 hover:text-mainAccent"
      }`}
      onClick={onClick}
    >
      {icon}
      <span>{text}</span>
    </Link>
  )
}

