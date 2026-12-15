"use client"

import Image from "next/image"
import useSWR from "swr"
import { User, Mail, Phone } from "lucide-react"
import PlayerLink from "@/app/components/PlayerLink"
import { getById } from "@/app/api/index"
import { useProfileNames } from "@/lib/profileLinks"

const teamMembers = [
  { name: "Niels Ongena", role: "Voorzitter", image: "/images/image_placeholder.png" },
  { name: "Patrick Gillis", role: "Secretaris", image: "/images/Bestuur/PatrickGillis.jpg" },
  { name: "Maarten Covents", role: "Penningmeester", image: "/images/Bestuur/MaartenCovents.jpg" },
  { name: "Ronny Eelen", role: "Verantwoordelijke jeugdwerking", image: "/images/Bestuur/RonnyEelen.jpg" },
  { name: "Thomas Buys-Devillé", role: "Materiaalmeester", image: "/images/Bestuur/ThomasBuys.jpg" },
]

const Team = () => {
  return (
    <section>
      <div className="bg-surface rounded-lg overflow-hidden border border-border/50 shadow-sm">
        <div className="border-b border-border/50 bg-surface px-4 py-2.5">
          <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
            <User className="text-mainAccent h-4 w-4" />
            Ons Team
          </h2>
        </div>
        <div className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {teamMembers.map((member, index) => (
              <div
                key={index}
                className="group  rounded-lg p-3 text-center border border-neutral-200 hover:border-mainAccent/30 hover:shadow-md transition-all duration-300"
              >
                <div className="relative mb-2">
                  <div className="w-16 h-16 mx-auto rounded-full overflow-hidden bg-mainAccent/10 border-3 border-white shadow-md group-hover:scale-105 transition-transform duration-300">
                    <TeamPhoto name={member.name} fallback={member.image} />
                  </div>
                </div>
                <h3 className="text-sm font-semibold text-textColor mb-0.5 group-hover:text-mainAccent transition-colors">
                  <PlayerLink name={member.name} />
                </h3>
                <p className="text-xs text-mainAccent font-medium mb-1.5">{member.role}</p>
                <div className="flex justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <button className="p-1.5 rounded-full bg-mainAccent/10 hover:bg-mainAccent/20 transition-colors">
                    <Mail className="h-3 w-3 text-mainAccent" />
                  </button>
                  <button className="p-1.5 rounded-full bg-mainAccent/10 hover:bg-mainAccent/20 transition-colors">
                    <Phone className="h-3 w-3 text-mainAccent" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * Profielfoto van het bestuurslid als die er is; anders de foto uit de repo.
 * Tijdens het laden blijft de cirkel leeg, zodat de foto niet verspringt.
 */
function TeamPhoto({ name, fallback }: { name: string; fallback: string }) {
  const { loaded, isLoading, findByName } = useProfileNames()
  const profile = findByName(name)
  const { data, error } = useSWR<{ avatar_url?: string | null }>(
    profile ? ["team-avatar", profile.voornaam.toLowerCase(), profile.achternaam.toLowerCase()] : null,
    () =>
      getById(
        `users/by-name/public?voornaam=${encodeURIComponent(profile!.voornaam)}&achternaam=${encodeURIComponent(profile!.achternaam)}`
      ),
    { revalidateOnFocus: false }
  )

  // Namenlijst klaar (of mislukt) en, bij een profiel, de profielgegevens binnen (of mislukt)
  const resolved = (loaded || !isLoading) && (!profile || data !== undefined || error)
  if (!resolved) return null
  const src = data?.avatar_url || fallback || "/placeholder.svg"

  return (
    <Image
      src={src}
      alt={`Foto van ${name}`}
      width={64}
      height={64}
      className="w-full h-full object-cover"
    />
  )
}

export default Team
