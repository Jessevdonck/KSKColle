"use client"

import { useState } from "react"
import Image from "next/image"
import { Article, articleThumbnailUrl } from "../../data/article"

interface ArticleThumbnailProps {
  article: Article
  sizes: string
  priority?: boolean
}

/** Foto van een artikel in overzichten. Zonder foto, of als die niet laadt: het clublogo op goud. */
export default function ArticleThumbnail({ article, sizes, priority = false }: ArticleThumbnailProps) {
  const imageUrl = articleThumbnailUrl(article)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  if (!imageUrl || imageUrl === failedUrl) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-mainAccent to-mainAccentDark">
        <Image
          src="/images/logo.png"
          alt=""
          width={160}
          height={160}
          className="h-3/5 w-auto object-contain opacity-90 transition-transform duration-500 group-hover:scale-105"
          unoptimized
        />
      </div>
    )
  }

  return (
    <Image
      src={imageUrl}
      alt={article.title}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized
      onError={() => setFailedUrl(imageUrl)}
      className="object-cover transition-transform duration-500 group-hover:scale-105"
    />
  )
}
