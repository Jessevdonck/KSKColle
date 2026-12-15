export enum TournamentType {
  SWISS = "SWISS",
  ROUND_ROBIN = "ROUND_ROBIN",
}
export interface User {
  user_id: number;
  voornaam: string;
  achternaam: string;
  geboortedatum?: Date | null;
  email: string | null;
  guardian_email?: string | null;
  guardian_phone?: string | null;
  tel_nummer: string;
  schaakrating_elo: number;
  schaakrating_difference?: number;
  schaakrating_max?: number;
  /** Huidige aparte blitzrating (null = nog geen blitztoernooi gespeeld) */
  blitz_rating?: number | null;
  /** Hoogste blitzrating ooit */
  blitz_rating_max?: number | null;
  /** Verschil in blitzrating na het laatste blitztoernooi */
  blitz_rating_difference?: number | null;
  is_admin?: boolean;
  is_youth?: boolean;
  /** Stap (Stappenmethode 1-6) van een jeugdspeler */
  jeugd_stap?: number | null;
  overleden?: boolean;
  overlijdensjaar?: number | null;
  fide_id?: number;
  nationaal_id?: number;
  lid_sinds: Date;
  adres_straat: string;      
  adres_nummer: string;   
  adres_bus: string;          
  adres_postcode: string;      
  adres_gemeente: string;       
  adres_land: string;   
  vast_nummer?: string;
  avatar_url?: string;
  roles?: string[];
  // Lidgeld status
  lidgeld_betaald: boolean;
  lidgeld_periode_start?: Date | null;
  lidgeld_periode_eind?: Date | null;
  bondslidgeld_betaald: boolean;
  bondslidgeld_periode_start?: Date | null;
  bondslidgeld_periode_eind?: Date | null;
  jeugdlidgeld_betaald: boolean;
  jeugdlidgeld_periode_start?: Date | null;
  jeugdlidgeld_periode_eind?: Date | null;
  /** Publieke API: zelfde als `lidgeld_betaald` in de database. */
  membership_valid?: boolean;
  /** Jubileum-mijlpaal: 25 of 50 (jaar lid), alleen voor actieve leden. */
  jubileum_jaren?: number | null;
  /** Viert dit jaar exact 25 of 50 jaar lidmaatschap (uitlichting spelerslijst). */
  jubileum_dit_jaar?: boolean;
}

export interface PasswordResetRequest {
  email: string;
}

export interface PasswordResetResponse {
  message: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

export interface ValidateTokenResponse {
  valid: boolean;
}

export interface GeneratePasswordResponse {
  message: string;
}

export interface CreateUserResponse {
  userId: number;
  message: string;
}

export interface CreateUserRequest {
  voornaam: string;
  achternaam: string;
  email?: string;
  guardian_email?: string;
  guardian_phone?: string;
  geboortedatum?: string;
  tel_nummer: string;
  vast_nummer?: string;
  schaakrating_elo?: number;
  is_admin?: boolean;
  is_youth?: boolean;
  fide_id?: number;
  lid_sinds?: string;
  adres_straat?: string;
  adres_nummer?: string;
  adres_bus?: string;
  adres_postcode?: string;
  adres_gemeente?: string;
  adres_land?: string;
  roles?: string[];
}

export interface CalendarEvent {
  event_id: number
  title: string
  description: string
  date: string
  startuur: string
  type: string
  tournament_id?: number
  is_youth?: boolean
  category?: string | string[] // JSON array van stappen of string
  instructors?: string // JSON array van lesgever namen
  begeleider?: string // JSON array van begeleider namen
  /** Leeg = clublokaal (Café De Graanmaat) */
  locatie?: string | null
}

export interface CalendarEventInput {
  id?: number
  title: string
  description: string
  date: Date
  startuur: string
  type: string
  tournament_id?: number
  is_youth?: boolean
  category?: string | string[] // JSON array van stappen of string
  instructors?: string // JSON array van lesgever namen
}

export interface Game {
  game_id: number;
  round_id: number;
  speler1_id: number;
  speler2_id: number | null;
  winnaar_id: number | null;
  result: string | null;
  uitgestelde_datum: Date | null;
  board_position?: number | null;
  original_game_id?: number | null;
  speler1: User;
  speler2: User | null;
  round: Round;
}

export type Round = {
  round_id: number;
  tournament_id: number;
  ronde_nummer: number;
  ronde_datum: Date;
  startuur: string;
  type: 'REGULAR' | 'MAKEUP';
  label?: string;
  calendar_event_id?: number;
  is_sevilla_imported: boolean;
  games: Game[];
};

export type MakeupDay = {
  id: number
  round_after: number
  date: string
  startuur: string
  label?: string
  calendar_event_id?: number
}


export type Toernooi = {
  tournament_id: number;
  naam: string;
  rondes: number;
  type: TournamentType;
  participations: Participation[];
  finished: boolean;
  rating_enabled: boolean;
  megaschaak_enabled: boolean;
  megaschaak_deadline?: string | null;
  rounds: Round[];
  class_name?: string | null;
};

export type Participation = {
  user_id: number;
  tournament_id: number;
  user: User;
  score: number;
  tie_break: number;
};

export interface GameWithRoundAndTournament {
  game_id: number;
  round_id: number;
  speler1_id: number;
  speler2_id: number | null;
  winnaar_id: number | null;
  result: string | null;
  uitgestelde_datum: Date | null;
  board_position?: number | null;
  original_game_id?: number | null;
  speler1_naam: string;
  speler2_naam: string | null;
  speler1_rating?: number;
  speler2_rating?: number | null;
  /** Rating bij de start van het toernooi (Sevilla), anders de huidige ELIO. */
  speler1_rating_at_time?: number | null;
  speler2_rating_at_time?: number | null;
  /** Ratingwinst/verlies in dit toernooi (sevilla_rating_change). */
  rating_change_in_tournament?: number | null;
  round: {
    round_id: number;
    tournament_id: number;
    ronde_nummer: number;
    ronde_datum: Date;
    startuur: string;
    type?: 'REGULAR' | 'MAKEUP';
    label?: string;
    tournament: {
      tournament_id: number;
      naam: string;
      rondes: number;
      class_name?: string | null;
      finished?: boolean;
      is_youth?: boolean;
    };
  };
}

export interface MegaschaakPlayer {
  user_id: number;
  voornaam: string;
  achternaam: string;
  schaakrating_elo: number;
  is_youth: boolean;
  avatar_url?: string;
  cost: number;
  class_name?: string;
}

export interface MegaschaakTeamPlayer {
  id: number;
  player_id: number;
  cost: number;
  player: {
    user_id: number;
    voornaam: string;
    achternaam: string;
    schaakrating_elo: number;
    is_youth: boolean;
    avatar_url?: string;
  };
}

export interface MegaschaakTeam {
  team_id: number;
  user_id: number;
  tournament_id: number;
  team_name: string;
  reserve_player_id?: number | null;
  reserve_cost?: number | null;
  created_at: string;
  updated_at: string;
  players: MegaschaakTeamPlayer[];
  user?: {
    user_id: number;
    voornaam: string;
    achternaam: string;
    email?: string;
  };
  reserve_player?: {
    user_id: number;
    voornaam: string;
    achternaam: string;
    schaakrating_elo: number;
    is_youth: boolean;
    avatar_url?: string;
  } | null;
}