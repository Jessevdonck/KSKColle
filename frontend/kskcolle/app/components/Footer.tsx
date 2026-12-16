import React from 'react'
import Link from "next/link"
import { SiFacebook } from "react-icons/si"

const Footer = () => {
  return (
    <footer className="bg-neutral-50 text-textColor w-full mt-auto">
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div className='flex flex-col items-center'>
            <h3 className="text-2xl font-bold mb-4 text-textColor">KSK Colle</h3>
            
            <p className='text-center'>
            Taverne De Graanmaat <br/>
            Grote Markt 24 <br/>
            9100 Sint-Niklaas <br/>
            Tel 03/776.23.26
            </p>
          </div>

          <div className='flex flex-col items-center text-center'>
            <h3 className="text-xl font-bold mb-4 text-textColor">Snelle Links</h3>
            <ul className="space-y-2 text-balance text-textColor">
              <li><Link href="/" className="text-lg hover:text-mainAccent transition-colors">Home</Link></li>
              <li><Link href="/about" className="text-lg hover:text-mainAccent transition-colors">Over Ons</Link></li>
              <li><Link href="/calendar" className="text-lg hover:text-mainAccent transition-colors">Kalender</Link></li>
              <li><Link href="/toernooien/archief" className="text-lg hover:text-mainAccent transition-colors">Toernooien</Link></li>
              <li><Link href="/spelers" className="text-lg hover:text-mainAccent transition-colors">Spelers</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xl font-bold mb-4 flex justify-center items-center text-textColor">Volg Ons</h3>
            <div className="flex space-x-4 justify-center">
              <a href="https://www.facebook.com/groups/KSKColleSintNiklaas" target="_blank" rel="noopener noreferrer" className="text-textColor hover:text-mainAccent transition-colors">
                <SiFacebook size={24} />
                <span className="sr-only">Facebook</span>
              </a>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-[#9bafa3] flex flex-col items-center space-y-2">
          <p className="text-lg">&copy; {new Date().getFullYear()} KSK Colle. Alle rechten voorbehouden.</p>
          <p className="text-sm text-gray-500">
            Gemaakt door{" "}
            <a
              href="https://www.jessevdonck.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-mainAccent underline decoration-mainAccent/40 underline-offset-2 transition-colors hover:text-mainAccentDark hover:decoration-mainAccentDark"
            >
              Jesse Vaerendonck
            </a>
          </p>
          {/* Bronvermelding verplicht door de licentie van de schaakstukken */}
          <p className="text-xs text-gray-500">
            Schaakstukken: &ldquo;Maestro&rdquo; door sadsnake1 (via Lichess),{" "}
            <a
              href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
              target="_blank"
              rel="noopener noreferrer license"
              className="underline underline-offset-2 hover:text-mainAccent"
            >
              CC BY-NC-SA 4.0
            </a>
            {" · "}Engine:{" "}
            <a
              href="https://github.com/nmrugg/stockfish.js"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-mainAccent"
            >
              Stockfish
            </a>{" "}
            (GPLv3)
          </p>
        </div>
      </div>
    </footer>
  )
}

export default Footer