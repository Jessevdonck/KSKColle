"use client"

import type React from "react"
import { useForm, Controller } from "react-hook-form"
import { useMemo, useEffect } from "react"
import { format } from "date-fns"
import { nl } from "date-fns/locale"
import { CalendarIcon, X, Plus, CalendarIcon as CalendarIconLucide, Type, FileText, Clock, Users, Tag, User, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { CalendarEvent } from "../../../data/types"
import { save } from "@/app/api"
import InstructorAutocomplete from "./InstructorAutocomplete"
import StepMultiSelect from "./StepMultiSelect"
import { DEFAULT_LOCATION } from "@/lib/calendarLocation"

interface CalendarEventFormProps {
  event?: CalendarEvent
  mutate: () => void
  onCancel: () => void
  showYouth?: boolean // Toggle state from parent
}

const CalendarEventForm: React.FC<CalendarEventFormProps> = ({ event, mutate, onCancel, showYouth = false }) => {
  const form = useForm<CalendarEvent>({
    defaultValues: event
      ? { 
          ...event, 
          date: new Date(event.date).toISOString(),
          category: event.category 
            ? (typeof event.category === 'string' 
                ? (() => {
                    try {
                      return JSON.parse(event.category || "[]");
                    } catch (error) {
                      console.warn("Error parsing category JSON in defaultValues:", error);
                      return [];
                    }
                  })()
                : event.category)
            : [],
          instructors: event.instructors || "",
          begeleider: event.begeleider || "",
          locatie: event.locatie || "",
          is_youth: event.is_youth || false,
          startuur: event.startuur || "20:00",
        }
      : {
          title: "",
          description: "",
          date: new Date().toISOString(),
          startuur: "20:00",
          type: "Activiteit",
          is_youth: showYouth, // Set based on showYouth toggle
          category: [],
          instructors: "",
          begeleider: "",
          locatie: "",
        },
  })

  // Sync is_youth with showYouth toggle when creating new events
  // This updates the checkbox when the toggle changes, even if the form is already open
  useEffect(() => {
    if (!event) {
      // Only update for new events, not when editing existing events
      // Use setValue with shouldValidate: false to avoid validation errors
      form.setValue("is_youth", showYouth, { shouldDirty: false, shouldValidate: false })
    }
  }, [showYouth, event, form])

  const onSubmit = async (data: CalendarEvent) => {
    try {
      const payload = {
        id: event ? event.event_id : undefined,
        title: data.title,
        description: data.description,
        date: data.date,
        startuur: data.startuur,
        type: data.type,
        is_youth: data.is_youth || false,
        category: Array.isArray(data.category) ? JSON.stringify(data.category) : (data.category || ""),
        instructors: data.instructors || "",
        begeleider: data.begeleider || "",
        locatie: data.locatie?.trim() || "",
      }
      await save("calendar", { arg: payload })
      mutate()
      form.reset()
      onCancel()
    } catch (error) {
      console.error("Error saving event:", error)
    }
  }

  const handleCancel = () => {
    form.reset()
    onCancel()
  }

  const commonEventTypes = ["Interclub", "Toernooi", "Oost-Vlaamse Interclub", "Vergadering"]

  // Parse begeleiders for InstructorAutocomplete
  const begeleiders = useMemo(() => {
    try {
      const begeleiderValue = form.watch("begeleider");
      if (!begeleiderValue || begeleiderValue === "") return [];
      return JSON.parse(begeleiderValue);
    } catch (error) {
      console.warn("Error parsing begeleider JSON:", error);
      return [];
    }
  }, [form.watch("begeleider")])

  // Parse instructors for InstructorAutocomplete
  const instructors = useMemo(() => {
    try {
      const instructorsValue = form.watch("instructors");
      if (!instructorsValue || instructorsValue === "") return [];
      return JSON.parse(instructorsValue);
    } catch (error) {
      console.warn("Error parsing instructors JSON:", error);
      return [];
    }
  }, [form.watch("instructors")])

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-surface rounded-lg overflow-hidden max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-border/50 shadow-sm">
        <div className="border-b border-border/50 bg-surface px-4 py-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <Plus className="text-mainAccent h-4 w-4" />
              {event ? "Evenement Bewerken" : "Nieuw Evenement Toevoegen"}
            </h2>
            <button
              onClick={onCancel}
              className="text-gray-900 hover:text-gray-200 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-4">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
          {/* Event Details */}
          <div className="bg-surface rounded-lg p-3 border border-neutral-200">
            <h3 className="text-sm font-semibold text-mainAccent mb-2.5 flex items-center gap-2">
              <FileText className="h-3.5 w-3.5" />
              Evenement Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="title" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Titel
                </Label>
                <Input
                  id="title"
                  {...form.register("title", { required: "Titel is vereist." })}
                  className="mt-1"
                  placeholder="Voer evenement titel in..."
                />
                {form.formState.errors.title && (
                  <p className="text-red-500 text-sm mt-1">{form.formState.errors.title.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="description" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Beschrijving
                </Label>
                <Input
                  id="description"
                  {...form.register("description")}
                  className="mt-1"
                  placeholder="Voer beschrijving in..."
                />
              </div>
            </div>
          </div>

          {/* Date & Time */}
          <div className="bg-surface rounded-lg p-3 border border-neutral-200">
            <h3 className="text-sm font-semibold text-mainAccent mb-2.5 flex items-center gap-2">
              <CalendarIconLucide className="h-3.5 w-3.5" />
              Datum & Tijd
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="date" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4" />
                  Datum
                </Label>
                <Controller
                  name="date"
                  control={form.control}
                  rules={{ required: true }}
                  render={({ field }) => (
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant={"outline"}
                          className={`w-full justify-start text-left font-normal mt-1 ${
                            !field.value && "text-muted-foreground"
                          }`}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {field.value ? (
                            format(new Date(field.value), "PPP", { locale: nl })
                          ) : (
                            <span>Kies een datum</span>
                          )}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={field.value ? new Date(field.value) : undefined}
                          onSelect={(date) => field.onChange(date?.toISOString())}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  )}
                />
              </div>

              <div>
                <Label htmlFor="startuur" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Startuur
                </Label>
                <Input
                  id="startuur"
                  type="time"
                  {...form.register("startuur", { 
                    required: "Startuur is vereist.",
                    pattern: {
                      value: /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/,
                      message: "Voer een geldig tijdstip in (HH:MM)"
                    }
                  })}
                  className="mt-1"
                />
                {form.formState.errors.startuur && (
                  <p className="text-red-500 text-sm mt-1">{form.formState.errors.startuur.message}</p>
                )}
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="locatie" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Locatie
                </Label>
                <Input
                  id="locatie"
                  placeholder={`Leeg = ${DEFAULT_LOCATION}`}
                  maxLength={191}
                  {...form.register("locatie")}
                  className="mt-1"
                />
              </div>
            </div>
          </div>

          {/* Event Type */}
          <div className="bg-surface rounded-lg p-3 border border-neutral-200">
            <h3 className="text-sm font-semibold text-mainAccent mb-2.5 flex items-center gap-2">
              <Type className="h-3.5 w-3.5" />
              Evenement Type
            </h3>
            <div>
              <Label htmlFor="type" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                <Type className="h-4 w-4" />
                Type
              </Label>
              <Input
                id="type"
                {...form.register("type", { required: true })}
                className="mt-1"
                placeholder="Voer evenement type in..."
              />
              <div className="flex flex-wrap gap-2 mt-3">
                <p className="text-sm text-gray-600 w-full mb-1">Veelgebruikte types:</p>
                {commonEventTypes.map((type) => (
                  <Button
                    key={type}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => form.setValue("type", type)}
                    className="border-mainAccent/30 text-mainAccent hover:bg-mainAccent/10 hover:border-mainAccent/50"
                  >
                    {type}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Begeleider voor niet-jeugd activiteiten */}
          {!form.watch("is_youth") && (
            <div className="bg-surface rounded-lg p-3 border border-neutral-200">
              <h3 className="text-sm font-semibold text-mainAccent mb-2.5 flex items-center gap-2">
                <User className="h-3.5 w-3.5" />
                Begeleider
              </h3>
              <div>
                <InstructorAutocomplete
                  value={begeleiders}
                  onChange={(begeleiders) => form.setValue("begeleider", JSON.stringify(begeleiders))}
                  label="Begeleider(s)"
                />
              </div>
            </div>
          )}

          {/* Jeugd & Categorieën */}
          <div className="bg-surface rounded-lg p-3 border border-neutral-200">
            <h3 className="text-sm font-semibold text-mainAccent mb-2.5 flex items-center gap-2">
              <Users className="h-3.5 w-3.5" />
              Jeugd & Categorieën
            </h3>
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="is_youth"
                  checked={form.watch("is_youth") || false}
                  onChange={(e) => form.setValue("is_youth", e.target.checked)}
                  className="h-4 w-4 text-mainAccent focus:ring-mainAccent border-gray-300 rounded"
                />
                <Label htmlFor="is_youth" className="text-sm font-medium text-gray-700">
                  Dit is een jeugd activiteit
                </Label>
              </div>
              
              {form.watch("is_youth") && (
                <>
                  <div>
                    <StepMultiSelect
                      value={(() => {
                        const categoryValue = form.watch("category");
                        if (Array.isArray(categoryValue)) return categoryValue;
                        if (typeof categoryValue === 'string' && categoryValue !== "") {
                          try {
                            return JSON.parse(categoryValue);
                          } catch (error) {
                            console.warn("Error parsing category JSON:", error);
                            return [];
                          }
                        }
                        return [];
                      })()}
                      onChange={(categories) => form.setValue("category", categories)}
                      label="Jeugd Stappen"
                    />
                  </div>
                  
                  <div>
                    <InstructorAutocomplete
                      value={instructors}
                      onChange={(instructors) => form.setValue("instructors", JSON.stringify(instructors))}
                      label="Lesgevers"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-between pt-3">
            <Button type="submit" variant="accent" className="px-6">
              <div className="flex items-center gap-2">
                {event ? <FileText className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {event ? "Bijwerken" : "Toevoegen"}
              </div>
            </Button>
            <Button type="button" variant="outline" onClick={handleCancel} className="px-6">
              <X className="mr-2 h-4 w-4" />
              Annuleren
            </Button>
          </div>
        </form>
        </div>
      </div>
    </div>
  )
}

export default CalendarEventForm
