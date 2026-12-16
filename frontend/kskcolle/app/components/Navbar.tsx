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
  Mail,
  ScrollText,
  UsersRound,
  Archive,
  Swords,
  Timer,
  type LucideIcon,
} from "lucide-react"
import { type ReactNode, useState, useEffect } from "react"
import { usePathname } from "next/navigation"
import LoginSheet from "./LoginSheet"
import { useAuth } from "../contexts/auth"
import ProfileDropdown from "./ProfileDropdown"
import useUnreadNotifications from "../../components/useUnreadNotifications"
import { SERIES } from "@/lib/tournamentSeries"
import { SERIES_ICONS } from "../toernooien/components/SeriesNav"

// Google Drive-album "Foto's Jeugdwerking" op de fotopagina
const YOUTH_PHOTOS_ALBUM = "/photos/1cc466kF5jK0SAkWVfx0DBlwmPG6Heynv"

/** Overige toernooilinks onder de clubcompetities in het menu */
const TOURNAMENT_LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/toernooien/reglement", label: "Reglementen", icon: ScrollText },
  { href: "/toernooien/megaschaak", label: "Megaschaak", icon: UsersRound },
  { href: "/toernooien/archief", label: "Toernooiarchief", icon: Archive },
]

/** Laatste groep: interclub (externe site) en het rapidtoernooi */
const OTHER_LINKS: { href: string; label: string; icon: LucideIcon; external: boolean }[] = [
  { href: "https://interclub.web.app/club/410/players", label: "Interclub", icon: Swords, external: true },
  { href: "/rapidtoernooi", label: "Rapidtoernooi Volwassenen", icon: Timer, external: false },
]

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

  // De huidige pagina wordt bewust niet gemarkeerd; enkel een hover-effect.
  const NAV_LINK_CLASS =
    "flex items-center gap-1.5 whitespace-nowrap font-medium transition-colors text-sm px-2 2xl:px-2.5 py-1.5 rounded-md hover:bg-mainAccent/10 hover:text-mainAccent"
  const NAV_TRIGGER_CLASS = `${NAV_LINK_CLASS} cursor-pointer`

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
          <Link href="/" className={NAV_LINK_CLASS}>
            <Home size={14} className="hidden 2xl:block shrink-0" />
            <span>Home</span>
          </Link>

          {/* About Us Dropdown */}
          <div className="relative group">
            <div className={NAV_TRIGGER_CLASS}>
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
          <Link href="/calendar" className={NAV_LINK_CLASS}>
            <CalendarDays size={14} className="hidden 2xl:block shrink-0" />
            <span>Kalender</span>
          </Link>

          {/* Tournaments Dropdown */}
          <div className="relative group">
            <div className={NAV_TRIGGER_CLASS}>
              <Trophy size={14} className="hidden 2xl:block shrink-0" />
              <span>Toernooien</span>
              <ChevronDown size={12} className="group-hover:rotate-180 transition-transform duration-200" />
            </div>
            <div className="absolute top-full left-0 mt-1 w-64 bg-surface border border-gray-100 rounded-xl shadow-xl ring-1 ring-black/5 opacity-0 invisible -translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50">
              <div className="py-2">
                <div className="px-4 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400">Clubcompetities</div>
                {SERIES.map((series) => {
                  const Icon = SERIES_ICONS[series.key]
                  return (
                    <Link
                      key={series.key}
                      href={`/toernooien/${series.slug}`}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors"
                    >
                      <Icon size={15} className="shrink-0 text-mainAccent" />
                      {series.name}
                    </Link>
                  )
                })}
                <div className="border-t border-gray-100 my-2"></div>
                {TOURNAMENT_LINKS.map((link) => (
                  <Link key={link.href} href={link.href} className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                    <link.icon size={15} className="shrink-0 text-mainAccent" />
                    {link.label}
                  </Link>
                ))}
                <div className="border-t border-gray-100 my-2"></div>
                {OTHER_LINKS.map((link) =>
                  link.external ? (
                    <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                      <link.icon size={15} className="shrink-0 text-mainAccent" />
                      {link.label}
                    </a>
                  ) : (
                    <Link key={link.href} href={link.href} className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 rounded-md mx-1 hover:bg-mainAccent/10 hover:text-mainAccent transition-colors">
                      <link.icon size={15} className="shrink-0 text-mainAccent" />
                      {link.label}
                    </Link>
                  ),
                )}
              </div>
            </div>
          </div>

          {/* Spelers */}
          <Link href="/spelers" className={NAV_LINK_CLASS}>
            <ChartColumnBig size={14} className="hidden 2xl:block shrink-0" />
            <span>Spelers</span>
          </Link>

          {/* Schaaklessen */}
          <Link href="/schaaklessen" className={NAV_LINK_CLASS}>
            <BookOpen size={14} className="hidden 2xl:block shrink-0" />
            <span>Schaaklessen</span>
          </Link>

          {/* Historiek Dropdown */}
          <div className="relative group">
            <div className={NAV_TRIGGER_CLASS}>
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
            <Link href="/puzzels" className={NAV_LINK_CLASS}>
              <Puzzle size={14} className="hidden 2xl:block shrink-0" />
              <span>Puzzels</span>
            </Link>
          )}

          {/* External Links Dropdown */}
          <div className="relative group">
            <div className={NAV_TRIGGER_CLASS}>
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
              className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-mainAccent/40 bg-mainAccent/10 px-3 py-1 text-sm font-semibold text-mainAccent cursor-pointer transition-colors hover:bg-mainAccent/20"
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
          <ContactIcon onClick={() => setIsMobileMenuOpen(false)} />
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

        <div className="hidden xl:flex items-center gap-1 shrink-0 pl-2">
          <ContactIcon />
          {isAuthed ? <ProfileDropdown /> : <LoginSheet />}
        </div>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="xl:hidden absolute top-full left-0 right-0 bg-surface shadow-xl rounded-b-2xl border-t border-gray-100 max-h-[calc(100dvh-64px)] flex flex-col">
          {/* Scrollable Menu Content */}
          <div className="overflow-y-auto flex-1">
            <div className="container mx-auto px-2 py-2 space-y-0.5">
              {/* Home */}
              <NavItem href="/" icon={<Home size={17} />} text="Home" onClick={() => setIsMobileMenuOpen(false)} />
              
            {/* Mobile About Us Dropdown */}
            <div>
              <button
                onClick={() => setIsMobileAboutOpen(!isMobileAboutOpen)}
                className="flex items-center justify-between w-full text-[15px] font-medium text-gray-800 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
              >
                <div className="flex items-center gap-2.5">
                  <Users size={17} />
                  <span>Over Ons</span>
                </div>
                {isMobileAboutOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {isMobileAboutOpen && (
                <div className="ml-5 mb-1 border-l border-gray-100 pl-2">
                  <Link
                    href="/about"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Club Info
                  </Link>
                  <Link
                    href="/locatie"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Locatie
                  </Link>
                  <Link
                    href="/contact"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Contact
                  </Link>
                  <Link
                    href="/photos"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Foto&apos;s
                  </Link>
                  <Link
                    href="/articles"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Artikels
                  </Link>
                  <a
                    href="https://frbe-kbsb.odoo.com/nl/players?club_name=KSK+Edg.+Colle+Sint-Niklaas+(410)"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    FIDE Elo KSK Colle
                  </a>
                </div>
              )}
            </div>

            {/* Mobile Kalender */}
            <NavItem href="/calendar" icon={<CalendarDays size={17} />} text="Kalender" onClick={() => setIsMobileMenuOpen(false)} />

            {/* Mobile Tournaments Dropdown */}
            <div>
              <button
                onClick={() => setIsMobileTournamentOpen(!isMobileTournamentOpen)}
                className="flex items-center justify-between w-full text-[15px] font-medium text-gray-800 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
              >
                <div className="flex items-center gap-2.5">
                  <Trophy size={17} />
                  <span>Toernooien</span>
                </div>
                {isMobileTournamentOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {isMobileTournamentOpen && (
                <div className="ml-5 mb-1 border-l border-gray-100 pl-2">
                  {SERIES.map((series) => {
                    const Icon = SERIES_ICONS[series.key]
                    return (
                      <Link
                        key={series.key}
                        href={`/toernooien/${series.slug}`}
                        className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <Icon size={14} className="shrink-0 text-mainAccent" />
                        {series.name}
                      </Link>
                    )
                  })}
                  <div className="border-t border-gray-200 my-1"></div>
                  {TOURNAMENT_LINKS.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      <link.icon size={14} className="shrink-0 text-mainAccent" />
                      {link.label}
                    </Link>
                  ))}
                  <div className="border-t border-gray-200 my-1"></div>
                  {OTHER_LINKS.map((link) =>
                    link.external ? (
                      <a
                        key={link.href}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <link.icon size={14} className="shrink-0 text-mainAccent" />
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        key={link.href}
                        href={link.href}
                        className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <link.icon size={14} className="shrink-0 text-mainAccent" />
                        {link.label}
                      </Link>
                    ),
                  )}
                </div>
              )}
            </div>

            {/* Mobile Spelers */}
            <NavItem href="/spelers" icon={<ChartColumnBig size={17} />} text="Spelers" onClick={() => setIsMobileMenuOpen(false)} />

            {/* Mobile Schaaklessen */}
            <NavItem href="/schaaklessen" icon={<BookOpen size={17} />} text="Schaaklessen" onClick={() => setIsMobileMenuOpen(false)} />

            {/* Mobile Historiek Dropdown */}
            <div>
              <button
                onClick={() => setIsMobileHistoryOpen(!isMobileHistoryOpen)}
                className="flex items-center justify-between w-full text-[15px] font-medium text-gray-800 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
              >
                <div className="flex items-center gap-2.5">
                  <History size={17} />
                  <span>Historiek</span>
                </div>
                {isMobileHistoryOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {isMobileHistoryOpen && (
                <div className="ml-5 mb-1 border-l border-gray-100 pl-2">
                  <Link
                    href="/erelijsten"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Erelijsten
                  </Link>
                  <Link
                    href="/historiek/documenten"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Historische Documenten
                  </Link>
                  <Link
                    href="/nationale-elo"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Nationaal ELO Archief
                  </Link>
                  <Link
                    href="/interviews"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Interviews met Clubleden
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile Puzzels */}
            {isAuthed && (
              <NavItem href="/puzzels" icon={<Puzzle size={17} />} text="Puzzels" onClick={() => setIsMobileMenuOpen(false)} />
            )}

            {/* Mobile External Links Dropdown */}
            <div>
              <button
                onClick={() => setIsMobileLinksOpen(!isMobileLinksOpen)}
                className="flex items-center justify-between w-full text-[15px] font-medium text-gray-800 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-2 rounded-lg"
              >
                <div className="flex items-center gap-2.5">
                  <Globe size={17} />
                  <span>Links</span>
                </div>
                {isMobileLinksOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {isMobileLinksOpen && (
                <div className="ml-5 mb-1 border-l border-gray-100 pl-2">
                  <a
                    href="https://blog.frbe-kbsb-ksb.be/nl/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    KBSB
                  </a>
                  <a
                    href="https://blog.frbe-kbsb-ksb.be/nl/kalender/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    KBSB Toernooien
                  </a>
                  <a
                    href="https://www.fide.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    FIDE
                  </a>
                  <a
                    href="https://www.vlaamseschaakfederatie.be/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    VSF
                  </a>
                  <a
                    href="https://www.schaakligaoostvlaanderen.be/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Liga Oost-Vlaanderen
                  </a>
                </div>
              )}
            </div>

            {/* Mobile Youth Dropdown: apart gezet als eigen "afdeling" */}
            <div className="mt-1.5 border-t border-gray-100 pt-1.5">
              <button
                onClick={() => setIsMobileYouthOpen(!isMobileYouthOpen)}
                className="flex items-center justify-between w-full text-[15px] font-semibold text-mainAccent bg-mainAccent/10 border border-mainAccent/30 hover:bg-mainAccent/20 transition-colors px-3 py-2 rounded-lg"
              >
                <div className="flex items-center gap-2.5">
                  <PersonStanding size={17} />
                  <span>Jeugd</span>
                </div>
                {isMobileYouthOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {isMobileYouthOpen && (
                <div className="ml-5 mb-1 border-l border-gray-100 pl-2">
                  <Link
                    href="/youth/info"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Info
                  </Link>
                  <Link
                    href="/youth/leden"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Jeugdleden
                  </Link>
                  <Link
                    href="/youth/calendar"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Kalender
                  </Link>
                  <Link
                    href="/youth/tournaments"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Jeugdkampioenschap
                  </Link>
                  <Link
                    href="/youth/zomerkampen"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Zomerkampen
                  </Link>
                  <Link
                    href="/youth/info-ovjk-2025"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Info OVJK 2026
                  </Link>
                  <Link
                    href="/youth/sponsoring-ovjk-2025"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Sponsoring OVJK 2026
                  </Link>
                  <a
                    href="https://sites.google.com/view/vlaams-jeugdschaakcriterium/homepage"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Vlaams Jeugdschaakcriterium
                  </a>
                  <Link
                    href={YOUTH_PHOTOS_ALBUM}
                    className="block text-sm font-medium text-gray-700 hover:text-mainAccent hover:bg-mainAccent/10 transition-colors px-3 py-1.5 rounded-lg"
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
          <div className="border-t border-gray-100 bg-surface px-4 py-2 flex items-center gap-3 sticky bottom-0 z-10">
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
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 text-[15px] font-medium transition-colors px-3 py-2 rounded-lg hover:bg-mainAccent/10 hover:text-mainAccent"
      onClick={onClick}
    >
      {icon}
      <span>{text}</span>
    </Link>
  )
}

/** Contacticoon: naar het contactformulier onderaan de homepagina */
function ContactIcon({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/#contact"
      onClick={onClick}
      className="text-textColor hover:text-mainAccent hover:bg-mainAccent/10 transition-colors p-2 rounded-md"
      aria-label="Contact"
      title="Contact"
    >
      <Mail size={18} />
    </Link>
  )
}
