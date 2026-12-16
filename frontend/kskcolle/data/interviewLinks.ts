/**
 * Welke speler (user_id) welk interview kreeg, voor de link op het profiel.
 * Apart van data/interviews.ts zodat het profiel niet alle interviewteksten moet laden.
 * Nieuw interview? Voeg het hier ook toe: user_id → id van het interview.
 */
export const INTERVIEW_BY_USER: Record<number, string> = {
  382: "dirk-lutz",
  486: "wim-weyers",
  309: "leon-coppens",
  468: "piet-vandeveire",
  347: "tijs-elsen",
  412: "bart-schittekat",
  465: "frans-van-mullem",
  350: "patrick-gillis",
  782: "paul-sonnaert",
  471: "peter-verbeeren",
  902: "gust-verbeke",
  757: "jose-rotthier",
}
