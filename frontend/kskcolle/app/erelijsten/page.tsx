import Link from "next/link"
import {
  Award,
  BarChart3,
  ChevronRight,
  Crown,
  Leaf,
  PartyPopper,
  Rabbit,
  Star,
  Sun,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react"
import { EXCEL_FILES } from "../../lib/erelijsten"
import { PageHeader, PageShell } from "@/components/ui/page"

const ICONS: Record<string, LucideIcon> = {
  herfsttoernooi: Leaf,
  clubkampioenschap: Crown,
  zomertoernooi: Sun,
  snelschaakkampioenschap: Zap,
  nieuwjaarsquiz: PartyPopper,
  konijnenschaak: Rabbit,
  megaschaak: Award,
  "ranking-clubkampioenschap": BarChart3,
  "unieke-prestaties": Star,
}

export default function ErelijstenPage() {
  return (
    <PageShell>
      <PageHeader icon={Trophy} title="Erelijsten" subtitle="Ontdek de geschiedenis van onze toernooien" />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {EXCEL_FILES.map((erelijst) => {
          const Icon = ICONS[erelijst.slug] ?? Trophy
          return (
            <Link
              key={erelijst.slug}
              href={`/erelijsten/${erelijst.slug}`}
              className="group flex items-center gap-3 bg-surface rounded-lg border border-gray-200 p-3 hover:border-mainAccent hover:shadow-sm transition-all"
            >
              <div className="shrink-0 rounded-lg bg-mainAccent/10 p-2 text-mainAccent">
                <Icon size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-gray-900 group-hover:text-mainAccent transition-colors truncate">
                  {erelijst.name}
                </h2>
                <p className="text-xs text-gray-600 truncate">{erelijst.description}</p>
              </div>
              <ChevronRight size={16} className="shrink-0 text-gray-400 group-hover:text-mainAccent transition-colors" />
            </Link>
          )
        })}
      </div>
    </PageShell>
  )
}
