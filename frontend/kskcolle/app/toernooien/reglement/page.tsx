"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FileText, BookOpen } from "lucide-react"
import { useEffect, useState } from "react"
import InternReglement from "./components/InternReglement"
import HerfstcompetitieReglement from "./components/HerfstcompetitieReglement"
import LentecompetitieReglement from "./components/LentecompetitieReglement"
import BlitzkampioenschapReglement from "./components/BlitzkampioenschapReglement"
import ZomertoernooiReglement from "./components/ZomertoernooiReglement"
import FIDEReglement from "./components/FIDEReglement"
import { PageHeader } from "@/components/ui/page"

export default function ReglementPage() {
  const [activeTab, setActiveTab] = useState<'intern' | 'herfst' | 'lente' | 'blitz' | 'zomer' | 'fide'>('intern')

  // Rechtstreeks naar een reglement linken: /toernooien/reglement?tab=herfst
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get('tab')
    if (tab && ['intern', 'herfst', 'lente', 'blitz', 'zomer', 'fide'].includes(tab)) {
      setActiveTab(tab as typeof activeTab)
    }
  }, [])

  const getReglementContent = () => {
    switch (activeTab) {
      case 'intern':
        return <InternReglement />
      case 'herfst':
        return <HerfstcompetitieReglement />
      case 'lente':
        return <LentecompetitieReglement />
      case 'blitz':
        return <BlitzkampioenschapReglement />
      case 'zomer':
        return <ZomertoernooiReglement />
      case 'fide':
        return <FIDEReglement />
      default:
        return <InternReglement />
    }
  }

  const getReglementTitle = () => {
    switch (activeTab) {
      case 'intern':
        return 'Intern Reglement'
      case 'herfst':
        return 'Herfstcompetitie Reglement'
      case 'lente':
        return 'Lentecompetitie Reglement'
      case 'blitz':
        return 'Blitzkampioenschap Reglement'
      case 'zomer':
        return 'Zomertoernooi Reglement'
      case 'fide':
        return 'FIDE Reglement 2025'
      default:
        return 'Intern Reglement'
    }
  }

  return (
    <div>
      <div className="mx-auto min-h-screen max-w-[1400px] px-3 py-4 md:px-4 md:py-5">
        <PageHeader icon={BookOpen} title="Reglementen" />

        {/* Tabs */}
        <div className="mb-3">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-1 bg-gray-200 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('intern')}
              className={`py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'intern'
                  ? 'bg-surface text-mainAccent shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Intern Reglement
            </button>
            <button
              onClick={() => setActiveTab('herfst')}
              className={`py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'herfst'
                  ? 'bg-surface text-mainAccent shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Herfstcompetitie
            </button>
            <button
              onClick={() => setActiveTab('lente')}
              className={`py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'lente'
                  ? 'bg-surface text-mainAccent shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Lentecompetitie
            </button>
            <button
              onClick={() => setActiveTab('blitz')}
              className={`py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'blitz'
                  ? 'bg-surface text-mainAccent shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Snelschaak
            </button>
            <button
              onClick={() => setActiveTab('zomer')}
              className={`py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'zomer'
                  ? 'bg-surface text-mainAccent shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Zomertoernooi
            </button>
            <button
              onClick={() => setActiveTab('fide')}
              className={`py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'fide'
                  ? 'bg-surface text-mainAccent shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              FIDE Reglement
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="max-w-4xl mx-auto">
          <Card className="border-mainAccent/20 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center text-mainAccent">
                <FileText className="mr-2" size={24} />
                {getReglementTitle()}
              </CardTitle>
            </CardHeader>
            <CardContent className="prose prose-gray max-w-none">
              {getReglementContent()}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
