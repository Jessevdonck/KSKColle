import HeroHomepage from "@/app/components/HeroHomepage";
import Contact from "@/app/components/Contact";
import LatestPuzzle from "@/app/components/LatestPuzzle";
import { isFeestperiode } from "@/lib/feestdagen";

// Elk uur opnieuw opbouwen, zodat de kerstsfeer op tijd verschijnt en verdwijnt
export const revalidate = 3600;

export default function Home() {
  return (
    <>
      <HeroHomepage feestperiode={isFeestperiode()} />
      <LatestPuzzle />
      <Contact />
    </>
  );
}
