import YouthHeader from "./components/header"
import YouthInfo from "./components/info"
import Practical from "./components/practical"
import Teachers from "./components/teachers"
import { PageShell } from "@/components/ui/page"

export default function JeugdPage() {
  return (
    <PageShell>
      <YouthHeader />
      <main className="space-y-3">
        <YouthInfo />
        <Practical />
        <Teachers />
      </main>
    </PageShell>
  )
}
