"use client"

import type { MouseEvent, ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { profileUrl, useProfileNames } from "@/lib/profileLinks"

type PlayerLinkProps = {
  /** Voor- en achternaam (bv. van een user-object uit de API). */
  voornaam?: string | null
  achternaam?: string | null
  /** Of: een volledige naam als tekst ("Jan Peeters", "Peeters, Jan", …). */
  name?: string | null
  /** Wat er getoond wordt; standaard de naam zelf. */
  children?: ReactNode
  className?: string
  /** Klasse die enkel geldt als de naam effectief een link is. */
  linkClassName?: string
  /**
   * Gebruik dit als de naam binnen een andere link of klikbare kaart staat.
   * Er wordt dan geen geneste <a> gemaakt; de klik opent het profiel zonder de kaart te activeren.
   */
  nested?: boolean
  title?: string
}

const LINK_STYLE =
  "cursor-pointer rounded-sm underline-offset-2 decoration-mainAccent/60 transition-colors hover:text-mainAccent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mainAccent/40"

/**
 * Toont een spelersnaam en maakt er een link naar het spelersprofiel van,
 * maar alleen als die persoon een profiel heeft. Anders gewoon tekst.
 */
export default function PlayerLink({
  voornaam,
  achternaam,
  name,
  children,
  className,
  linkClassName,
  nested,
  title,
}: PlayerLinkProps) {
  const router = useRouter()
  const { find, findByName } = useProfileNames()

  const fallbackLabel = name ?? [voornaam, achternaam].filter(Boolean).join(" ")
  const profile = voornaam && achternaam ? find(voornaam, achternaam) ?? findByName(fallbackLabel) : findByName(name)
  const label = children ?? fallbackLabel

  if (!profile) {
    return (
      <span className={className} title={title}>
        {label}
      </span>
    )
  }

  const href = profileUrl(profile.voornaam, profile.achternaam)
  const classes = cn(LINK_STYLE, className, linkClassName)
  const stop = (e: MouseEvent) => e.stopPropagation()

  if (nested) {
    const open = (e: MouseEvent | React.KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      router.push(href)
    }
    return (
      <span
        role="link"
        tabIndex={0}
        className={classes}
        title={title ?? `Profiel van ${fallbackLabel}`}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === "Enter") open(e)
        }}
      >
        {label}
      </span>
    )
  }

  return (
    <Link href={href} className={classes} title={title} onClick={stop}>
      {label}
    </Link>
  )
}
