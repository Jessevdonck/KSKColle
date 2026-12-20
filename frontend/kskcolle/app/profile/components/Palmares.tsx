"use client";

import useSWR from "swr";
import Link from "next/link";
import { Trophy, Award } from "lucide-react";
import { getUserPlacements } from "../../api/index";
import { getHistorischPalmares } from "../../../lib/erelijsten";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type Category = "herfst" | "lente" | "zomer" | "blitz" | "jeugd" | "overige";
/** Kolomsoort: "overige" wordt opgesplitst in Mega, Konijn en Quiz */
type Kind =
  Exclude<Category, "overige"> | "mega" | "konijn" | "quiz" | "overige";

interface Placement {
  tournament_id: number;
  naam: string;
  class_name: string | null;
  jaar: number | null;
  category: Category;
  rank: number;
  shared: boolean;
  players: number;
  /** Reeks die de eindstand niet bepaalt (bv. Derde Klasse A vóór de finale): geen medaille */
  voorronde?: boolean;
}

/** Eén vakje in de tabel */
interface Cell {
  rank: number;
  /** Ratingprijs uit de historische erelijst */
  ratingPrize?: boolean;
  /** Deelname aan een voorronde-reeks: geen medaille, telt niet mee */
  voorronde?: boolean;
  shared?: boolean;
  players?: number;
  title: string;
  href?: string;
}

const ORDINALS: Array<[RegExp, number]> = [
  [/\b(eerste|1ste|1e)\b/i, 1],
  [/\b(tweede|2de|2e)\b/i, 2],
  [/\b(derde|3de|3e)\b/i, 3],
  [/\b(vierde|4de|4e)\b/i, 4],
  [/\b(vijfde|5de|5e)\b/i, 5],
];
const classNumber = (c?: string | null): number | null => {
  if (!c) return null;
  for (const [re, n] of ORDINALS) if (re.test(c)) return n;
  return null;
};
/** Competities met klassen: per klasse een smalle subkolom (1e, 2e, …) */
const WITH_CLASSES = ["lente", "blitz"] as const;

/** Kolom voor een plaats: lente en blitz per klasse, de rest per soort toernooi */
const columnOf = (kind: Kind, className?: string | null): string => {
  if ((WITH_CLASSES as readonly string[]).includes(kind)) {
    const n = classNumber(className);
    return n ? `${kind}-${n}` : `${kind}-x`;
  }
  return kind;
};

/** Toernooien uit de database die niet bij een vaste competitie horen, op naam indelen */
const kindOfPlacement = (category: Category, naam: string): Kind => {
  if (category !== "overige") return category;
  const n = naam.toLowerCase();
  if (n.includes("mega")) return "mega";
  if (n.includes("konijn")) return "konijn";
  if (n.includes("quiz")) return "quiz";
  return "overige";
};

const bucketToKind = (bucket: string): Kind => {
  switch (bucket) {
    case "snelschaak":
      return "blitz";
    case "megalijst":
      return "mega";
    case "herfst":
    case "lente":
    case "zomer":
    case "konijn":
    case "quiz":
      return bucket;
    default:
      return "overige";
  }
};

/**
 * Plaatsen die niet op het palmares horen: competities die niet afgewerkt raakten
 * (de competitie en partijen blijven wel bewaard). Toernooinaam, kleine letters.
 */
const NIET_AFGEWERKT = ["herfstcompetitie 2020-2021"];

/** Kolomgroep -> erelijst (/erelijsten/<slug>) */
const ERELIJST_SLUG: Record<string, string> = {
  herfst: "herfsttoernooi",
  lente: "clubkampioenschap",
  blitz: "snelschaakkampioenschap",
  zomer: "zomertoernooi",
  mega: "megaschaak",
  konijn: "konijnenschaak",
  quiz: "nieuwjaarsquiz",
};

/** Medailles in zachte tinten met donkere cijfers */
const MEDAL: Record<number, string> = {
  1: "bg-[#F7E6BF] text-[#5c4813]",
  2: "bg-[#F0F0F0] text-[#3f3f46] ring-1 ring-inset ring-[#d4d4d8]",
  3: "bg-[#F3CABF] text-[#6b2f1f]",
};

/**
 * Palmares als tabel: per jaar een rij, per competitie een kolom (Lentecompetitie per klasse),
 * met de eindrang (medaille voor de top 3). Combineert de eindrang uit de database met de
 * historische erelijsten voor jaren die (nog) niet in de database zitten.
 */
export default function Palmares({
  playerId,
  voornaam,
  achternaam,
  fill = false,
}: {
  playerId: number;
  voornaam: string;
  achternaam: string;
  /** Op desktop geen maximale tabelhoogte: de tabel toont alle jaren zonder te scrollen */
  fill?: boolean;
}) {
  const { data: placements = [] } = useSWR<Placement[]>(
    ["placements", playerId],
    () => getUserPlacements(playerId),
    {
      revalidateOnFocus: false,
    },
  );
  const { data: historisch = [] } = useSWR(
    ["palmares-historiek", voornaam, achternaam],
    () => getHistorischPalmares(voornaam, achternaam),
    { revalidateOnFocus: false },
  );

  // jaar -> kolom -> vakje
  const table = new Map<number, Map<string, Cell>>();
  const put = (jaar: number, col: string, cell: Cell, override: boolean) => {
    const row = table.get(jaar) ?? new Map<string, Cell>();
    if (override || !row.has(col)) row.set(col, cell);
    table.set(jaar, row);
  };

  for (const p of placements) {
    if (!p.jaar || NIET_AFGEWERKT.includes(p.naam.trim().toLowerCase()))
      continue;
    const col = columnOf(kindOfPlacement(p.category, p.naam), p.class_name);
    put(
      p.jaar,
      col,
      {
        rank: p.rank,
        shared: p.shared,
        players: p.players,
        voorronde: p.voorronde,
        title: `${p.naam}${p.class_name ? ` – ${p.class_name}` : ""}: ${p.rank}e${p.shared ? " (gedeeld)" : ""} van ${p.players}${p.voorronde ? " (voorronde, geen medaille)" : ""}`,
        href: `/toernooien/${p.tournament_id}`,
      },
      // De beslissende reeks (bv. de finale) gaat voor op een voorronde in dezelfde klasse
      !p.voorronde,
    );
  }
  // Historische erelijst enkel waar de database niets heeft
  for (const e of historisch) {
    const klasse = e.competitie.split("–")[1]?.trim();
    const col = columnOf(bucketToKind(e.bucket), klasse);
    // Ratingprijs herfst: lintje naast de eindrang van dat jaar, niet in plaats ervan
    if (e.positie === 4) {
      const bestaand = table.get(e.jaar)?.get(col);
      put(
        e.jaar,
        col,
        bestaand
          ? { ...bestaand, ratingPrize: true }
          : { rank: 0, ratingPrize: true, title: `${e.competitie} ${e.jaar}` },
        true,
      );
      continue;
    }
    // Gedeelde plaats volgens de erelijst (bv. gedeelde kampioenstitel): die gaat voor op de
    // eindrang uit de database, waar de tie-break de spelers nog scheidt
    const db = table.get(e.jaar)?.get(col);
    if (e.gedeeld && db && e.positie <= 3) {
      put(
        e.jaar,
        col,
        {
          ...db,
          rank: e.positie,
          shared: true,
          title: `${e.competitie} ${e.jaar}: ${e.positie}e plaats (gedeeld)`,
        },
        true,
      );
      continue;
    }
    put(
      e.jaar,
      col,
      {
        rank: e.positie,
        title: `${e.competitie} ${e.jaar}: ${e.positie}e plaats`,
      },
      false,
    );
  }

  if (table.size === 0) return null;

  // Kolommen die effectief iets bevatten
  const used = new Set([...table.values()].flatMap((row) => [...row.keys()]));
  const classCols = (kind: string) =>
    [1, 2, 3, 4, 5]
      .map((n) => `${kind}-${n}`)
      .concat(`${kind}-x`)
      .filter((c) => used.has(c));
  const groups: Array<{ key: string; label: string; cols: string[] }> = [
    {
      key: "herfst",
      label: "Herfst",
      cols: used.has("herfst") ? ["herfst"] : [],
    },
    { key: "lente", label: "Lente", cols: classCols("lente") },
    { key: "blitz", label: "Blitz", cols: classCols("blitz") },
    { key: "zomer", label: "Zomer", cols: used.has("zomer") ? ["zomer"] : [] },
    { key: "mega", label: "Mega", cols: used.has("mega") ? ["mega"] : [] },
    {
      key: "konijn",
      label: "Konijn",
      cols: used.has("konijn") ? ["konijn"] : [],
    },
    { key: "quiz", label: "Quiz", cols: used.has("quiz") ? ["quiz"] : [] },
    { key: "jeugd", label: "Jeugd", cols: used.has("jeugd") ? ["jeugd"] : [] },
    {
      key: "overige",
      label: "Overige",
      cols: used.has("overige") ? ["overige"] : [],
    },
  ].filter((g) => g.cols.length > 0);
  // Een tweede kopregel enkel als een competitie in klassen is opgesplitst
  const split = (g: { key: string }) =>
    (WITH_CLASSES as readonly string[]).includes(g.key);
  const twoRows = groups.some(split);
  const cols = groups.flatMap((g) => g.cols);
  const years = [...table.keys()].sort((a, b) => b - a);
  // Onderbrekingen van 1 à 2 jaar tonen als lege rijen; langere als dubbele streep
  const rows: Array<{ jaar: number } | { gap: string }> = [];
  years.forEach((jaar, i) => {
    rows.push({ jaar });
    const next = years[i + 1];
    if (next === undefined) return;
    const missing = jaar - next - 1;
    if (missing > 2) rows.push({ gap: `${next + 1}-${jaar - 1}` });
    else for (let y = jaar - 1; y > next; y--) rows.push({ jaar: y });
  });

  const cells = [...table.values()]
    .flatMap((row) => [...row.values()])
    .filter((c) => !c.voorronde);
  const telling = {
    goud: cells.filter((c) => c.rank === 1).length,
    zilver: cells.filter((c) => c.rank === 2).length,
    brons: cells.filter((c) => c.rank === 3).length,
    rating: cells.filter((c) => c.ratingPrize).length,
  };

  const th =
    "border-b border-l border-gray-200 px-1 py-1 text-center text-[11px] font-semibold text-gray-700";

  return (
    <TooltipProvider delayDuration={100}>
    <div
      className="flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-surface shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-800">
          <Trophy className="h-4 w-4 text-mainAccent" />
          Palmares
        </h2>
        <div className="flex items-center gap-3 text-xs font-medium text-gray-700">
          <MedalCount rank={1} count={telling.goud} label="Goud" />
          <MedalCount rank={2} count={telling.zilver} label="Zilver" />
          <MedalCount rank={3} count={telling.brons} label="Brons" />
          {telling.rating > 0 && (
            <RatingLintje label={`Ratingprijs: ${telling.rating}`}>
              {telling.rating}
            </RatingLintje>
          )}
        </div>
      </div>
      <div
        className={`max-h-[420px] overflow-auto ${fill ? "lg:max-h-none" : ""}`}
      >
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-gray-50">
            <tr>
              <th
                rowSpan={twoRows ? 2 : 1}
                className={`${th} w-12 border-l-0 text-left`}
              >
                <HeaderLink slug="">Jaar</HeaderLink>
              </th>
              {groups.map((g) =>
                split(g) ? (
                  <th key={g.key} colSpan={g.cols.length} className={th}>
                    <HeaderLink slug={ERELIJST_SLUG[g.key]}>{g.label}</HeaderLink>
                  </th>
                ) : (
                  <th key={g.key} rowSpan={twoRows ? 2 : 1} className={th}>
                    <HeaderLink slug={ERELIJST_SLUG[g.key]}>{g.label}</HeaderLink>
                  </th>
                ),
              )}
            </tr>
            {twoRows && (
              <tr>
                {groups.filter(split).flatMap((g) =>
                  g.cols.map((c) => (
                    <th key={c} className={`${th} font-medium text-gray-500`}>
                      {c.endsWith("-x") ? "?" : `${c.split("-")[1]}e`}
                    </th>
                  )),
                )}
              </tr>
            )}
          </thead>
          <tbody>
            {rows.map((r, i) => {
              if ("gap" in r)
                return (
                  <tr key={`gap-${r.gap}`} aria-hidden>
                    <td
                      colSpan={cols.length + 1}
                      className="h-[5px] border-y border-gray-200 bg-surface p-0"
                    />
                  </tr>
                );
              const row = table.get(r.jaar);
              return (
                <tr
                  key={r.jaar}
                  className={i % 2 === 0 ? "bg-surface" : "bg-gray-50/60"}
                >
                  <td
                    className={`border-b border-gray-100 px-2 py-1 font-semibold tabular-nums ${
                      row ? "text-gray-700" : "text-gray-400"
                    }`}
                  >
                    {r.jaar}
                  </td>
                  {cols.map((col) => (
                    <td
                      key={col}
                      className="border-b border-l border-gray-100 px-1 py-1 text-center"
                    >
                      <PlacementCell cell={row?.get(col)} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
    </TooltipProvider>
  );
}

/** Kolomtitel als link naar de erelijst (lege slug: overzicht van alle erelijsten) */
function HeaderLink({
  slug,
  children,
}: {
  slug?: string;
  children: React.ReactNode;
}) {
  if (slug === undefined) return <>{children}</>;
  return (
    <Link
      href={slug ? `/erelijsten/${slug}` : "/erelijsten"}
      className="rounded px-0.5 hover:text-mainAccent hover:underline decoration-mainAccent/60"
      title="Naar de erelijst"
    >
      {children}
    </Link>
  );
}

function MedalCount({
  rank,
  count,
  label,
}: {
  rank: number;
  count: number;
  label: string;
}) {
  return (
    <span className="flex items-center gap-1" title={`${label}: ${count}`}>
      <span
        className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${MEDAL[rank]}`}
      >
        {rank}
      </span>
      {count}
    </span>
  );
}

function PlacementCell({ cell }: { cell?: Cell }) {
  if (!cell) return null;
  let inner;
  if (cell.voorronde) {
    // Deelname aan een voorronde-reeks: geen medaille en geen eindrang in de klasse
    inner = <span className="text-gray-400">·</span>;
  } else if (cell.rank === 0) {
    // Enkel de ratingprijs bekend (geen eindrang voor dat jaar)
    inner = null;
  } else if (cell.rank <= 3) {
    inner = (
      <span
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${MEDAL[cell.rank]}`}
      >
        {cell.rank}
      </span>
    );
  } else {
    inner = (
      <span className="tabular-nums text-gray-700">
        {cell.rank}e{cell.shared ? "=" : ""}
      </span>
    );
  }
  const content = inner && (
    <span className="inline-flex items-center" title={cell.title}>
      {inner}
    </span>
  );
  return (
    <span className="inline-flex items-center gap-0.5">
      {content &&
        (cell.href ? (
          <Link
            href={cell.href}
            className="inline-block rounded px-0.5 hover:bg-mainAccent/10"
          >
            {content}
          </Link>
        ) : (
          content
        ))}
      {cell.ratingPrize && !cell.voorronde && <RatingLintje />}
    </span>
  );
}

/** Lintje voor de ratingprijs, met een korte tooltip in de stijl van de site */
function RatingLintje({ label = "Ratingprijs", children }: { label?: string; children?: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="inline-flex cursor-default items-center gap-1"
          aria-label={label}
          tabIndex={0}
        >
          <Award className="h-4 w-4 text-mainAccent" aria-hidden />
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={6}
        className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-surface px-2.5 py-1 text-xs font-semibold text-gray-800 shadow-md"
      >
        <Award className="h-3.5 w-3.5 text-mainAccent" aria-hidden />
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
