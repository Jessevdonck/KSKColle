import Header from "./components/Header"
import History from "./components/History"
import Activities from "./components/Activities"
import Team from "./components/Team"
import PresidentsTimeline from "./components/PresidentsTimeline"
import ClubInfo from "./components/Clubinfo"
import { PageShell } from "@/components/ui/page"

export default function AboutUs() {
  return (
    <PageShell>
      <Header />
      <main className="space-y-3">
        <Activities />
        <ClubInfo />
        <PresidentsTimeline />
        <Team />
        <History />
      </main>
    </PageShell>
  )
}
