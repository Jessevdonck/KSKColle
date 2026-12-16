import { redirect } from "next/navigation"

/** De overzichtspagina is vervangen door een pagina per toernooireeks en het archief. */
export default function TournamentsPage() {
  redirect("/toernooien/archief")
}
