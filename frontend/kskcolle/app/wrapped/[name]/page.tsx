import { Suspense } from "react"
import WrappedPlayer from "../components/WrappedPlayer"

export default function WrappedPlayerPage() {
  return (
    <Suspense fallback={null}>
      <WrappedPlayer />
    </Suspense>
  )
}
