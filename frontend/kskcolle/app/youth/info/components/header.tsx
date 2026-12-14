import { GraduationCap } from "lucide-react";
import { PageHeader } from "@/components/ui/page";

export default function YouthHeader() {
  return (
    <div className="mb-3">
      <PageHeader
        className="mb-2"
        icon={GraduationCap}
        title="Jeugdwerking"
        subtitle="Schaaklessen en begeleiding voor jeugd van 6 tot en met 18 jaar · elke dinsdag (stap 1+2) en donderdag (stap 3+) tijdens het schooljaar"
      />
      <div className="rounded-lg border border-yellow-300 bg-yellow-50 px-3 py-2">
        <p className="text-sm font-semibold text-yellow-900">
          Inschrijven kan nu tot en met eind september 2026.
        </p>
        <p className="mt-0.5 text-xs text-yellow-900">
          Inschrijven kan door een mail te sturen naar patrick.gillis3@telenet.be.
        </p>
      </div>
    </div>
  );
}
