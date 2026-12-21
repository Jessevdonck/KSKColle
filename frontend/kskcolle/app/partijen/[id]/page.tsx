"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Download,
  FileText,
  Loader2,
  MessageSquare,
  Pencil,
  X,
  Repeat,
  Scissors,
  Trash2,
} from "lucide-react";
import ChessBoard from "../../admin/puzzles/components/ChessBoard";
import { EngineLijnen, EvalBalk, OpeningRegel } from "../components/EngineAnalyse";
import { useOpening } from "@/lib/useOpening";
import { useStockfish } from "@/lib/useStockfish";
import * as api from "../../api/index.js";
import { useAuth } from "../../contexts/auth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import type { PartijDetail } from "@/data/partij";
import { rondeLabel } from "@/data/partij";
import {
  ANNOTATIES,
  annotatieInfo,
  buildPgn,
  fenNaPly,
  legeModel,
  parsePgn,
  pgnResultaat,
  probeerZet,
  type Annotatie,
  type PartijModel,
  type PartijZet,
} from "@/lib/partijPgn";
import PlayerLink from "@/app/components/PlayerLink"
import { AUTO_HEADER, autoMarkeer } from "@/lib/autoMarkering"

/** Standaard PGN-headers uit de gegevens van de partij op de site. */
const headersVanPartij = (p: PartijDetail): Record<string, string> => {
  const d = new Date(p.datum);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    Event: p.toernooi.class_name
      ? `${p.toernooi.naam} - ${p.toernooi.class_name}`
      : p.toernooi.naam,
    Site: "KSK Colle",
    Date: `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`,
    Round: String(p.ronde.nummer),
    White: p.wit.naam ?? "?",
    Black: p.zwart?.naam ?? "?",
    Result: pgnResultaat(p.result),
  };
};

/** Lege of "?"-headers aanvullen met de gegevens van de site. */
const vulHeadersAan = (model: PartijModel, p: PartijDetail): PartijModel => {
  const eigen = Object.fromEntries(
    Object.entries(model.headers).filter(([, v]) => v && !/^[?.\s]*$/.test(v)),
  );
  return { ...model, headers: { ...headersVanPartij(p), ...eigen } };
};

/** Aantal halve zetten waarmee twee versies van de partij gelijk beginnen. */
const gelijkeZetten = (a: PartijModel, b: PartijModel) => {
  let n = 0;
  while (
    n < a.zetten.length &&
    n < b.zetten.length &&
    a.zetten[n].fen === b.zetten[n].fen
  )
    n++;
  return a.startFen === b.startFen ? n : 0;
};

/** Tot welke halve zet de partij al automatisch gemarkeerd is (header in de PGN). */
const autoGemarkeerdTot = (m: PartijModel) => {
  const n = Number(m.headers[AUTO_HEADER]);
  return Number.isInteger(n) && n > 0 ? Math.min(n, m.zetten.length) : 0;
};

/** Korte versie van een commentaar voor de tooltip bij een zet. */
const kortCommentaar = (c: string) =>
  c.length > 120 ? `${c.slice(0, 117).trimEnd()}…` : c;

type OpslagStatus =
  | { soort: "idle" }
  | { soort: "bezig" }
  | { soort: "ok"; tijd: Date }
  | { soort: "fout" }
  | { soort: "conflict" };

const PROMOTIE = [
  { stuk: "q", label: "Dame" },
  { stuk: "r", label: "Toren" },
  { stuk: "b", label: "Loper" },
  { stuk: "n", label: "Paard" },
];

export default function PartijPage() {
  const params = useParams<{ id: string }>();
  const gameId = Number(params.id);
  const { user, ready, isAuthed } = useAuth();
  const { toast } = useToast();

  const [partij, setPartij] = useState<PartijDetail | null>(null);
  const [status, setStatus] = useState<
    "laden" | "ok" | "niet-gevonden" | "fout"
  >("laden");
  const [model, setModel] = useState<PartijModel>(() => legeModel());
  const [ply, setPly] = useState(0);
  // Analysemodus: een tijdelijke variant vanaf een stelling van de partij (wordt nooit opgeslagen)
  const [analyse, setAnalyse] = useState<{
    vanaf: number;
    zetten: PartijZet[];
    index: number;
  } | null>(null);
  // Engine: standaard aan, keuze wordt onthouden in deze browser (pas na mount gelezen)
  const [engineAan, setEngineAan] = useState(false);
  // Bordgrootte (desktop): versleepbaar via de greep rechtsonder, onthouden in deze browser
  const STANDAARD_BORD = 520;
  const [bordBreedte, setBordBreedte] = useState(STANDAARD_BORD);
  const rasterRef = useRef<HTMLDivElement>(null);
  const sleepRef = useRef<{ x: number; y: number; breedte: number } | null>(null);
  useEffect(() => {
    const opgeslagen = Number(localStorage.getItem("partijBordBreedte"));
    if (opgeslagen >= 300 && opgeslagen <= 1000) setBordBreedte(opgeslagen);
  }, []);
  const begrensBord = (b: number) => {
    // Rechterkolom minstens 320px breed houden
    const ruimte = (rasterRef.current?.clientWidth ?? 1100) - 16 - 320;
    return Math.round(Math.max(300, Math.min(b, ruimte, 1000)));
  };
  const startSlepen = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    sleepRef.current = { x: e.clientX, y: e.clientY, breedte: bordBreedte };
  };
  const sleep = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = sleepRef.current;
    if (!start) return;
    // Diagonaal slepen: gemiddelde van horizontale en verticale beweging
    const delta = (e.clientX - start.x + (e.clientY - start.y)) / 2;
    setBordBreedte(begrensBord(start.breedte + delta));
  };
  const stopSlepen = () => {
    if (!sleepRef.current) return;
    sleepRef.current = null;
    setBordBreedte((b) => {
      localStorage.setItem("partijBordBreedte", String(b));
      return b;
    });
  };
  const resetBord = () => {
    localStorage.removeItem("partijBordBreedte");
    setBordBreedte(begrensBord(STANDAARD_BORD));
  };
  useEffect(() => {
    setEngineAan(localStorage.getItem("partijEngine") !== "uit");
  }, []);
  const wisselEngine = () =>
    setEngineAan((aan) => {
      localStorage.setItem("partijEngine", aan ? "uit" : "aan");
      return !aan;
    });
  const [orientatie, setOrientatie] = useState<"white" | "black">("white");
  const [bewerken, setBewerken] = useState(false);
  const [gewijzigd, setGewijzigd] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [opslag, setOpslag] = useState<OpslagStatus>({ soort: "idle" });
  const [plakOpen, setPlakOpen] = useState(false);
  const [plakTekst, setPlakTekst] = useState("");
  const [plakFout, setPlakFout] = useState<string | null>(null);
  const [boardKey, setBoardKey] = useState(0);
  const zettenRef = useRef<HTMLDivElement>(null);

  // Automatisch opslaan: refs zodat een (vertraagde) opslag altijd de nieuwste stand bewaart
  const modelRef = useRef(model);
  const versieRef = useRef<string | null>(null); // updated_at van de versie op de server
  const laatstOpgeslagenRef = useRef<string | null>(null); // PGN zoals ze op de server staat
  const bezigRef = useRef(false);
  const opnieuwRef = useRef(false);
  const conflictRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const laadPartij = useCallback(
    (p: PartijDetail) => {
      let m = legeModel();
      if (p.pgn) {
        try {
          m = parsePgn(p.pgn);
        } catch {
          toast({
            title: "De bewaarde notatie kon niet gelezen worden",
            variant: "destructive",
          });
        }
      }
      m = vulHeadersAan(m, p);
      setPartij(p);
      setModel(m);
      modelRef.current = m;
      versieRef.current = p.updated_at;
      laatstOpgeslagenRef.current = p.pgn ? buildPgn(m) : null;
      conflictRef.current = false;
      // ?ply=N (bv. vanuit de openingsverkenner): meteen naar die stelling springen
      const gevraagd = Number(new URLSearchParams(window.location.search).get("ply"));
      setPly(Number.isInteger(gevraagd) && gevraagd > 0 ? Math.min(gevraagd, m.zetten.length) : 0);
      setGewijzigd(false);
    },
    [toast],
  );

  // Ophalen. Geen cache: de notatie is privé en mag nooit van een vorige gebruiker blijven hangen.
  useEffect(() => {
    if (!ready) return;
    if (!isAuthed || !user) {
      setStatus("niet-gevonden");
      return;
    }
    if (!Number.isInteger(gameId) || gameId <= 0) {
      setStatus("niet-gevonden");
      return;
    }
    let actief = true;
    setStatus("laden");
    api
      .getPartij(gameId)
      .then((p: PartijDetail) => {
        if (!actief) return;
        laadPartij(p);
        setOrientatie(p.zwart?.user_id === user.user_id ? "black" : "white");
        setBewerken(!p.pgn);
        setStatus("ok");
      })
      .catch((e: any) => {
        if (!actief) return;
        setStatus(e?.response?.status === 404 ? "niet-gevonden" : "fout");
      });
    return () => {
      actief = false;
    };
  }, [gameId, ready, isAuthed, user?.user_id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Waarschuwen bij weggaan met onbewaarde wijzigingen
  useEffect(() => {
    if (!gewijzigd && opslag.soort !== "bezig") return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [gewijzigd, opslag.soort]);

  const aantal = model.zetten.length;
  const ga = useCallback(
    (n: number) => {
      setAnalyse(null);
      setPly(Math.max(0, Math.min(aantal, n)));
    },
    [aantal],
  );
  // Vorige/volgende: binnen een variant stap je door de variant; vóór de eerste variantzet ben je terug in de partij
  const vorige = useCallback(() => {
    if (analyse) {
      if (analyse.index > 0)
        setAnalyse({ ...analyse, index: analyse.index - 1 });
      else setAnalyse(null);
    } else ga(ply - 1);
  }, [analyse, ga, ply]);
  const volgende = useCallback(() => {
    if (analyse) {
      if (analyse.index < analyse.zetten.length)
        setAnalyse({ ...analyse, index: analyse.index + 1 });
    } else ga(ply + 1);
  }, [analyse, ga, ply]);

  // Pijltjestoetsen (niet tijdens het typen)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "ArrowLeft") vorige();
      else if (e.key === "ArrowRight") volgende();
      else if (e.key === "Home") ga(0);
      else if (e.key === "End") ga(aantal);
      else if (e.key === "Escape" && analyse) setAnalyse(null);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [ga, vorige, volgende, aantal, analyse]);

  // Variant in beeld houden
  useEffect(() => {
    if (analyse)
      zettenRef.current
        ?.querySelector<HTMLElement>("[data-variant]")
        ?.scrollIntoView({ block: "nearest" });
  }, [analyse]);

  // Huidige zet in beeld houden in de zettenlijst
  useEffect(() => {
    zettenRef.current
      ?.querySelector<HTMLElement>(`[data-ply="${ply}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [ply]);

  /** Bewaart de huidige stand als die verschilt van wat op de server staat. */
  const bewaar = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (conflictRef.current) return;
    if (bezigRef.current) {
      opnieuwRef.current = true;
      return;
    }
    const m = modelRef.current;
    const pgn = m.zetten.length > 0 ? buildPgn(m) : null;
    if (pgn === laatstOpgeslagenRef.current) {
      setGewijzigd(false);
      return;
    }

    bezigRef.current = true;
    setOpslag({ soort: "bezig" });
    try {
      if (pgn === null) {
        // Alle zetten gewist: de notatie op de server mag ook weg
        await api.deletePartij(gameId);
        versieRef.current = null;
        setPartij((p) =>
          p ? { ...p, pgn: null, updated_at: null, updated_by: null } : p,
        );
      } else {
        const res: PartijDetail = await api.savePartij(gameId, {
          pgn,
          expected_updated_at: versieRef.current,
        });
        versieRef.current = res.updated_at;
        setPartij(res);
      }
      laatstOpgeslagenRef.current = pgn;
      setOpslag({ soort: "ok", tijd: new Date() });
      const nogNieuwer =
        modelRef.current.zetten.length > 0 ? buildPgn(modelRef.current) : null;
      setGewijzigd(nogNieuwer !== pgn);
    } catch (e: any) {
      if (e?.response?.status === 409) {
        conflictRef.current = true;
        setOpslag({ soort: "conflict" });
      } else {
        setOpslag({ soort: "fout" });
      }
    } finally {
      bezigRef.current = false;
      if (opnieuwRef.current) {
        opnieuwRef.current = false;
        void bewaar();
      }
    }
  }, [gameId]);

  const planOpslaan = useCallback(
    (ms: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void bewaar(), ms);
    },
    [bewaar],
  );

  // Bij weggaan (bv. terug naar de lijst) een openstaande opslag nog uitvoeren
  useEffect(
    () => () => {
      if (timerRef.current) void bewaar();
    },
    [bewaar],
  );

  /** Wijziging aan de partij. Zetten worden meteen bewaard, getypt commentaar na een korte pauze. */
  const wijzig = (m: PartijModel, vertraging = 300) => {
    // Zetten die veranderd zijn, moeten opnieuw automatisch gemarkeerd kunnen worden
    const tot = Math.min(
      autoGemarkeerdTot(m),
      gelijkeZetten(modelRef.current, m),
    );
    if (String(tot) !== (m.headers[AUTO_HEADER] ?? "0")) {
      const headers = { ...m.headers };
      if (tot > 0) headers[AUTO_HEADER] = String(tot);
      else delete headers[AUTO_HEADER];
      m = { ...m, headers };
    }
    modelRef.current = m;
    setModel(m);
    setGewijzigd(true);
    planOpslaan(vertraging);
  };

  const onZet = (from: string, to: string) => {
    if (!bewerken) {
      analyseZet(from, to);
      return;
    }
    const zet = probeerZet(fenNaPly(model, ply), from, to);
    if (!zet) {
      setBoardKey((k) => k + 1);
      return;
    }
    // Zelfde zet als de volgende in de partij: gewoon verder stappen
    if (model.zetten[ply]?.san === zet.san) {
      setPly(ply + 1);
      return;
    }
    if (
      ply < aantal &&
      !window.confirm(
        `De ${aantal - ply} volgende halve zet(ten) worden vervangen. Doorgaan?`,
      )
    ) {
      setBoardKey((k) => k + 1);
      return;
    }
    wijzig({
      ...model,
      zetten: [...model.zetten.slice(0, ply), zet],
      comments: [...model.comments.slice(0, ply + 1), ""],
      annotaties: [...(model.annotaties ?? [""]).slice(0, ply + 1), ""],
    });
    setPly(ply + 1);
  };

  // Zet in analysemodus: start of verleng een variant
  const analyseZet = (from: string, to: string) => {
    const zet = probeerZet(huidigeFen, from, to);
    if (!zet) {
      setBoardKey((k) => k + 1);
      return;
    }
    if (!analyse) {
      // Zelfde zet als in de partij: gewoon verder stappen in de partij
      if (model.zetten[ply]?.san === zet.san) {
        setPly(ply + 1);
        return;
      }
      setAnalyse({ vanaf: ply, zetten: [zet], index: 1 });
      return;
    }
    if (analyse.zetten[analyse.index]?.san === zet.san) {
      setAnalyse({ ...analyse, index: analyse.index + 1 });
      return;
    }
    setAnalyse({
      ...analyse,
      zetten: [...analyse.zetten.slice(0, analyse.index), zet],
      index: analyse.index + 1,
    });
  };

  const wijzigPromotie = (stuk: string) => {
    const huidige = model.zetten[ply - 1];
    if (!huidige) return;
    const zet = probeerZet(
      fenNaPly(model, ply - 1),
      huidige.from,
      huidige.to,
      stuk,
    );
    if (!zet) return;
    wijzig({
      ...model,
      zetten: [...model.zetten.slice(0, ply - 1), zet],
      comments: model.comments.slice(0, ply + 1),
      annotaties: (model.annotaties ?? [""]).slice(0, ply + 1),
    });
  };

  const wisVanafHier = () => {
    if (ply >= aantal) return;
    if (
      !window.confirm(
        `De ${aantal - ply} halve zet(ten) na deze stelling wissen?`,
      )
    )
      return;
    wijzig({
      ...model,
      zetten: model.zetten.slice(0, ply),
      comments: model.comments.slice(0, ply + 1),
      annotaties: (model.annotaties ?? [""]).slice(0, ply + 1),
    });
  };

  // Automatisch markeren met Stockfish (loopt op de achtergrond, in de browser).
  // Zetten die nog niet geanalyseerd zijn (header AutoMarkering) worden vanzelf gemarkeerd:
  // bestaande partijen bij het openen, nieuwe of gewijzigde zetten meteen na het invoeren.
  const [auto, setAuto] = useState<{ klaar: number; totaal: number } | null>(
    null,
  );
  const autoAbortRef = useRef<AbortController | null>(null);
  const autoUitRef = useRef(false); // gestopt of mislukt: niet meer opnieuw proberen op deze pagina
  const autoNetKlaarRef = useRef(false); // vorig blok net klaar: meteen verder, zonder pauze
  // Markeringen van het lopende blok: meteen getoond, pas aan het einde van het blok bewaard
  const [voorlopig, setVoorlopig] = useState<{
    model: PartijModel;
    markeringen: Map<number, Annotatie>;
  } | null>(null);
  const voorlopigGeldigTot = useMemo(
    () => (voorlopig ? gelijkeZetten(voorlopig.model, model) : 0),
    [voorlopig, model],
  );
  /** Markering van zet p: de bewaarde, of anders die van het lopende blok. */
  const markeringOp = (p: number): Annotatie =>
    model.annotaties?.[p] ||
    (p <= voorlopigGeldigTot ? voorlopig?.markeringen.get(p) : undefined) ||
    "";
  useEffect(() => () => autoAbortRef.current?.abort(), []);

  /** Markeert het volgende blok nog niet geanalyseerde zetten, zonder eigen markeringen te overschrijven. */
  const markeerVolgendBlok = async () => {
    if (autoAbortRef.current || autoUitRef.current || conflictRef.current)
      return;
    const m = modelRef.current;
    const van = autoGemarkeerdTot(m) + 1;
    // Per blok (20 halve zetten), zodat het resultaat tussendoor al bewaard wordt
    const tot = Math.min(m.zetten.length, van + 19);
    if (van > tot) return;
    const ctrl = new AbortController();
    autoAbortRef.current = ctrl;
    setVoorlopig({ model: m, markeringen: new Map() });
    try {
      const voorstel = await autoMarkeer(
        m.startFen,
        m.zetten,
        van,
        tot,
        (klaar) =>
          setAuto({
            klaar: van - 1 + Math.max(0, klaar - 1),
            totaal: modelRef.current.zetten.length,
          }),
        ctrl.signal,
        (ply, markering) => {
          if (!markering) return;
          setVoorlopig((v) =>
            v && v.model === m
              ? { model: m, markeringen: new Map(v.markeringen).set(ply, markering) }
              : v,
          );
        },
      );
      const nu = modelRef.current;
      // Intussen zetten veranderd? Enkel het deel dat nog hetzelfde is, telt.
      const geldigTot = Math.min(tot, gelijkeZetten(m, nu));
      if (geldigTot < van) return;
      const annotaties = [...(nu.annotaties ?? [])];
      while (annotaties.length <= nu.zetten.length) annotaties.push("");
      voorstel.forEach((a, p) => {
        if (p <= geldigTot && !annotaties[p]) annotaties[p] = a;
      });
      wijzig({
        ...nu,
        annotaties,
        headers: {
          ...nu.headers,
          [AUTO_HEADER]: String(Math.max(geldigTot, autoGemarkeerdTot(nu))),
        },
      });
      autoNetKlaarRef.current = true;
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        autoUitRef.current = true;
        toast({
          title: "Automatisch markeren mislukt",
          variant: "destructive",
        });
      }
    } finally {
      if (autoAbortRef.current === ctrl) autoAbortRef.current = null;
      setAuto(null);
      setVoorlopig(null);
    }
  };

  // Zijn er zetten die nog niet geanalyseerd zijn? Dan na een korte pauze verder markeren.
  useEffect(() => {
    if (status !== "ok" || auto || autoUitRef.current) return;
    if (autoGemarkeerdTot(model) >= model.zetten.length) return;
    // Na een eigen blok meteen verder; na het invoeren van een zet even wachten op de volgende
    const pauze = autoNetKlaarRef.current ? 0 : 800;
    autoNetKlaarRef.current = false;
    const t = setTimeout(() => void markeerVolgendBlok(), pauze);
    return () => clearTimeout(t);
  }, [model, status, auto]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Markering van de huidige zet zetten; nogmaals klikken haalt ze weg. */
  const zetAnnotatie = (a: Annotatie) => {
    if (ply <= 0) return;
    const annotaties = [...(model.annotaties ?? [])];
    while (annotaties.length <= aantal) annotaties.push("");
    annotaties[ply] = annotaties[ply] === a ? "" : a;
    wijzig({ ...model, annotaties });
  };

  const zetComment = (tekst: string) => {
    const comments = [...model.comments];
    comments[ply] = tekst;
    wijzig({ ...model, comments }, 2500);
  };

  const plakPgn = () => {
    if (!partij) return;
    try {
      const m = vulHeadersAan(parsePgn(plakTekst), partij);
      if (m.zetten.length === 0)
        throw new Error("Er staan geen zetten in deze PGN.");
      if (
        aantal > 0 &&
        !window.confirm(
          "De huidige zetten en commentaren worden vervangen. Doorgaan?",
        )
      )
        return;
      wijzig(m);
      setPly(0);
      setPlakOpen(false);
      setPlakTekst("");
      setPlakFout(null);
    } catch (e) {
      setPlakFout(e instanceof Error ? e.message : "Ongeldige PGN");
    }
  };

  const verwijderen = async () => {
    if (!partij?.pgn) return;
    if (
      !window.confirm(
        "De notatie en alle commentaren van deze partij verwijderen? Dit kan niet ongedaan gemaakt worden.",
      )
    )
      return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    setBezig(true);
    try {
      await api.deletePartij(partij.game_id);
      laadPartij({ ...partij, pgn: null, updated_at: null, updated_by: null });
      setOpslag({ soort: "idle" });
      setBewerken(true);
      toast({ title: "Notatie verwijderd" });
    } catch (e: any) {
      toast({
        title: "Verwijderen mislukt",
        description: e?.response?.data?.message,
        variant: "destructive",
      });
    } finally {
      setBezig(false);
    }
  };

  const [gekopieerd, setGekopieerd] = useState(false);
  const [pgnOpen, setPgnOpen] = useState(false);
  const kopieer = async () => {
    const pgn = buildPgn(model);
    try {
      await navigator.clipboard.writeText(pgn);
    } catch {
      // Oudere browsers / geen toestemming: via een tijdelijk tekstveld
      const t = document.createElement("textarea");
      t.value = pgn;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      const ok = document.execCommand("copy");
      t.remove();
      if (!ok) {
        toast({
          title: "Kopiëren mislukt",
          description: "Gebruik de downloadknop.",
          variant: "destructive",
        });
        return;
      }
    }
    setGekopieerd(true);
    setTimeout(() => setGekopieerd(false), 2000);
  };

  const download = () => {
    const blob = new Blob([buildPgn(model)], {
      type: "application/x-chess-pgn",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const naam =
      `${model.headers.White ?? "wit"}-${model.headers.Black ?? "zwart"}`.replace(
        /[^\w-]+/g,
        "_",
      );
    a.download = `${naam}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const huidigeFen = analyse
    ? analyse.index > 0
      ? analyse.zetten[analyse.index - 1].fen
      : fenNaPly(model, analyse.vanaf)
    : fenNaPly(model, ply);
  const engine = useStockfish(huidigeFen, engineAan && !!partij);

  // Alle stellingen tot die op het bord (ook binnen een analysevariant), voor de openingsnaam
  const stellingenTotNu = useMemo(() => {
    const tot = analyse ? analyse.vanaf : ply;
    const lijst = [model.startFen, ...model.zetten.slice(0, tot).map((z) => z.fen)];
    if (analyse)
      lijst.push(...analyse.zetten.slice(0, analyse.index).map((z) => z.fen));
    return lijst;
  }, [model, ply, analyse]);
  const opening = useOpening(stellingenTotNu);

  const laatsteZet = model.zetten[ply - 1];
  const variant = analyse && (
    <VariantRegel
      analyse={analyse}
      onKies={(index) => setAnalyse({ ...analyse, index })}
      onSluit={() => setAnalyse(null)}
    />
  );
  const bordZet = analyse
    ? analyse.index > 0
      ? analyse.zetten[analyse.index - 1]
      : laatsteZet
    : laatsteZet;
  // Markering op het bord: enkel bij een zet uit de partij, niet in een analysevariant
  const bordAnnotatie =
    !analyse || analyse.index === 0
      ? annotatieInfo(markeringOp(ply))
      : undefined;
  const bordBadge = useMemo(
    () =>
      bordAnnotatie && laatsteZet
        ? {
            square: laatsteZet.to,
            symbol: bordAnnotatie.symbool,
            color: bordAnnotatie.kleur,
            label: bordAnnotatie.label,
          }
        : null,
    [bordAnnotatie, laatsteZet],
  );
  const highlights = useMemo(
    () => (bordZet ? [bordZet.from, bordZet.to] : []),
    [bordZet],
  );

  if (status === "laden" || !ready) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Partij laden…
      </p>
    );
  }
  if (status !== "ok" || !partij) {
    return (
      <div className="mx-auto max-w-xl px-3 py-10 text-center">
        <p className="text-sm text-muted-foreground">
          {status === "fout"
            ? "De partij kon niet geladen worden. Probeer het later opnieuw."
            : isAuthed
              ? "Deze partij bestaat niet, of je speelde ze niet. Enkel de twee spelers van een partij kunnen de notatie bekijken."
              : "Log in om je partijen te bekijken."}
        </p>
        <Link
          href="/partijen"
          className="mt-3 inline-block text-sm text-mainAccent hover:underline"
        >
          Naar je partijendatabase
        </Link>
      </div>
    );
  }

  const boven = orientatie === "white" ? partij.zwart : partij.wit;
  const onder = orientatie === "white" ? partij.wit : partij.zwart;
  const isPromotie =
    bewerken && laatsteZet?.san.includes("=") && ply === aantal;

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 md:px-4 md:py-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            href="/partijen"
            className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-mainAccent"
          >
            <ArrowLeft className="h-3 w-3" /> Partijendatabase
          </Link>
          <h1 className="truncate text-lg font-bold text-textColor">
            <PlayerLink name={partij.wit.naam} /> –{" "}
            {partij.zwart?.naam ? <PlayerLink name={partij.zwart.naam} /> : null}{" "}
            <span className="font-semibold text-muted-foreground">
              {pgnResultaat(partij.result).replace("1/2", "½")}
            </span>
          </h1>
          <p className="text-xs text-muted-foreground">
            {partij.toernooi.naam}
            {partij.toernooi.class_name
              ? ` · ${partij.toernooi.class_name}`
              : ""}{" "}
            · {rondeLabel(partij.ronde)} ·{" "}
            {new Date(partij.datum).toLocaleDateString("nl-BE")}
          </p>
        </div>
      </div>

      <div
        ref={rasterRef}
        className="grid gap-4 lg:grid-cols-[minmax(0,var(--bord))_minmax(0,1fr)]"
        style={{ "--bord": `${bordBreedte}px` } as React.CSSProperties}
      >
        {/* Bord */}
        <div className="min-w-0">
          <SpelerBalk naam={boven?.naam} wit={orientatie === "black"} />
          <div className="relative mx-auto my-1 flex w-full max-w-[548px] items-stretch gap-1.5 lg:max-w-none">
            {engineAan && (
              <EvalBalk resultaat={engine} orientatie={orientatie} />
            )}
            <div className="min-w-0 flex-1">
              <ChessBoard
                key={boardKey}
                fen={huidigeFen}
                onMove={onZet}
                draggable /* buiten bewerkmodus = analysemodus */
                orientation={orientatie}
                highlightedSquares={highlights}
                squareBadge={bordBadge}
                fillWidth
              />
            </div>
            {/* Greep om het bord groter of kleiner te maken (desktop) */}
            <div
              role="separator"
              aria-label="Bordgrootte aanpassen"
              title="Sleep om het bord te vergroten of verkleinen (dubbelklik: standaard)"
              onPointerDown={startSlepen}
              onPointerMove={sleep}
              onPointerUp={stopSlepen}
              onPointerCancel={stopSlepen}
              onDoubleClick={resetBord}
              className="absolute -bottom-1.5 -right-1.5 hidden h-5 w-5 cursor-nwse-resize touch-none items-end justify-end p-0.5 text-muted-foreground hover:text-mainAccent lg:flex"
            >
              <svg viewBox="0 0 10 10" className="h-3 w-3" aria-hidden>
                <path d="M9 1 1 9M9 5 5 9M9 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
          <SpelerBalk naam={onder?.naam} wit={orientatie === "white"} />

          <div className="mt-2 flex items-center justify-center gap-1">
            <NavKnop label="Begin" onClick={() => ga(0)} disabled={ply === 0}>
              <ChevronFirst className="h-4 w-4" />
            </NavKnop>
            <NavKnop
              label="Vorige zet"
              onClick={vorige}
              disabled={!analyse && ply === 0}
            >
              <ChevronLeft className="h-4 w-4" />
            </NavKnop>
            <span className="w-16 text-center text-xs tabular-nums text-muted-foreground">
              {ply} / {aantal}
            </span>
            <NavKnop
              label="Volgende zet"
              onClick={volgende}
              disabled={
                analyse ? analyse.index >= analyse.zetten.length : ply >= aantal
              }
            >
              <ChevronRight className="h-4 w-4" />
            </NavKnop>
            <NavKnop
              label="Einde"
              onClick={() => ga(aantal)}
              disabled={ply >= aantal}
            >
              <ChevronLast className="h-4 w-4" />
            </NavKnop>
            <NavKnop
              label="Bord draaien"
              onClick={() =>
                setOrientatie((o) => (o === "white" ? "black" : "white"))
              }
            >
              <Repeat className="h-4 w-4" />
            </NavKnop>
          </div>
          {/* Op gsm onder het bord, op desktop rechtsboven */}
          <div className="mt-2 lg:hidden space-y-1">
            <OpeningRegel opening={opening} />
            <EngineLijnen
              resultaat={engine}
              fen={huidigeFen}
              aan={engineAan}
              onWissel={wisselEngine}
            />
          </div>
          {isPromotie && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1 text-xs">
              <span className="text-muted-foreground">Promotie tot:</span>
              {PROMOTIE.map(({ stuk, label }) => (
                <Button
                  key={stuk}
                  size="sm"
                  variant={
                    laatsteZet!.san.includes(`=${stuk.toUpperCase()}`)
                      ? "default"
                      : "outline"
                  }
                  className="h-7 px-2"
                  onClick={() => wijzigPromotie(stuk)}
                >
                  {label}
                </Button>
              ))}
            </div>
          )}
        </div>

        {/* Zetten, commentaar en acties */}
        <div className="flex min-w-0 flex-col gap-2">
          <div className="hidden lg:block space-y-1">
            <OpeningRegel opening={opening} />
            <EngineLijnen
              resultaat={engine}
              fen={huidigeFen}
              aan={engineAan}
              onWissel={wisselEngine}
            />
          </div>
          <div
            ref={zettenRef}
            className="max-h-[420px] min-h-[120px] overflow-y-auto rounded-lg border border-border/60 bg-surface p-2 text-sm leading-7"
          >
            {model.comments[0] && (
              <button
                type="button"
                data-ply={0}
                onClick={() => ga(0)}
                title={kortCommentaar(model.comments[0])}
                className={`mb-1 mr-1 inline-flex items-center gap-1 rounded px-1 text-xs transition-colors ${
                  ply === 0
                    ? "bg-mainAccent text-white"
                    : "text-muted-foreground hover:bg-neutral-100"
                }`}
              >
                <MessageSquare className="h-3 w-3" /> Beginstelling
              </button>
            )}
            {analyse && analyse.vanaf === 0 && variant}
            {aantal === 0
              ? !analyse && (
                  <p className="text-xs text-muted-foreground">
                    Nog geen zetten genoteerd.
                  </p>
                )
              : model.zetten.map((z, i) => {
                  const p = i + 1;
                  const comment = model.comments[p];
                  const markering = annotatieInfo(markeringOp(p));
                  const actief = ply === p && (!analyse || analyse.index === 0);
                  // Na een variant het zetnummer herhalen ("12… Nf6"), zoals op Lichess
                  const naVariant = !!analyse && analyse.vanaf === i && i > 0;
                  return (
                    <Fragment key={i}>
                      <span>
                        {z.wit && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            {z.nummer}.
                          </span>
                        )}
                        {!z.wit && (i === 0 || naVariant) && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            {z.nummer}…
                          </span>
                        )}
                        <button
                          type="button"
                          data-ply={p}
                          onClick={() => ga(p)}
                          title={comment ? kortCommentaar(comment) : undefined}
                          aria-label={[
                            z.san,
                            markering?.label.toLowerCase(),
                            comment ? "met commentaar" : undefined,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                          className={`mx-0.5 inline-flex items-center gap-0.5 rounded px-1 font-medium transition-colors ${
                            actief
                              ? "bg-mainAccent text-white"
                              : "text-textColor hover:bg-neutral-100"
                          }`}
                        >
                          {z.san}
                          {markering && (
                            <span
                              className="-ml-0.5 font-bold"
                              style={actief ? undefined : { color: markering.kleur }}
                              title={markering.label}
                            >
                              {markering.symbool}
                            </span>
                          )}
                          {/* Commentaar enkel als icoontje; de volledige tekst staat onder de lijst */}
                          {comment && (
                            <MessageSquare
                              className={`h-3 w-3 ${actief ? "text-white" : "text-mainAccent"}`}
                              aria-hidden
                            />
                          )}
                        </button>
                      </span>
                      {analyse && analyse.vanaf === p && variant}
                    </Fragment>
                  );
                })}
            {aantal > 0 && (
              <span className="ml-1 text-xs font-semibold text-muted-foreground">
                {model.headers.Result ?? "*"}
              </span>
            )}
          </div>

          {bewerken && ply > 0 && (
            <div
              role="group"
              aria-label="Markering van de zet"
              className="flex flex-wrap items-center gap-1"
            >
              {ANNOTATIES.map((a) => {
                const gekozen = model.annotaties?.[ply] === a.symbool;
                return (
                  <button
                    key={a.symbool}
                    type="button"
                    onClick={() => zetAnnotatie(a.symbool)}
                    aria-pressed={gekozen}
                    title={gekozen ? `${a.label} (klik om te wissen)` : a.label}
                    className={`inline-flex h-7 min-w-[2rem] items-center justify-center gap-1 rounded-md border px-1.5 text-xs font-bold transition-colors ${
                      gekozen
                        ? "border-transparent text-white"
                        : "border-border/60 bg-surface hover:bg-neutral-100"
                    }`}
                    style={
                      gekozen
                        ? { backgroundColor: a.kleur }
                        : { color: a.kleur }
                    }
                  >
                    {a.symbool}
                    <span
                      className={`hidden font-medium sm:inline ${gekozen ? "text-white" : "text-muted-foreground"}`}
                    >
                      {a.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {bewerken ? (
            <div>
              <label
                htmlFor="comment"
                className="mb-1 block text-xs font-medium text-textColor"
              >
                {ply === 0
                  ? "Commentaar bij de beginstelling"
                  : `Commentaar na ${laatsteZet?.wit ? `${laatsteZet.nummer}.` : `${laatsteZet?.nummer}…`} ${laatsteZet?.san}`}
              </label>
              <Textarea
                id="comment"
                value={model.comments[ply] ?? ""}
                onChange={(e) => zetComment(e.target.value)}
                onKeyDown={(e) => {
                  // Enter bewaart, Shift+Enter voor een nieuwe regel
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void bewaar();
                  }
                }}
                onBlur={() => void bewaar()}
                placeholder="Wat dacht je hier? Een betere zet, een gemiste kans… (Enter om op te slaan)"
                rows={3}
                className="text-sm"
              />
            </div>
          ) : (
            model.comments[ply] && (
              <div className="break-words rounded-lg border-l-2 border-mainAccent bg-mainAccent/5 px-3 py-2 text-sm text-textColor">
                {model.comments[ply]}
              </div>
            )
          )}

          {/* Acties rechtsonder, onder de notatie */}
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {bewerken && partij.pgn && (
              <Button
                variant="ghost"
                size="sm"
                className="mr-auto text-red-600 hover:text-red-600"
                onClick={verwijderen}
                disabled={bezig}
              >
                <Trash2 className="mr-1 h-3.5 w-3.5" /> Verwijderen
              </Button>
            )}
            {bewerken ? (
              <>
                {aantal > 0 && (
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={() => {
                      void bewaar();
                      setPlakOpen(false);
                      setBewerken(false);
                    }}
                  >
                    <Check className="mr-1 h-3.5 w-3.5" /> Klaar
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPlakOpen((o) => !o)}
                >
                  <ClipboardPaste className="mr-1 h-3.5 w-3.5" /> PGN plakken
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={wisVanafHier}
                  disabled={ply >= aantal}
                >
                  <Scissors className="mr-1 h-3.5 w-3.5" /> Wis volgende zetten
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setAnalyse(null);
                  setBewerken(true);
                }}
              >
                <Pencil className="mr-1 h-3.5 w-3.5" /> Bewerken
              </Button>
            )}
            {aantal > 0 && (
              <Button
                variant={pgnOpen ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setPgnOpen((o) => !o)}
                aria-expanded={pgnOpen}
              >
                <FileText className="mr-1 h-3.5 w-3.5" /> PGN
              </Button>
            )}
          </div>

          {bewerken && (
            <p className="text-xs text-muted-foreground">
              {aantal === 0
                ? "Speel de zetten op het bord (klikken of slepen), of plak een PGN van bv. Lichess of Chess.com."
                : "Speel een zet op het bord om verder te noteren. Klik een zet in de lijst om er een markering (!, ?, …) of commentaar bij te zetten. Alles wordt automatisch opgeslagen."}
            </p>
          )}

          {pgnOpen && aantal > 0 && (
            <div className="relative rounded-lg border border-border/60 bg-surface">
              <div className="absolute right-1.5 top-1.5 flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 bg-surface px-0"
                  onClick={kopieer}
                  title={gekopieerd ? "Gekopieerd" : "PGN kopiëren"}
                  aria-label="PGN kopiëren"
                >
                  {gekopieerd ? (
                    <Check className="h-3.5 w-3.5 text-green-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 bg-surface px-0"
                  onClick={download}
                  title="PGN downloaden"
                  aria-label="PGN downloaden"
                >
                  <Download className="h-3.5 w-3.5" />
                </Button>
              </div>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words p-2 pr-20 font-mono text-[11px] leading-relaxed text-textColor">
                {buildPgn(model)}
              </pre>
            </div>
          )}

          {plakOpen && (
            <div className="rounded-lg border border-border/60 bg-surface p-2">
              <Textarea
                value={plakTekst}
                onChange={(e) => setPlakTekst(e.target.value)}
                placeholder={
                  '[Event "..."]\n\n1. e4 e5 2. Nf3 {commentaar} Nc6 ...'
                }
                rows={6}
                className="font-mono text-xs"
              />
              {plakFout && (
                <p className="mt-1 text-xs text-red-600">{plakFout}</p>
              )}
              <div className="mt-2 flex gap-1.5">
                <Button
                  size="sm"
                  onClick={plakPgn}
                  disabled={!plakTekst.trim()}
                >
                  Inladen
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setPlakOpen(false);
                    setPlakFout(null);
                  }}
                >
                  Sluiten
                </Button>
              </div>
            </div>
          )}

          {partij.updated_at && (
            <p className="text-[11px] text-muted-foreground">
              Laatst aangepast
              {partij.updated_by?.naam ? (
                <>
                  {" "}door <PlayerLink name={partij.updated_by.naam} />
                </>
              ) : null}{" "}
              op{" "}
              {new Date(partij.updated_at).toLocaleString("nl-BE", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
          )}
          {auto && (
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
              <span className="shrink-0">Zetten automatisch markeren…</span>
              <div className="h-1.5 min-w-[60px] flex-1 overflow-hidden rounded-full bg-neutral-200">
                <div
                  className="h-full rounded-full bg-mainAccent transition-[width]"
                  style={{
                    width: `${auto.totaal ? (100 * auto.klaar) / auto.totaal : 0}%`,
                  }}
                />
              </div>
              <span className="tabular-nums">
                {auto.klaar}/{auto.totaal}
              </span>
              <button
                type="button"
                className="underline"
                onClick={() => {
                  autoUitRef.current = true;
                  autoAbortRef.current?.abort();
                }}
              >
                Stoppen
              </button>
            </div>
          )}
          <OpslagRegel
            status={opslag}
            gewijzigd={gewijzigd}
            onOpnieuw={() => void bewaar()}
          />
        </div>
      </div>
    </div>
  );
}

/** Analysevariant in de zettenlijst, ingesprongen na de zet waar ze afsplitst (zoals op Lichess). */
function VariantRegel({
  analyse,
  onKies,
  onSluit,
}: {
  analyse: { vanaf: number; zetten: PartijZet[]; index: number };
  onKies: (index: number) => void;
  onSluit: () => void;
}) {
  return (
    <div
      data-variant
      className="group my-0.5 ml-2 flex items-start gap-1 border-l-2 border-mainAccent/50 pl-1.5 text-xs leading-6 text-muted-foreground"
    >
      <div className="min-w-0 flex-1">
        {analyse.zetten.map((z, i) => (
          <span key={i}>
            {z.wit && <span className="ml-0.5">{z.nummer}.</span>}
            {!z.wit && i === 0 && <span className="ml-0.5">{z.nummer}…</span>}
            <button
              type="button"
              onClick={() => onKies(i + 1)}
              className={`mx-0.5 rounded px-1 transition-colors ${
                analyse.index === i + 1
                  ? "bg-mainAccent font-medium text-white"
                  : "text-textColor/80 hover:bg-neutral-100"
              }`}
            >
              {z.san}
            </button>
          </span>
        ))}
      </div>
      <button
        type="button"
        onClick={onSluit}
        className="mt-1 shrink-0 rounded p-0.5 text-muted-foreground hover:bg-neutral-100 hover:text-textColor"
        title="Variant verwijderen (Esc)"
        aria-label="Variant verwijderen"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

function SpelerBalk({ naam, wit }: { naam?: string | null; wit: boolean }) {
  return (
    <div className="mx-auto flex w-full max-w-[520px] items-center gap-1.5 px-1 text-sm font-medium text-textColor lg:max-w-none">
      <span
        className={`h-3 w-3 rounded-full border border-[#9ca3af] ${wit ? "bg-[#ffffff]" : "bg-[#1f2937]"}`}
      />
      {naam ? <PlayerLink name={naam} /> : "?"}
    </div>
  );
}

function NavKnop({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-8 w-9 px-0"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      {children}
    </Button>
  );
}

function OpslagRegel({
  status,
  gewijzigd,
  onOpnieuw,
}: {
  status: OpslagStatus;
  gewijzigd: boolean;
  onOpnieuw: () => void;
}) {
  if (status.soort === "bezig") {
    return (
      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" /> Opslaan…
      </p>
    );
  }
  if (status.soort === "fout") {
    return (
      <p className="flex items-center gap-1 text-[11px] font-medium text-red-600">
        <AlertTriangle className="h-3 w-3" /> Opslaan mislukt.
        <button type="button" onClick={onOpnieuw} className="underline">
          Opnieuw proberen
        </button>
      </p>
    );
  }
  if (status.soort === "conflict") {
    return (
      <p className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-red-600">
        <AlertTriangle className="h-3 w-3" /> Je tegenstander heeft de partij
        intussen aangepast; je laatste wijziging is niet opgeslagen.
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="underline"
        >
          Herladen
        </button>
      </p>
    );
  }
  if (gewijzigd) {
    return (
      <p className="text-[11px] text-muted-foreground">
        Wijzigingen worden opgeslagen…
      </p>
    );
  }
  if (status.soort === "ok") {
    return (
      <p className="flex items-center gap-1 text-[11px] text-green-600">
        <CheckCircle2 className="h-3 w-3" /> Automatisch opgeslagen om{" "}
        {status.tijd.toLocaleTimeString("nl-BE", {
          hour: "2-digit",
          minute: "2-digit",
        })}
      </p>
    );
  }
  return null;
}
