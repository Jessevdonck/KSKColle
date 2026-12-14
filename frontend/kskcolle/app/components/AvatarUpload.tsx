"use client"

import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Camera, ImageUp, Loader2, Trash2 } from 'lucide-react'
import { uploadAvatar, deleteAvatar } from '../api'
import { toast } from 'sonner'
import Image from 'next/image'
import { useAuth } from '../contexts/auth'

interface AvatarUploadProps {
  currentAvatarUrl?: string | null
  userId: number
  onAvatarChange?: (avatarUrl: string | null) => void
  size?: 'sm' | 'md' | 'lg'
}

const MAX_BYTES = 5 * 1024 * 1024

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`

const SIZE_CLASSES = {
  sm: 'h-16 w-16',
  md: 'h-24 w-24',
  lg: 'h-32 w-32',
}

/**
 * Eigen profielfoto: bij hover verschijnt een camera op de foto; een klik opent een venster
 * om een bestand te kiezen of erin te slepen, met een voorbeeld vóór het opslaan, en een
 * knop om de huidige foto te verwijderen.
 */
const AvatarUpload = ({ currentAvatarUrl, onAvatarChange, size = 'md' }: AvatarUploadProps) => {
  const { mutateUser } = useAuth()
  const [avatarUrl, setAvatarUrl] = useState<string | null>(currentAvatarUrl || null)
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState<'upload' | 'delete' | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const reset = () => {
    setFile(null)
    setPreview(null)
    setDragging(false)
    setConfirmDelete(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  const openChange = (o: boolean) => {
    if (busy) return
    setOpen(o)
    if (!o) reset()
  }

  const pick = (f: File | undefined | null) => {
    if (!f) return
    if (!f.type.startsWith('image/')) {
      toast.error('Alleen afbeeldingen zijn toegestaan')
      return
    }
    if (f.size > MAX_BYTES) {
      toast.error('Bestand is te groot. Maximum grootte is 5 MB')
      return
    }
    setFile(f)
    setConfirmDelete(false)
    const reader = new FileReader()
    reader.onload = (e) => setPreview(e.target?.result as string)
    reader.readAsDataURL(f)
  }

  const save = async () => {
    if (!file) return
    setBusy('upload')
    try {
      const result = await uploadAvatar(file)
      if (result.success) {
        setAvatarUrl(result.avatarUrl)
        onAvatarChange?.(result.avatarUrl)
        mutateUser((user) => (user ? { ...user, avatar_url: result.avatarUrl } : user), false)
        toast.success('Profielfoto opgeslagen')
        setOpen(false)
        reset()
      } else {
        toast.error(result.message || 'Upload mislukt')
      }
    } catch (error) {
      console.error('Upload error:', error)
      toast.error('Er is een fout opgetreden bij het uploaden')
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    setBusy('delete')
    try {
      const result = await deleteAvatar()
      if (result.success) {
        setAvatarUrl(null)
        onAvatarChange?.(null)
        mutateUser((user) => (user ? { ...user, avatar_url: null } : user), false)
        toast.success('Profielfoto verwijderd')
        setOpen(false)
        reset()
      } else {
        toast.error(result.message || 'Verwijderen mislukt')
      }
    } catch (error) {
      console.error('Delete error:', error)
      toast.error('Er is een fout opgetreden bij het verwijderen')
    } finally {
      setBusy(null)
    }
  }

  const shown = preview ?? avatarUrl

  return (
    <>
      {/* De foto zelf is de knop: bij hover (of focus) verschijnt een camera */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={avatarUrl ? 'Profielfoto wijzigen' : 'Profielfoto toevoegen'}
        className={`group relative ${SIZE_CLASSES[size]} shrink-0 overflow-hidden rounded-full border-4 border-mainAccent bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-mainAccent focus-visible:ring-offset-2`}
      >
        {avatarUrl ? (
          <Image src={avatarUrl} alt="Profielfoto" fill className="object-cover" sizes="128px" />
        ) : (
          <span className="flex h-full w-full items-center justify-center">
            <Camera className="h-7 w-7 text-gray-400" />
          </span>
        )}
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-[#000000]/55 text-[#ffffff] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <Camera className="h-5 w-5" />
          <span className="text-[11px] font-semibold">{avatarUrl ? 'Wijzigen' : 'Toevoegen'}</span>
        </span>
      </button>

      <Dialog open={open} onOpenChange={openChange}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-md gap-4 rounded-lg p-5">
          <DialogHeader className="text-left">
            <DialogTitle>Profielfoto</DialogTitle>
            <DialogDescription>Kies een foto of sleep er een in het vak.</DialogDescription>
          </DialogHeader>

          {/* Sleepzone: klikken opent de bestandskeuze */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                inputRef.current?.click()
              }
            }}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              pick(e.dataTransfer.files?.[0])
            }}
            className={`flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed px-4 py-5 text-center transition-colors ${
              dragging ? 'border-mainAccent bg-mainAccent/10' : 'border-gray-300 hover:border-mainAccent/60 hover:bg-gray-50'
            }`}
          >
            <div className="relative h-24 w-24 overflow-hidden rounded-full border-4 border-mainAccent bg-gray-100">
              {shown ? (
                // Voorbeeld kan een data-URL zijn: gewone img
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shown} alt="Voorbeeld" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center">
                  <Camera className="h-7 w-7 text-gray-400" />
                </span>
              )}
            </div>
            {file ? (
              <div className="text-xs text-gray-600">
                <p className="max-w-[16rem] truncate font-medium text-textColor">{file.name}</p>
                <p>{formatSize(file.size)} · klik om een andere te kiezen</p>
              </div>
            ) : (
              <div className="text-sm">
                <p className="flex items-center justify-center gap-1.5 font-medium text-textColor">
                  <ImageUp className="h-4 w-4 text-mainAccent" />
                  {dragging ? 'Laat los om te kiezen' : 'Bestand kiezen of hierheen slepen'}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">JPG, PNG of WebP, maximaal 5 MB</p>
              </div>
            )}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => pick(e.target.files?.[0])}
          />

          <div className="flex flex-wrap items-center gap-2">
            {/* Verwijderen vraagt één bevestiging */}
            {avatarUrl && !file && (
              confirmDelete ? (
                <div className="mr-auto flex items-center gap-2">
                  <span className="text-xs text-gray-600">Foto verwijderen?</span>
                  <Button size="sm" variant="destructive" onClick={remove} disabled={busy !== null}>
                    {busy === 'delete' ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1.5 h-4 w-4" />}
                    Ja, verwijder
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)} disabled={busy !== null}>
                    Nee
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDelete(true)}
                  className="mr-auto text-[#dc2626] hover:bg-[#dc2626]/10 hover:text-[#dc2626]"
                >
                  <Trash2 className="mr-1.5 h-4 w-4" />
                  Foto verwijderen
                </Button>
              )
            )}
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="outline" onClick={() => openChange(false)} disabled={busy !== null}>
                Annuleren
              </Button>
              <Button size="sm" variant="accent" onClick={save} disabled={!file || busy !== null}>
                {busy === 'upload' && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Opslaan
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default AvatarUpload
