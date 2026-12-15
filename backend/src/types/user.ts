import type { ListResponse } from "./common";
import type { Prisma } from "@prisma/client";

export type User = {
  user_id: number;
  voornaam: string;
  achternaam: string;
  email: string | null;
  guardian_email?: string | null;
  tel_nummer: string | null;
  vast_nummer?: string | null;
  guardian_phone?: string | null;
  geboortedatum?: Date | null;
  schaakrating_elo: number;
  /** Hoogste ELIO sinds de ELIO-historiek (kolom schaakrating_max). */
  schaakrating_max?: number | null;
  max_rating?: number | null;           
  rating_difference?: number | null;    
  is_admin?: boolean | null;            
  is_youth?: boolean | null;            
  /** Stap (Stappenmethode 1-6) van een jeugdspeler */
  jeugd_stap?: number | null;
  overleden?: boolean;
  overlijdensjaar?: number | null;
  fide_id?: number | null | undefined;                    
  lid_sinds: Date;
  password_hash: string;
  roles: Prisma.JsonValue;
  adres_straat?: string | null;
  adres_nummer?: string | null;
  adres_bus?: string | null;
  adres_postcode?: string | null;
  adres_gemeente?: string | null;
  adres_land?: string | null;
  avatar_url?: string | null;
  // Lidgeld status
  lidgeld_betaald: boolean;
  lidgeld_periode_start?: Date | null;
  lidgeld_periode_eind?: Date | null;
  bondslidgeld_betaald: boolean;
  bondslidgeld_periode_start?: Date | null;
  bondslidgeld_periode_eind?: Date | null;
};

export interface PublicUser extends Pick<User, "user_id" | "voornaam" | "achternaam" | "email" | "guardian_email" | "tel_nummer" | "vast_nummer" | "guardian_phone" | "geboortedatum" | "schaakrating_elo" | "schaakrating_max" | "max_rating" | "rating_difference" | "fide_id" | "lid_sinds" | "roles" | "avatar_url" | "lidgeld_betaald" | "lidgeld_periode_start" | "lidgeld_periode_eind" | "bondslidgeld_betaald" | "bondslidgeld_periode_start" | "bondslidgeld_periode_eind" | "jeugd_stap" | "overleden" | "overlijdensjaar"> {
  /** Geldig lidgeld, bondslidgeld of jeugdlidgeld (niet verlopen). */
  membership_valid?: boolean;
  is_youth?: boolean;
  /** Jubileum-mijlpaal: 25 of 50 (jaar lid), alleen voor actieve leden. */
  jubileum_jaren?: number | null;
  /** Viert dit jaar exact 25 of 50 jaar lidmaatschap (uitlichting spelerslijst). */
  jubileum_dit_jaar?: boolean;
  /** Huidige aparte blitzrating (null = nog geen blitztoernooi gespeeld). */
  blitz_rating?: number | null;
  /** Hoogste blitzrating ooit (na een blitztoernooi). */
  blitz_rating_max?: number | null;
  /** Verschil in blitzrating na het laatste blitztoernooi. */
  blitz_rating_difference?: number | null;
}


export interface UserUpdateInput extends Partial<Pick<UserCreateInput, "voornaam" | "achternaam" | "email" | "guardian_email" | "tel_nummer" | "vast_nummer" | "guardian_phone" | "schaakrating_elo" | "max_rating" | "rating_difference" | "fide_id" | "password" | "roles" | "adres_straat" | "adres_nummer" | "adres_bus" | "adres_postcode" | "adres_gemeente" | "adres_land" | "lidgeld_betaald" | "lidgeld_periode_start" | "lidgeld_periode_eind" | "bondslidgeld_betaald" | "bondslidgeld_periode_start" | "bondslidgeld_periode_eind">> {}

export type UserCreateInput = {
  voornaam: string;
  achternaam: string;
  geboortedatum?: Date | null;
  email?: string;
  guardian_email?: string;
  tel_nummer?: string;
  vast_nummer?: string;
  guardian_phone?: string;
  schaakrating_elo: number;
  max_rating?: number | null;
  rating_difference?: number | null;
  fide_id?: number | null;
  is_youth?: boolean;
  lid_sinds: Date;
  password: string;
  roles: string[];
  adres_straat?: string;      
  adres_nummer?: string;   
  adres_bus?: string;          
  adres_postcode?: string;      
  adres_gemeente?: string;       
  adres_land?: string;
  // Lidgeld status
  lidgeld_betaald?: boolean;
  lidgeld_periode_start?: Date | null;
  lidgeld_periode_eind?: Date | null;
  bondslidgeld_betaald?: boolean;
  bondslidgeld_periode_start?: Date | null;
  bondslidgeld_periode_eind?: Date | null;
};

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
}

export interface GetUserRequest {
  id: number | 'me'; 
}

export interface RegisterUserRequest {
  voornaam: string;
  achternaam: string;
  geboortedatum?: Date | null;
  email?: string;
  guardian_email?: string;
  tel_nummer?: string;
  vast_nummer?: string;
  guardian_phone?: string;
  schaakrating_elo?: number;
  max_rating?: number | null;
  rating_difference?: number | null;
  fide_id?: number | null;
  is_youth?: boolean;
  lid_sinds: Date;
  password: string;
  roles: string[];
  adres_straat: string;      
  adres_nummer: string;   
  adres_bus: string;          
  adres_postcode: string;      
  adres_gemeente: string;       
  adres_land: string;           
}

export interface UpdatePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface UpdatePasswordResponse {
  message: string;
}

export interface CreateUserRequest extends UserCreateInput {}

export interface UpdateUserRequest extends Partial<Pick<RegisterUserRequest, 'voornaam' | 'achternaam' | 'email' | 'guardian_email' | 'tel_nummer' | 'vast_nummer' | 'guardian_phone' | 'schaakrating_elo' | 'max_rating' | 'rating_difference' | 'fide_id' | 'is_youth' | 'adres_straat' | 'adres_nummer' | 'adres_bus' | 'adres_postcode' | 'adres_gemeente' | 'adres_land'>> {
  jeugd_stap?: number | null;
  overleden?: boolean;
  overlijdensjaar?: number | null;
}

export interface GetAllUserResponse extends ListResponse<User> {}
/** Speler in de publieke lijsten (zonder login): zonder contactgegevens of geboortedatum. */
export type PublicListUser = Omit<PublicUser, "email" | "guardian_email" | "tel_nummer" | "vast_nummer" | "guardian_phone" | "geboortedatum">;
export interface GetAllPublicUserResponse extends ListResponse<PublicListUser> {}
export interface GetUserByIdResponse extends PublicUser {}
export interface GetUserByNaamResponse extends PublicUser {}
export interface UpdateUserResponse extends GetUserByIdResponse {}
