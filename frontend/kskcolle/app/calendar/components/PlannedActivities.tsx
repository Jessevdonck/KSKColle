"use client"

import { useState, useMemo, useEffect, useRef } from "react"
import useSWR from "swr"
import type { CalendarEvent } from "../../../data/types"
import { getAll } from "@/app/api"
import { format } from "date-fns"
import { nl } from "date-fns/locale"
import { Calendar, Clock, Info, Search, ChevronDown, Archive, ChevronUp, AlertTriangle, X, MapPin } from "lucide-react"
import { eventLocation } from "@/lib/calendarLocation"
import PlayerLink from "@/app/components/PlayerLink"

const PlannedActivities = () => {
  const [showArchive, setShowArchive] = useState(false)
  const { data: events, error } = useSWR<CalendarEvent[]>(
    `calendar?is_youth=false&show_archive=${showArchive}`, 
    getAll
  )
  
  // Filter states
  const [selectedTypes, setSelectedTypes] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState<string>("")
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  
  // Collapsible months state - track which months are expanded
  // Initialize with all months expanded by default
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set())
  
  const toggleMonth = (monthKey: string) => {
    setExpandedMonths(prev => {
      const newSet = new Set(prev)
      if (newSet.has(monthKey)) {
        newSet.delete(monthKey)
      } else {
        newSet.add(monthKey)
      }
      return newSet
    })
  }

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsTypeDropdownOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  // Available filter options
  const eventTypes = [
    { value: "Interclub", label: "Interclub", color: "bg-blue-100 text-blue-800 border-blue-200" },
    { value: "Oost-Vlaamse Interclub", label: "OVIC", color: "bg-indigo-100 text-indigo-800 border-indigo-200" },
    { value: "Toernooi", label: "Toernooi", color: "bg-green-100 text-green-800 border-green-200" },
    { value: "Ronde", label: "Ronde", color: "bg-purple-100 text-purple-800 border-purple-200" },
    { value: "Inhaaldag", label: "Inhaaldag", color: "bg-pink-100 text-pink-800 border-pink-200" },
    { value: "Vergadering", label: "Vergadering", color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
    { value: "Activiteit", label: "Activiteit", color: "bg-gray-100 text-gray-800 border-gray-200" }
  ]

  // Filter events based on selected filters and search query
  const filteredEvents = useMemo(() => {
    if (!events) return []
    
    return events.filter(event => {
      const typeMatch = selectedTypes.length === 0 || selectedTypes.includes(event.type)
      
      // Search in all fields
      const searchMatch = searchQuery === "" || (() => {
        const query = searchQuery.toLowerCase()
        const searchableFields = [
          event.title,
          event.description || "",
          event.type,
          event.startuur,
          // Parse begeleiders for search
          ...(event.begeleider ? (() => {
            try {
              return JSON.parse(event.begeleider)
            } catch {
              return []
            }
          })() : [])
        ]
        
        return searchableFields.some(field => 
          field.toString().toLowerCase().includes(query)
        )
      })()
      
      return typeMatch && searchMatch
    })
  }, [events, selectedTypes, searchQuery])

  // Initialize expanded months when events are loaded - all months expanded by default
  useEffect(() => {
    if (filteredEvents && filteredEvents.length > 0) {
      const monthKeys = new Set<string>()
      filteredEvents.forEach(event => {
        const eventDate = new Date(event.date)
        const monthKey = `${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(2, '0')}`
        monthKeys.add(monthKey)
      })
      // Set all months as expanded by default
      setExpandedMonths(monthKeys)
    } else if (filteredEvents && filteredEvents.length === 0) {
      // If no events, clear expanded months
      setExpandedMonths(new Set())
    }
  }, [filteredEvents])

  const handleClearAll = () => {
    setSelectedTypes([])
    setSearchQuery("")
  }

  const hasActiveFilters = selectedTypes.length > 0 || searchQuery !== ""

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="bg-surface rounded-lg p-6 text-center border border-border/50 shadow-sm">
          <AlertTriangle className="h-9 w-9 text-red-500 mx-auto mb-2" />
          <h2 className="text-xl font-bold text-red-600 mb-2">Fout bij laden van activiteiten</h2>
          <p className="text-gray-600 text-sm">Er is een probleem opgetreden bij het ophalen van de activiteiten.</p>
        </div>
      </div>
    )
  }

  if (!events) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="bg-surface rounded-lg p-6 text-center border border-border/50 shadow-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-mainAccent mx-auto mb-3"></div>
          <p className="text-gray-600 text-base">Activiteiten worden geladen...</p>
        </div>
      </div>
    )
  }

  const getEventTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case "interclub":
        return "bg-blue-100 text-blue-800 border-blue-200"
      case "toernooi":
        return "bg-green-100 text-green-800 border-green-200"
      case "ronde":
        return "bg-purple-100 text-purple-800 border-purple-200"
      case "inhaaldag":
        return "bg-pink-100 text-pink-800 border-pink-200"
      case "oost-vlaamse interclub":
        return "bg-indigo-100 text-indigo-800 border-indigo-200"
      case "vergadering":
        return "bg-yellow-100 text-yellow-800 border-yellow-200"
      default:
        return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const getTypeDisplayLabel = (type: string) => {
    const normalizedType = type.toLowerCase().trim()
    if (normalizedType === "oost-vlaamse interclub" || normalizedType.includes("oost-vlaamse interclub")) {
      return "OVIC"
    }
    return type
  }

  // Gepland: dichtstbijzijnde eerst. Archief: meest recente eerst.
  const dateDirection = showArchive ? -1 : 1
  const sortedEvents = [...filteredEvents].sort(
    (a, b) => dateDirection * (new Date(a.date).getTime() - new Date(b.date).getTime()),
  )

  // Group events by month for month view
  const eventsByMonth = sortedEvents.reduce((acc, event) => {
    const eventDate = new Date(event.date)
    const monthKey = `${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(2, '0')}`
    const monthName = format(eventDate, "MMMM yyyy", { locale: nl })
    
    if (!acc[monthKey]) {
      acc[monthKey] = {
        monthName,
        events: []
      }
    }
    acc[monthKey].events.push(event)
    return acc
  }, {} as Record<string, { monthName: string; events: CalendarEvent[] }>)

  // Maanden in dezelfde richting als de activiteiten
  const monthEntries = Object.entries(eventsByMonth).sort(([a], [b]) => {
    const [yearA, monthA] = a.split('-').map(Number)
    const [yearB, monthB] = b.split('-').map(Number)
    return dateDirection * (yearA !== yearB ? yearA - yearB : monthA - monthB)
  })


  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="shrink-0">
                <Calendar className="h-5 w-5 text-mainAccent" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900 md:text-2xl">
                  {showArchive ? 'Gearchiveerde' : 'Geplande'} Activiteiten
                </h1>
              </div>
            </div>
            
            {/* Archive Toggle */}
            <div className="flex items-center gap-3">
              <span className={`text-sm font-medium ${!showArchive ? 'text-gray-900' : 'text-gray-500'}`}>
                <Calendar className="h-4 w-4 inline mr-1" />
                Huidig
              </span>
              <button
                onClick={() => setShowArchive(!showArchive)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-mainAccent focus:ring-offset-2 ${
                  showArchive ? 'bg-mainAccent' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full transition-transform bg-surface ${
                    showArchive ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
              <span className={`text-sm font-medium ${showArchive ? 'text-gray-900' : 'text-gray-500'}`}>
                <Archive className="h-4 w-4 inline mr-1" />
                Archief
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-4">
        {/* Filters */}
        <div className="mb-3">
          <div className="bg-surface rounded-lg p-3 border border-border/50 shadow-sm">
            <div className="flex flex-col lg:flex-row gap-3">
              {/* Search Field */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <input
                    type="text"
                    placeholder="Zoek in activiteiten, beschrijving, begeleiders..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-mainAccent focus:border-mainAccent outline-none"
                  />
                </div>
              </div>
              
              {/* Type Filter Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setIsTypeDropdownOpen(!isTypeDropdownOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors min-w-[180px]"
                >
                  <span className="text-sm text-gray-700">
                    {selectedTypes.length === 0 
                      ? "Alle types" 
                      : selectedTypes.length === 1 
                        ? selectedTypes[0]
                        : `${selectedTypes.length} types geselecteerd`
                    }
                  </span>
                  <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${isTypeDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                
                {isTypeDropdownOpen && (
                  <div className="absolute z-10 mt-1 w-full bg-surface border border-gray-200 rounded-lg max-h-60 overflow-y-auto shadow-sm">
                    {eventTypes.map((type) => (
                      <label
                        key={type.value}
                        className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedTypes.includes(type.value)}
                          onChange={() => {
                            if (selectedTypes.includes(type.value)) {
                              setSelectedTypes(selectedTypes.filter(t => t !== type.value))
                            } else {
                              setSelectedTypes([...selectedTypes, type.value])
                            }
                          }}
                          className="h-4 w-4 text-mainAccent focus:ring-mainAccent border-gray-300 rounded"
                        />
                        <span className="text-sm text-gray-700">{type.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              
              {/* Clear All Button */}
              {hasActiveFilters && (
                <button
                  onClick={handleClearAll}
                  className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Wis alles
                </button>
              )}
            </div>
            
            {/* Results count */}
            {hasActiveFilters && (
              <div className="mt-3 text-sm text-gray-600">
                {filteredEvents.length} van {events?.length || 0} activiteiten getoond
              </div>
            )}
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="bg-surface rounded-lg overflow-hidden border border-border/50 shadow-sm">
            <div className="border-b border-border/50 bg-surface px-4 py-3">
              <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <Calendar className="text-mainAccent h-5 w-5" />
                Geen Activiteiten
              </h2>
            </div>
            <div className="p-6 text-center">
              <div className="bg-mainAccent/10 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-2">
                <Calendar className="h-6 w-6 text-mainAccent" />
              </div>
              <h3 className="text-lg font-bold text-gray-700 mb-2">
                {events?.length === 0 ? "Geen activiteiten gepland" : "Geen resultaten gevonden"}
              </h3>
              <p className="text-gray-600 text-sm">
                {events?.length === 0 
                  ? "Er zijn momenteel geen activiteiten ingepland." 
                  : "Probeer andere filters om meer resultaten te zien."
                }
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {monthEntries.map(([monthKey, { monthName, events: monthEvents }]) => {
              const isExpanded = expandedMonths.has(monthKey)
              
              return (
              <div key={monthKey} className="bg-surface rounded-lg overflow-hidden border border-border/50 shadow-sm">
                {/* Month Header - Clickable */}
                <div 
                  className="border-b border-border/50 bg-surface px-3 py-2 cursor-pointer hover:bg-gray-50 transition-all"
                  onClick={() => toggleMonth(monthKey)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                        <Calendar className="text-mainAccent h-4 w-4" />
                        {monthName}
                      </h2>
                      <p className="text-muted-foreground mt-0.5 text-xs">{monthEvents.length} activiteit{monthEvents.length !== 1 ? 'en' : ''}</p>
                    </div>
                    <div className="flex items-center">
                      {isExpanded ? (
                        <ChevronUp className="h-5 w-5 text-gray-900" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-gray-900" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Desktop Table - Only show if expanded */}
                {isExpanded && (
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-border/50">
                        <th className="p-2.5 text-left font-semibold text-textColor text-xs w-1/4 border-r border-mainAccent/10">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            Datum & Tijd
                          </div>
                        </th>
                        <th className="p-2.5 text-left font-semibold text-textColor text-xs w-1/5 border-r border-mainAccent/10">
                          <div className="flex items-center gap-1">
                            <Info className="h-3 w-3" />
                            Activiteit
                          </div>
                        </th>
                        <th className="p-2.5 text-left font-semibold text-textColor text-xs w-1/6 border-r border-mainAccent/10">
                          <div className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            Locatie
                          </div>
                        </th>
                        <th className="p-2.5 text-left font-semibold text-textColor text-xs w-1/4 border-r border-mainAccent/10">Beschrijving</th>
                        <th className="p-2.5 text-left font-semibold text-textColor text-xs w-1/6 border-r border-mainAccent/10">Begeleider</th>
                        <th className="p-2.5 text-left font-semibold text-textColor text-xs w-1/3">Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthEvents.map((event, index) => (
                        <tr
                          key={event.event_id}
                          className={`border-b border-neutral-200 transition-all hover:bg-mainAccent/5 ${
                            index % 2 === 0 ? "bg-surface" : "bg-neutral-50/30"
                          }`}
                        >
                          {/* Datum & Tijd */}
                          <td className="p-2.5 border-r border-neutral-200">
                            <div className="flex items-center gap-1">
                              <Clock className="h-3 w-3 text-mainAccent" />
                              <span className="text-gray-700 text-xs">
                                {format(new Date(event.date), "EEEE dd MMM yyyy", { locale: nl })}
                              </span>
                              {event.startuur && (
                                <span className="text-mainAccent font-medium text-xs">
                                  • {event.startuur}
                                </span>
                              )}
                            </div>
                          </td>
                          
                          {/* Activiteit */}
                          <td className="p-2.5 border-r border-neutral-200">
                            <div className="flex items-center gap-1">
                              <span className="font-medium text-textColor text-xs">{event.title}</span>
                            </div>
                          </td>
                          
                          {/* Locatie */}
                          <td className="p-2.5 border-r border-neutral-200">
                            <span className="text-gray-600 text-xs">{eventLocation(event)}</span>
                          </td>

                          {/* Beschrijving */}
                          <td className="p-2.5 border-r border-neutral-200">
                            {event.description && (
                              <span className="text-gray-600 text-xs">
                                {event.description}
                              </span>
                            )}
                          </td>
                          
                          {/* Begeleider */}
                          <td className="p-2.5 border-r border-neutral-200">
                            <div className="flex flex-wrap gap-1">
                              {(() => {
                                try {
                                  const begeleiders = event.begeleider ? JSON.parse(event.begeleider) : [];
                                  return begeleiders.map((begeleider: string, idx: number) => (
                                    <span
                                      key={idx}
                                      className="text-gray-600 text-xs font-medium"
                                    >
                                      <PlayerLink name={begeleider} />
                                      {idx < begeleiders.length - 1 && ", "}
                                    </span>
                                  ));
                                } catch (error) {
                                  return null;
                                }
                              })()}
                            </div>
                          </td>
                          
                          {/* Type */}
                          <td className="p-2.5">
                            <span
                              className={`whitespace-nowrap px-1.5 py-0.5 rounded-full text-xs font-medium border ${getEventTypeColor(
                                event.type,
                              )}`}
                            >
                              {getTypeDisplayLabel(event.type)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}

                {/* Mobile Cards - Only show if expanded */}
                {isExpanded && (
                <div className="md:hidden p-2 space-y-2">
                  {monthEvents.map((event) => (
                    <div
                      key={event.event_id}
                      className="border border-neutral-200 rounded-lg p-2 hover:border-mainAccent/30 transition-all"
                    >
                      {/* Datum & Tijd */}
                      <div className="flex items-center gap-1 text-gray-600 mb-2">
                        <Clock className="h-3 w-3" />
                        <span className="text-xs font-medium">
                          {format(new Date(event.date), "EEEE dd MMM yyyy", { locale: nl })}
                        </span>
                        {event.startuur && (
                          <span className="text-mainAccent font-medium text-xs">
                            • {event.startuur}
                          </span>
                        )}
                      </div>

                      {/* Activiteit */}
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold text-textColor text-xs flex-1">{event.title}</h3>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-xs font-medium border ${getEventTypeColor(event.type)}`}
                        >
                          {getTypeDisplayLabel(event.type)}
                        </span>
                      </div>

                      {/* Locatie */}
                      <div className="flex items-center gap-1 text-gray-600 mb-2">
                        <MapPin className="h-3 w-3 flex-shrink-0" />
                        <span className="text-xs">{eventLocation(event)}</span>
                      </div>

                      {/* Begeleider */}
                      {(() => {
                        try {
                          const begeleiders = event.begeleider ? JSON.parse(event.begeleider) : [];
                          if (begeleiders.length > 0) {
                            return (
                              <div className="flex items-start gap-1 text-gray-600 mb-2">
                                <span className="text-xs text-gray-500 mt-0.5 flex-shrink-0">Begeleider:</span>
                                <div className="flex flex-wrap gap-1">
                                  {begeleiders.map((begeleider: string, idx: number) => (
                                    <span
                                      key={idx}
                                      className="text-gray-600 text-xs font-medium"
                                    >
                                      <PlayerLink name={begeleider} />
                                      {idx < begeleiders.length - 1 && ", "}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            );
                          }
                        } catch (error) {
                          // Ignore error
                        }
                        return null;
                      })()}

                      {/* Beschrijving */}
                      {event.description && (
                        <div className="flex items-start gap-1 text-gray-600">
                          <Info className="h-3 w-3 mt-0.5 flex-shrink-0" />
                          <span className="text-xs">{event.description}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                )}
              </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default PlannedActivities
