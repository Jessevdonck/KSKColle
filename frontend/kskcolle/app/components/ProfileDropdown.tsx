'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu"
import useTheme from "@/hooks/useTheme"
import NotificationsPanel from "@/components/NotificationsPanel"
import { User, LogOut, Settings, Lock, FileText, Puzzle, Bell, Moon, Sun, BookOpen, Sparkles } from 'lucide-react'
import useUnreadNotifications from "@/components/useUnreadNotifications"
import { useAuth } from "../contexts/auth"
import { useRouter } from 'next/navigation'
import { parseRoles } from "@/lib/utils"
import { isPuzzleMaster } from "@/lib/roleUtils"
import Image from 'next/image'
import { useState } from 'react'
import { useIsMobile } from '@/hooks/use-mobile'

const createUrlFriendlyName = (voornaam: string, achternaam: string) => {
  return `${voornaam.toLowerCase()}_${achternaam.toLowerCase()}`.replace(/\s+/g, '_')
}

export default function ProfileDropdown() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const unreadCount = useUnreadNotifications(!!user);
  const unreadLabel = unreadCount > 99 ? '99+' : String(unreadCount);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  // Submenu's (account en notificaties) openen enkel bij klikken, niet bij hoveren
  const [accountOpen, setAccountOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  // Op een gsm is er naast het menu geen plaats voor een zijmenu: daar klappen
  // het accountmenu en de notificaties open binnen het menu zelf
  const compact = useIsMobile();
  const geenHover = {
    onPointerMove: (e: React.PointerEvent) => e.preventDefault(),
    onPointerLeave: (e: React.PointerEvent) => e.preventDefault(),
  };

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  const handleViewProfile = () => {
    if (user && user.voornaam && user.achternaam) {
      const profileUrl = `/profile/${createUrlFriendlyName(user.voornaam, user.achternaam)}`;
      router.push(profileUrl);
    } else {
      console.error('User information is incomplete');
      // Fallback to a generic profile page if user info is incomplete
      router.push('/profile');
    }
  };

  const roles = parseRoles(user?.roles);
  const isAdmin = roles.includes('admin');
  const isBoardMember = roles.includes('bestuurslid');
  const hasAdminAccess = isAdmin || isBoardMember;
  const isPuzzlemaster = isPuzzleMaster(user);

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (!open) {
          setAccountOpen(false)
          setNotifOpen(false)
        }
      }}
    >
      <DropdownMenuTrigger asChild data-cy="profile_button">
        <button
          type="button"
          className="relative flex-shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-mainAccent/50"
          aria-label={unreadCount > 0 ? `Profielmenu, ${unreadLabel} ongelezen notificaties` : 'Profielmenu'}
        >
        <div className="w-10 h-10 xl:w-8 xl:h-8 rounded-full overflow-hidden bg-gray-200 border-2 border-gray-300 hover:border-mainAccent transition-colors cursor-pointer">
          {user?.avatar_url ? (
            <Image
              src={user.avatar_url}
              alt={`${user.voornaam} ${user.achternaam}`}
              width={40}
              height={40}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <User className="text-gray-500 xl:w-5 xl:h-5 w-6 h-6" />
            </div>
          )}
        </div>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold leading-[18px] text-center ring-2 ring-surface">
            {unreadLabel}
          </span>
        )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className={`p-1 ${compact ? 'w-[min(20rem,calc(100vw-1.5rem))] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto overscroll-contain' : 'w-60'}`}
        align="end"
        collisionPadding={12}
        forceMount
      >
        <DropdownMenuItem className="cursor-pointer" onClick={() => router.push('/partijen')}>
          <BookOpen className="mr-2 h-4 w-4" />
          <span>Partijendatabase</span>
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer" onClick={() => router.push('/wrapped')}>
          <Sparkles className="mr-2 h-4 w-4" />
          <span>Mijn Wrapped</span>
        </DropdownMenuItem>
        {hasAdminAccess && (
          <>
            <DropdownMenuItem className="cursor-pointer" onClick={() => router.push('/admin')}>
              <Settings className="mr-2 h-4 w-4" />
              <span>Adminpaneel</span>
            </DropdownMenuItem>
            <DropdownMenuItem className="cursor-pointer" onClick={() => router.push('/articles')}>
              <FileText className="mr-2 h-4 w-4" />
              <span>Artikels beheren</span>
            </DropdownMenuItem>
          </>
        )}
        {isPuzzlemaster && !hasAdminAccess && (
          <DropdownMenuItem className="cursor-pointer" onClick={() => router.push('/admin/puzzles')}>
            <Puzzle className="mr-2 h-4 w-4" />
            <span>Puzzels aanmaken</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />

        {/* Donkere modus: menu blijft open zodat je het effect meteen ziet */}
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={(e) => {
            e.preventDefault()
            toggleTheme()
          }}
          role="menuitemcheckbox"
          aria-checked={isDark}
        >
          {isDark ? <Moon className="mr-2 h-4 w-4" /> : <Sun className="mr-2 h-4 w-4" />}
          <span className="flex-1">Donkere modus</span>
          <span
            aria-hidden
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${isDark ? 'bg-mainAccent' : 'bg-gray-300'}`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${isDark ? 'translate-x-[18px]' : 'translate-x-0.5'}`}
            />
          </span>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        {compact ? (
          <>
            {/* Gsm: zelfde rij, maar account en notificaties klappen hieronder open */}
            <div className="flex items-center gap-1">
              <DropdownMenuItem
                className="min-w-0 flex-1 cursor-pointer gap-2 data-[open=true]:bg-accent"
                data-open={accountOpen}
                aria-expanded={accountOpen}
                aria-label="Accountmenu"
                onSelect={(e) => {
                  e.preventDefault()
                  setAccountOpen((o) => !o)
                  setNotifOpen(false)
                }}
              >
              <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-gray-200 flex items-center justify-center">
                {user?.avatar_url ? (
                  <Image src={user.avatar_url} alt="" width={28} height={28} className="h-full w-full object-cover" />
                ) : (
                  <User className="h-4 w-4 text-gray-500" />
                )}
              </span>
                <span className="truncate text-sm font-medium">
                  {user?.voornaam} {user?.achternaam}
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="relative h-8 w-8 shrink-0 cursor-pointer justify-center p-0 data-[open=true]:bg-accent data-[open=true]:text-mainAccent"
                data-open={notifOpen}
                aria-expanded={notifOpen}
                aria-label={unreadCount > 0 ? `Notificaties, ${unreadLabel} ongelezen` : 'Notificaties'}
                onSelect={(e) => {
                  e.preventDefault()
                  setNotifOpen((o) => !o)
                  setAccountOpen(false)
                }}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-popover" />
                )}
              </DropdownMenuItem>
            </div>
            {accountOpen && (
              <div className="mt-1 border-t border-gray-100 pt-1">
                <DropdownMenuItem className="cursor-pointer" onClick={handleViewProfile}>
                  <User className="mr-2 h-4 w-4" />
                  <span>Profiel bekijken</span>
                </DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer" onClick={() => router.push('/change-password')}>
                  <Lock className="mr-2 h-4 w-4" />
                  <span>Wachtwoord wijzigen</span>
                </DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer" onClick={handleLogout} data-cy="logout_button">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Uitloggen</span>
                </DropdownMenuItem>
              </div>
            )}
            {notifOpen && (
              <div className="mt-1 overflow-hidden rounded-lg border border-gray-100">
                <NotificationsPanel />
              </div>
            )}
          </>
        ) : (
          /* Onderste rij: avatar + naam (opent menu met profiel en uitloggen), en de bel voor notificaties */
          <div className="flex items-center gap-1">
            <DropdownMenuSub open={accountOpen} onOpenChange={setAccountOpen}>
              <DropdownMenuPrimitive.SubTrigger
                {...geenHover}
                onClick={() => {
                  if (accountOpen) setAccountOpen(false)
                  setNotifOpen(false)
                }}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent focus:bg-accent data-[state=open]:bg-accent"
                aria-label="Accountmenu"
              >
                <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-gray-200 flex items-center justify-center">
                  {user?.avatar_url ? (
                    <Image src={user.avatar_url} alt="" width={28} height={28} className="h-full w-full object-cover" />
                  ) : (
                    <User className="h-4 w-4 text-gray-500" />
                  )}
                </span>
                <span className="truncate text-sm font-medium">
                  {user?.voornaam} {user?.achternaam}
                </span>
              </DropdownMenuPrimitive.SubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent sideOffset={8} collisionPadding={12} className="w-52 p-1">
                  <DropdownMenuItem className="cursor-pointer" onClick={handleViewProfile}>
                    <User className="mr-2 h-4 w-4" />
                    <span>Profiel bekijken</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer" onClick={() => router.push('/change-password')}>
                    <Lock className="mr-2 h-4 w-4" />
                    <span>Wachtwoord wijzigen</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer" onClick={handleLogout} data-cy="logout_button">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Uitloggen</span>
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
            <DropdownMenuSub open={notifOpen} onOpenChange={setNotifOpen}>
              <DropdownMenuPrimitive.SubTrigger
                {...geenHover}
                onClick={() => {
                  if (notifOpen) setNotifOpen(false)
                  setAccountOpen(false)
                }}
                className="relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md outline-none transition-colors hover:bg-accent focus:bg-accent data-[state=open]:bg-accent data-[state=open]:text-mainAccent"
                aria-label={unreadCount > 0 ? `Notificaties, ${unreadLabel} ongelezen` : 'Notificaties'}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-popover" />
                )}
              </DropdownMenuPrimitive.SubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent
                  sideOffset={8}
                  collisionPadding={12}
                  className="w-[min(20rem,calc(100vw-1.5rem))] p-0 rounded-xl border-gray-100 shadow-xl ring-1 ring-black/5"
                >
                  <NotificationsPanel />
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

