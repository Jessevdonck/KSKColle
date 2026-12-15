'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { createUserWithPassword, updateLidgeldStatus } from '../api';
import LidgeldFields, { buildLidgeldApiPayload, hasLidgeldInput, initLidgeldState } from '../admin/Users/components/LidgeldFields';
import { CreateUserRequest } from '../../data/types';
import { Calendar, UserPlus, CheckCircle, AlertCircle, User, Mail, Trophy, Shield, MapPin, Building, PenTool, Puzzle } from 'lucide-react';

const validationRules = {
  voornaam: {
    required: 'Voornaam is vereist',
  },
  achternaam: {
    required: 'Achternaam is vereist',
  },

  geboortedatum: {
    validate: (value: string) => {
      if (!value) return true; // Optional
      const date = new Date(value);
      if (isNaN(date.getTime())) return 'Ongeldige datum';
      if (date > new Date()) return 'Geboortedatum kan niet in de toekomst liggen';
      return true;
    },
  },

  schaakrating_elo: {
    min: {
      value: 0,
      message: 'Schaakrating moet minimaal 0 zijn',
    },
  },
  fide_id: {
    validate: (value: number | undefined) => {
      if (value !== undefined && value !== null && value < 1) {
        return 'FIDE ID moet minimaal 1 zijn als ingevuld';
      }
      return true;
    },
  },
};

interface CreateUserFormProps {
  onSuccess?: (userId: number) => void;
  onClose: () => void;
}

export default function CreateUserForm({ onSuccess, onClose }: CreateUserFormProps) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Lidgeld meteen bij het aanmaken instellen (wordt na het aanmaken opgeslagen)
  const [lidgeldForm, setLidgeldForm] = useState(() => initLidgeldState());
  const [lidgeldWarning, setLidgeldWarning] = useState(false);

  const { register, handleSubmit, formState: { errors }, watch, setValue, getValues } = useForm<CreateUserRequest>({
    defaultValues: {
      voornaam: '',
      achternaam: '',
      email: '',
      guardian_email: '',
      guardian_phone: '',
      geboortedatum: '',
      tel_nummer: '',
      vast_nummer: '',
      schaakrating_elo: undefined,
      fide_id: undefined,
      is_admin: false,
      is_youth: false,
      lid_sinds: new Date().toISOString().split('T')[0],
      adres_straat: '',
      adres_nummer: '',
      adres_bus: '',
      adres_postcode: '',
      adres_gemeente: '',
      adres_land: 'Belgium',
      roles: [],
    },
  });

  const handleSubmitForm = async (data: CreateUserRequest) => {
    setLoading(true);
    setError(null);


    try {
      // Process roles according to the new logic
      let finalRoles: string[] = [];
      
      if (!data.roles || data.roles.length === 0) {
        // If no roles are selected, default to "user"
        finalRoles = ["user"];
      } else if (data.roles.includes("exlid")) {
        // If "exlid" is selected, only "exlid" role (no other roles)
        finalRoles = ["exlid"];
      } else {
        // If other roles are selected, add them to the array (including "user" if not already present)
        finalRoles = [...data.roles];
        if (!finalRoles.includes("user")) {
          finalRoles.push("user");
        }
      }

      // Clean up data - remove undefined values and empty strings for optional fields
      const cleanData = {
        ...data,
        roles: finalRoles,
        is_youth: Boolean(data.is_youth), // Ensure is_youth is properly set as boolean
        email: data.email?.trim() || undefined,
        guardian_email: data.guardian_email?.trim() || undefined,
        guardian_phone: data.guardian_phone?.trim() || undefined,
        tel_nummer: data.tel_nummer?.trim() || undefined,
        schaakrating_elo: data.schaakrating_elo || undefined,
        fide_id: data.fide_id || undefined,
        vast_nummer: data.vast_nummer?.trim() || undefined,
        geboortedatum: data.geboortedatum && data.geboortedatum.trim() ? (() => {
          const date = new Date(data.geboortedatum);
          return isNaN(date.getTime()) ? undefined : date;
        })() : undefined,
        adres_straat: data.adres_straat?.trim() || undefined,
        adres_nummer: data.adres_nummer?.trim() || undefined,
        adres_bus: data.adres_bus?.trim() || undefined,
        adres_postcode: data.adres_postcode?.trim() || undefined,
        adres_gemeente: data.adres_gemeente?.trim() || undefined,
      };

      const response = await createUserWithPassword('user-management', { arg: cleanData });
      if (hasLidgeldInput(lidgeldForm)) {
        try {
          await updateLidgeldStatus(response.userId, buildLidgeldApiPayload(lidgeldForm));
        } catch {
          setLidgeldWarning(true);
        }
      }
      setSuccess(true);
      onSuccess?.(response.userId);
      
      // Reset form na 3 seconden
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 3000);
    } catch (error: any) {
      setError(error.response?.data?.message || 'Er is een fout opgetreden bij het aanmaken van de gebruiker.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex justify-center">
        <div className="space-y-4 w-full max-w-2xl text-center">
          <div className="bg-green-50 border border-green-200 rounded-lg p-5">
            <div className="bg-green-500 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
              <CheckCircle className="h-6 w-6 text-white" />
            </div>
            <h3 className="text-lg font-bold text-green-800 mb-1.5">Gebruiker Succesvol Aangemaakt!</h3>
            <p className="text-green-700 text-sm mb-4">
              Het wachtwoord is automatisch gegenereerd en naar het opgegeven emailadres gestuurd.
            </p>
            {lidgeldWarning && (
              <p className="text-amber-700 text-sm mb-4">
                Het lidgeld kon niet opgeslagen worden. Stel het in via Lidgeldbeheer.
              </p>
            )}
            <Button
              onClick={onClose}
              variant="outline"
              size="sm"
            >
              Sluiten
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-center">
      <form onSubmit={handleSubmit(handleSubmitForm)} className="space-y-3 w-full max-w-4xl">
        <div className="text-center mb-4">
          <div className="flex items-center justify-center gap-2 mb-1.5">
            <UserPlus className="h-5 w-5 text-mainAccent" />
            <h2 className="text-xl font-bold text-textColor">Nieuwe Gebruiker Aanmaken</h2>
          </div>
          <p className="text-gray-600 text-sm max-w-2xl mx-auto">
            Vul de gegevens in om een nieuwe gebruiker aan te maken. Het wachtwoord wordt automatisch gegenereerd en via email verzonden.
          </p>
        </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Persoonlijke Gegevens - Eerste rij */}
      <div className="bg-surface rounded-lg p-4 border border-neutral-200">
        <h3 className="text-sm font-semibold text-mainAccent mb-3 flex items-center gap-2">
          <User className="h-3.5 w-3.5" />
          Persoonlijke Gegevens
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="voornaam" className="text-sm font-medium text-gray-700">Voornaam *</Label>
            <Input
              id="voornaam"
              {...register('voornaam', validationRules.voornaam)}
              data-cy="create_user_voornaam_input"
              className="text-sm"
            />
            {errors.voornaam && <p className="text-sm text-red-500">{errors.voornaam.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="achternaam" className="text-sm font-medium text-gray-700">Achternaam *</Label>
            <Input
              id="achternaam"
              {...register('achternaam', validationRules.achternaam)}
              data-cy="create_user_achternaam_input"
              className="text-sm"
            />
            {errors.achternaam && <p className="text-sm text-red-500">{errors.achternaam.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="geboortedatum" className="text-sm font-medium text-gray-700">Geboortedatum</Label>
            <Input
              id="geboortedatum"
              type="date"
              {...register('geboortedatum', validationRules.geboortedatum)}
              data-cy="create_user_geboortedatum_input"
              className="text-sm"
            />
            {errors.geboortedatum && <p className="text-sm text-red-500">{errors.geboortedatum.message}</p>}
          </div>
        </div>
      </div>

      {/* Contactgegevens - Tweede rij */}
      <div className="bg-surface rounded-lg p-4 border border-neutral-200">
        <h3 className="text-sm font-semibold text-mainAccent mb-3 flex items-center gap-2">
          <Mail className="h-3.5 w-3.5" />
          Contactgegevens
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-medium text-gray-700">Email (optioneel)</Label>
            <Input
              id="email"
              type="email"
              {...register('email', {
                validate: (value) => {
                  if (!value || value.trim() === '') return true;
                  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                  return emailRegex.test(value) || 'Voer een geldig emailadres in';
                }
              })}
              data-cy="create_user_email_input"
              className="text-sm"
              placeholder="Optioneel"
            />
            {errors.email && <p className="text-sm text-red-500">{errors.email.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="guardian_email" className="text-sm font-medium text-gray-700">Email Voogd (optioneel)</Label>
            <Input
              id="guardian_email"
              type="email"
              {...register('guardian_email', {
                validate: (value) => {
                  if (!value || value.trim() === '') return true;
                  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                  return emailRegex.test(value) || 'Voer een geldig emailadres in';
                }
              })}
              data-cy="create_user_guardian_email_input"
              className="text-sm"
              placeholder="Voor jeugdleden (optioneel)"
            />
            {errors.guardian_email && <p className="text-sm text-red-500">{errors.guardian_email.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="tel_nummer" className="text-sm font-medium text-gray-700">Telefoonnummer (optioneel)</Label>
            <Input
              id="tel_nummer"
              {...register('tel_nummer')}
              data-cy="create_user_tel_nummer_input"
              className="text-sm"
              placeholder="Optioneel"
            />
            {errors.tel_nummer && <p className="text-sm text-red-500">{errors.tel_nummer.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="guardian_phone" className="text-sm font-medium text-gray-700">Tel. Voogd (optioneel)</Label>
            <Input
              id="guardian_phone"
              {...register('guardian_phone')}
              data-cy="create_user_guardian_phone_input"
              className="text-sm"
              placeholder="Voor jeugdleden (optioneel)"
            />
            {errors.guardian_phone && <p className="text-sm text-red-500">{errors.guardian_phone.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="vast_nummer" className="text-sm font-medium text-gray-700">Vast Nummer</Label>
            <Input
              id="vast_nummer"
              {...register('vast_nummer')}
              data-cy="create_user_vast_nummer_input"
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="lid_sinds" className="text-sm font-medium text-gray-700">Lid Sinds</Label>
            <Input
              id="lid_sinds"
              type="date"
              {...register('lid_sinds')}
              data-cy="create_user_lid_sinds_input"
              className="text-sm"
            />
          </div>
        </div>
      </div>

      {/* Schaakgegevens - Derde rij */}
      <div className="bg-surface rounded-lg p-4 border border-neutral-200">
        <h3 className="text-sm font-semibold text-mainAccent mb-3 flex items-center gap-2">
          <Trophy className="h-3.5 w-3.5" />
          Schaakgegevens
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="schaakrating_elo" className="text-sm font-medium text-gray-700">Schaakrating ELO</Label>
            <Input
              id="schaakrating_elo"
              type="number"
              {...register('schaakrating_elo', { 
                valueAsNumber: true, 
                ...validationRules.schaakrating_elo 
              })}
              data-cy="create_user_schaakrating_input"
              className="text-sm"
              placeholder="0"
            />
            {errors.schaakrating_elo && <p className="text-sm text-red-500">{errors.schaakrating_elo.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="fide_id" className="text-sm font-medium text-gray-700">FIDE ID</Label>
            <Input
              id="fide_id"
              type="number"
              {...register('fide_id', { 
                valueAsNumber: true,
                ...validationRules.fide_id 
              })}
              data-cy="create_user_fide_id_input"
              className="text-sm"
              placeholder="Optioneel"
            />
            {errors.fide_id && <p className="text-sm text-red-500">{errors.fide_id.message}</p>}
          </div>

        </div>
      </div>

      {/* Account Rechten - Vierde rij */}
      <div className="bg-surface rounded-lg p-4 border border-neutral-200">
        <h3 className="text-sm font-semibold text-mainAccent mb-3 flex items-center gap-2">
          <Shield className="h-3.5 w-3.5" />
          Account Rechten
        </h3>
        <div className="space-y-3">
          <div className="flex items-center space-x-3">
            <Checkbox
              id="is_youth"
              checked={watch('is_youth')}
              onCheckedChange={(checked) => setValue('is_youth', checked === true)}
              data-cy="create_user_is_youth_checkbox"
            />
            <Label htmlFor="is_youth" className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <Trophy className="h-3 w-3" />
              Jeugdspeler
            </Label>
          </div>
          
          <div className="flex items-center space-x-3">
            <Checkbox
              id="is_admin"
              checked={watch("roles").includes("admin")}
              disabled={watch("roles").includes("exlid")}
              onCheckedChange={(checked) => {
                const currentRoles = getValues("roles")
                if (checked) {
                  setValue("roles", [...currentRoles, "admin"])
                } else {
                  setValue(
                    "roles",
                    currentRoles.filter((role) => role !== "admin"),
                  )
                }
              }}
              data-cy="create_user_is_admin_checkbox"
            />
            <Label htmlFor="is_admin" className={`text-sm font-medium flex items-center gap-2 ${watch("roles").includes("exlid") ? "text-gray-400" : "text-gray-700"}`}>
              <Shield className="h-3 w-3" />
              Admin Gebruiker
            </Label>
          </div>
          
          <div className="flex items-center space-x-3">
            <Checkbox
              id="is_bestuurslid"
              checked={watch("roles").includes("bestuurslid")}
              disabled={watch("roles").includes("exlid")}
              onCheckedChange={(checked) => {
                const currentRoles = getValues("roles")
                if (checked) {
                  setValue("roles", [...currentRoles, "bestuurslid"])
                } else {
                  setValue(
                    "roles",
                    currentRoles.filter((role) => role !== "bestuurslid"),
                  )
                }
              }}
              data-cy="create_user_is_bestuurslid_checkbox"
            />
            <Label htmlFor="is_bestuurslid" className={`text-sm font-medium flex items-center gap-2 ${watch("roles").includes("exlid") ? "text-gray-400" : "text-gray-700"}`}>
              <Building className="h-3 w-3" />
              Bestuurslid
            </Label>
          </div>
          
          <div className="flex items-center space-x-3">
            <Checkbox
              id="is_author"
              checked={watch("roles").includes("author")}
              disabled={watch("roles").includes("exlid")}
              onCheckedChange={(checked) => {
                const currentRoles = getValues("roles")
                if (checked) {
                  setValue("roles", [...currentRoles, "author"])
                } else {
                  setValue(
                    "roles",
                    currentRoles.filter((role) => role !== "author"),
                  )
                }
              }}
              data-cy="create_user_is_author_checkbox"
            />
            <Label htmlFor="is_author" className={`text-sm font-medium flex items-center gap-2 ${watch("roles").includes("exlid") ? "text-gray-400" : "text-gray-700"}`}>
              <PenTool className="h-3 w-3" />
              Auteur
            </Label>
          </div>
          
          <div className="flex items-center space-x-3">
            <Checkbox
              id="is_puzzlemaster"
              checked={watch("roles").includes("puzzlemaster")}
              disabled={watch("roles").includes("exlid")}
              onCheckedChange={(checked) => {
                const currentRoles = getValues("roles")
                if (checked) {
                  setValue("roles", [...currentRoles, "puzzlemaster"])
                } else {
                  setValue(
                    "roles",
                    currentRoles.filter((role) => role !== "puzzlemaster"),
                  )
                }
              }}
              data-cy="create_user_is_puzzlemaster_checkbox"
            />
            <Label htmlFor="is_puzzlemaster" className={`text-sm font-medium flex items-center gap-2 ${watch("roles").includes("exlid") ? "text-gray-400" : "text-gray-700"}`}>
              <Puzzle className="h-3 w-3" />
              Puzzlemaster
            </Label>
          </div>
          
          <div className="flex items-center space-x-3">
            <Checkbox
              id="is_exlid"
              checked={watch("roles").includes("exlid")}
              onCheckedChange={(checked) => {
                if (checked) {
                  // If exlid is checked, clear all other roles
                  setValue("roles", ["exlid"])
                } else {
                  // If exlid is unchecked, remove it from roles
                  setValue("roles", [])
                }
              }}
              data-cy="create_user_is_exlid_checkbox"
            />
            <Label htmlFor="is_exlid" className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <User className="h-3 w-3" />
              Ex-lid
            </Label>
          </div>
        </div>
        <p className="text-xs text-gray-600 mt-3">
          Selecteer de gewenste rollen voor deze gebruiker. Admin gebruikers hebben toegang tot alle beheerfuncties.
        </p>
      </div>

      {/* Lidgeld */}
      <LidgeldFields form={lidgeldForm} setForm={setLidgeldForm} isYouth={Boolean(watch('is_youth'))} />

      {/* Adres Gegevens - Vijfde rij */}
      <div className="bg-surface rounded-lg p-4 border border-neutral-200">
        <h3 className="text-sm font-semibold text-mainAccent mb-3 flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5" />
          Adres Gegevens
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className="space-y-2">
            <Label htmlFor="adres_straat" className="text-sm font-medium text-gray-700">Straat</Label>
            <Input
              id="adres_straat"
              {...register('adres_straat')}
              data-cy="create_user_adres_straat_input"
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="adres_nummer" className="text-sm font-medium text-gray-700">Nummer</Label>
            <Input
              id="adres_nummer"
              {...register('adres_nummer')}
              data-cy="create_user_adres_nummer_input"
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="adres_bus" className="text-sm font-medium text-gray-700">Bus</Label>
            <Input
              id="adres_bus"
              {...register('adres_bus')}
              data-cy="create_user_adres_bus_input"
              className="text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="adres_postcode" className="text-sm font-medium text-gray-700">Postcode</Label>
            <Input
              id="adres_postcode"
              {...register('adres_postcode')}
              data-cy="create_user_adres_postcode_input"
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="adres_gemeente" className="text-sm font-medium text-gray-700">Gemeente</Label>
            <Input
              id="adres_gemeente"
              {...register('adres_gemeente')}
              data-cy="create_user_adres_gemeente_input"
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="adres_land" className="text-sm font-medium text-gray-700">Land</Label>
            <Input
              id="adres_land"
              {...register('adres_land')}
              data-cy="create_user_adres_land_input"
              className="text-sm"
            />
          </div>
        </div>
      </div>

      {/* Info Sectie */}
      <div className="bg-mainAccent/10 rounded-lg p-3 border border-mainAccent/20">
        <div className="flex items-start gap-3">
          <div className="bg-mainAccent rounded-full p-1.5 flex-shrink-0">
            <UserPlus className="h-3.5 w-3.5 text-white" />
          </div>
          <div>
            <h4 className="font-medium text-textColor text-sm mb-1">Automatische Wachtwoord Generatie</h4>
            <p className="text-sm text-gray-700">
              Er wordt automatisch een veilig wachtwoord gegenereerd en naar het opgegeven emailadres gestuurd.
              De gebruiker kan dit wachtwoord gebruiken om in te loggen en kan het later wijzigen.
            </p>
          </div>
        </div>
      </div>

      {/* Submit Buttons */}
      <div className="flex justify-center gap-3 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          data-cy="cancel_create_user_button"
        >
          Annuleer
        </Button>
        <Button
          type="submit"
          disabled={loading}
          variant="accent"
          data-cy="submit_create_user_button"
        >
          {loading ? (
            <div className="flex items-center gap-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              <span>Aanmaken...</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" />
              <span>Gebruiker Aanmaken</span>
            </div>
          )}
        </Button>
      </div>
    </form>
    </div>
  );
}
