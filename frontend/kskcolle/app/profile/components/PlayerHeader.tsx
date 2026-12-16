import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { User } from '../../../data/types'
import { Mail, Phone, Smartphone, Lock, Award, Trophy, Zap, Globe, MessageCircle } from 'lucide-react'
import { INTERVIEW_BY_USER } from '../../../data/interviewLinks'
import AvatarUpload from '../../components/AvatarUpload'
import { useAuth } from '../../contexts/auth'
import { canViewSensitiveInfo, canViewUserSensitiveInfo } from '../../../lib/roleUtils'
import { useState } from 'react'

/**
 * Spelerskaart bovenaan het profiel, in dezelfde stijl als de andere blokken: foto (eigen
 * profiel: wijzigen via hover op de foto), naam, jubileum, contactgegevens en de huidige
 * Elio en Blitz-Elio als tegels. De hoogste ratings staan bij de ratinggrafiek.
 */
export default function PlayerHeader({ player, fideRating = null }: { player: User; fideRating?: number | null }) {
  const { user: currentUser } = useAuth()
  const [avatarUrl, setAvatarUrl] = useState(player.avatar_url)
  const isOwnProfile = currentUser?.user_id === player.user_id

  // Alleen uitlichten in het jubileumjaar zelf. Een badge tonen bij iedereen
  // die ooit 25 jaar haalde, wekt de indruk dat zij dit jaar hun jubileum vieren.
  const jubileum = player.jubileum_dit_jaar ? player.jubileum_jaren ?? null : null
  const showContact = canViewUserSensitiveInfo(currentUser, player)
  const interviewId = INTERVIEW_BY_USER[player.user_id]
  const orUnknown = (v?: string | null) => (v && String(v).trim() !== '' ? String(v).trim() : 'Onbekend')

  return (
    <div className="h-full rounded-lg border border-border/50 bg-surface p-4 shadow-sm">
      <div className="flex items-center gap-4">
        {/* Foto */}
        {isOwnProfile ? (
          <AvatarUpload currentAvatarUrl={avatarUrl} userId={player.user_id} onAvatarChange={setAvatarUrl} size="md" />
        ) : (
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full border-4 border-mainAccent bg-gray-200">
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt={`${player.voornaam} ${player.achternaam}`}
                width={96}
                height={96}
                quality={70}
                priority
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <span className="text-2xl font-bold text-gray-500">
                  {player.voornaam.charAt(0)}
                  {player.achternaam.charAt(0)}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold leading-tight text-textColor">
            {`${player.voornaam} ${player.achternaam}`}
            {player.overleden && (
              <span className="ml-2 text-lg font-medium text-gray-500" title="Overleden">
                † {player.overlijdensjaar ?? ""}
              </span>
            )}
          </h1>
          {player.is_youth && player.jeugd_stap ? (
            <div className="mt-1.5 mr-1.5 inline-flex items-center rounded-full bg-mainAccent/10 px-2.5 py-0.5 text-xs font-semibold text-mainAccent">
              Stap {player.jeugd_stap}
            </div>
          ) : null}
          {jubileum && (
            <div className="mt-1.5 mr-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#F7E6BF] px-2.5 py-0.5 text-xs font-semibold text-[#5c4813]">
              <Award className="h-3.5 w-3.5" />
              Viert dit jaar {jubileum} jaar lidmaatschap
            </div>
          )}
          {interviewId && (
            <Link
              href={`/interviews/${interviewId}`}
              className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-mainAccent/10 px-2.5 py-0.5 text-xs font-semibold text-mainAccent transition-colors hover:bg-mainAccent hover:text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Lees het interview
            </Link>
          )}
        </div>
      </div>

      {/* Contactgegevens */}
      <div className="mt-3 space-y-1">
        {showContact ? (
          <>
            <InfoLine icon={<Mail className="h-4 w-4 text-mainAccent" />}>{player.email ?? 'Onbekend'}</InfoLine>
            <InfoLine icon={<Smartphone className="h-4 w-4 text-mainAccent" />}>{orUnknown(player.tel_nummer)}</InfoLine>
            <InfoLine icon={<Phone className="h-4 w-4 text-mainAccent" />}>{orUnknown(player.vast_nummer)}</InfoLine>
          </>
        ) : (
          <InfoLine icon={<Lock className="h-4 w-4 text-gray-400" />}>
            <span className="italic text-gray-500">
              {canViewSensitiveInfo(currentUser)
                ? 'Contactgegevens van ex-leden zijn niet zichtbaar'
                : 'Contactgegevens zijn alleen zichtbaar voor leden'}
            </span>
          </InfoLine>
        )}
      </div>

      {/* Huidige ratings als tegels, zoals de cijfers bij de resultaten */}
      <div className={`mt-3 grid gap-2 ${GRID_COLS[1 + (player.blitz_rating ? 1 : 0) + (fideRating ? 1 : 0)]}`}>
        <RatingTile icon={<Trophy className="h-3.5 w-3.5 text-mainAccent" />} label="Elio" value={player.schaakrating_elo} max={player.schaakrating_max} />
        {player.blitz_rating ? (
          <RatingTile icon={<Zap className="h-3.5 w-3.5 text-mainAccent" />} label="Blitz-Elio" value={player.blitz_rating} max={player.blitz_rating_max} />
        ) : null}
        {fideRating && player.fide_id ? (
          <a
            href={`https://ratings.fide.com/profile/${player.fide_id}`}
            target="_blank"
            rel="noopener noreferrer"
            title="FIDE-profiel openen"
            className="block h-full rounded [&>div]:transition-colors hover:[&>div]:border-mainAccent/50"
          >
            <RatingTile icon={<Globe className="h-3.5 w-3.5 text-mainAccent" />} label="FIDE" value={fideRating} />
          </a>
        ) : null}
      </div>
    </div>
  )
}

const GRID_COLS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3' }

function InfoLine({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm text-gray-600">
      <span className="shrink-0">{icon}</span>
      <span className="truncate">{children}</span>
    </div>
  )
}

function RatingTile({
  icon,
  label,
  value,
  max,
}: {
  icon: ReactNode
  label: string
  value: number
  /** Hoogste rating ooit; getoond als kleine regel onder de huidige rating */
  max?: number | null
}) {
  return (
    <div className="h-full rounded border border-border/50 bg-muted/20 px-2.5 py-1.5">
      <div className="flex items-center gap-1 text-[10px] uppercase text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="text-xl font-bold tabular-nums text-textColor">{value}</div>
      {max ? (
        <div className="text-[11px] tabular-nums text-muted-foreground" title="Hoogste rating ooit">
          max {max}
        </div>
      ) : null}
    </div>
  )
}
