"use client"
import useSWR from "swr"
import Link from "next/link"
import { useState, useEffect, useRef } from "react"
import { getAll } from "../api/index"
import { Camera, Loader2, AlertTriangle } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

const AlbumCard = ({ album, priority = false }: { album: { id: string; name: string }; priority?: boolean }) => {
  const [firstPhoto, setFirstPhoto] = useState<any>(null)
  const [isLoadingPhoto, setIsLoadingPhoto] = useState(true)
  const [photoError, setPhotoError] = useState(false)
  const [srcIndex, setSrcIndex] = useState(0)
  const [shouldLoadPhoto, setShouldLoadPhoto] = useState(priority)
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (shouldLoadPhoto || !cardRef.current) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShouldLoadPhoto(true)
          observer.disconnect()
        }
      },
      { rootMargin: "300px" },
    )

    observer.observe(cardRef.current)

    return () => observer.disconnect()
  }, [shouldLoadPhoto])

  useEffect(() => {
    if (!shouldLoadPhoto) return

    const fetchFirstPhoto = async () => {
      try {
        setIsLoadingPhoto(true)
        setPhotoError(false)
        setSrcIndex(0)
        
        // Haal foto's op voor dit album
        const photos = await getAll(`photos/albums/${album.id}`)
        
        if (photos && photos.length > 0) {
          const photo = photos[0]
          setFirstPhoto(photo)
        } else {
          setPhotoError(true)
        }
      } catch (error) {
        setPhotoError(true)
      } finally {
        setIsLoadingPhoto(false)
      }
    }

    fetchFirstPhoto()
  }, [album.id, shouldLoadPhoto])

  // Reset fallback state whenever the first photo updates
  useEffect(() => {
    setSrcIndex(0)
    setPhotoError(false)
  }, [firstPhoto?.id])

  const sources = firstPhoto ? (
    [
      firstPhoto.thumbnail,
      firstPhoto.highQualityUrl,
      firstPhoto.optimizedUrl,
      firstPhoto.id ? `https://drive.google.com/uc?export=view&id=${firstPhoto.id}` : undefined,
      firstPhoto.downloadUrl,
      firstPhoto.url,
      firstPhoto.thumbnailUrl,
      firstPhoto.src,
    ].filter(Boolean)
  ) as string[] : []
  const activeSrc = sources[srcIndex]

  return (
    <Link href={`/photos/${album.id}`}>
      <Card className="hover:shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer border-0 shadow-md">
        <CardContent ref={cardRef} className="p-0">
          <div className="aspect-video bg-gradient-to-br from-gray-200 to-gray-300 rounded-t-lg overflow-hidden flex items-center justify-center relative">
            {!shouldLoadPhoto || isLoadingPhoto ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="animate-spin text-gray-400" size={32} />
              </div>
            ) : activeSrc && !photoError ? (
              <img
                src={activeSrc}
                alt={`${album.name} preview`}
                className="w-full h-full object-cover hover:scale-110 transition-transform duration-300"
                loading={priority ? "eager" : "lazy"}
                decoding="async"
                fetchPriority={priority ? "high" : "auto"}
                referrerPolicy="no-referrer"
                onLoad={() => {
                  if (photoError) setPhotoError(false)
                }}
                onError={() => {
                  if (srcIndex + 1 < sources.length) {
                    setSrcIndex(i => i + 1)
                  } else {
                    setPhotoError(true)
                  }
                }}
              />
            ) : (
              <Camera className="text-gray-500" size={48} />
            )}
          </div>

          <div className="p-4">
            <h2 className="text-base font-semibold text-textColor mb-1">{album.name}</h2>
            <p className="text-gray-600 text-sm">Klik om foto&apos;s te bekijken</p>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

export default function PhotosPage() {
  const { data: albums = [], error, isLoading } = useSWR("photos/albums", () => getAll("photos/albums"))

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-100 flex items-center justify-center">
        <div className="bg-surface rounded-lg shadow-md p-6 text-center">
          <AlertTriangle className="h-9 w-9 text-red-500 mx-auto mb-2" />
          <h2 className="text-xl font-bold text-red-600 mb-2">Fout bij laden albums</h2>
          <p className="text-gray-600 text-sm">{error.message}</p>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-100 flex items-center justify-center">
        <div className="bg-surface rounded-lg shadow-md p-6 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-mainAccent mx-auto mb-3"></div>
          <p className="text-gray-600 text-sm">Albums laden...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-100">
      <div className="bg-surface shadow-sm border-b border-neutral-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 text-center">
          <div className="bg-mainAccent/10 p-2 rounded-lg inline-flex mb-2">
            <Camera className="text-mainAccent" size={24} />
          </div>
          <h1 className="text-2xl font-bold text-textColor mb-1.5">Albums</h1>
          <p className="text-sm text-gray-600">Bekijk onze fotocollectie georganiseerd per album</p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        {albums.length === 0 ? (
          <div className="text-center py-6">
            <Camera className="text-gray-400 mx-auto mb-2" size={40} />
            <h3 className="text-lg font-semibold text-gray-600 mb-2">Geen albums gevonden</h3>
            <p className="text-gray-500 text-sm">Er zijn momenteel geen foto albums beschikbaar.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {albums.map((album: { id: string; name: string }, index: number) => (
              <AlbumCard key={album.id} album={album} priority={index < 2} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
