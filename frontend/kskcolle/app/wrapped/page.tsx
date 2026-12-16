import { Suspense } from "react"
import WrappedPlayer from "./components/WrappedPlayer"

export const metadata = {
  title: "Jouw Wrapped | KSK Colle",
  description: "Jouw schaakseizoen bij KSK Colle in één story.",
}

export default function WrappedPage() {
  return (
    <div className="keep-light">
      <Suspense fallback={null}>
        <WrappedPlayer />
      </Suspense>
    </div>
  )
}
