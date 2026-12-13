import { useCallback, useRef, useState } from 'react';
import { AboutSection } from './features/about/AboutSection';
import { HeroScrollSequence } from './features/hero/HeroScrollSequence';
import { FeaturedFilm } from './features/film/FeaturedFilm';
import { SelectedFilms, type FilmControls } from './features/film/SelectedFilms';
import { Navigation } from './features/navigation/Navigation';
import { ProjectFlow } from './features/projects/ProjectFlow';
import { ProjectIndex } from './features/projects/ProjectIndex';
import { EnterpriseProject } from './features/projects/EnterpriseProject';
import { WorkflowProof } from './features/workflow/WorkflowProof';
import { CapabilityGrid } from './features/capabilities/CapabilityGrid';
import { ContactSection } from './features/contact/ContactSection';
import { PortfolioLoader } from './features/loader/PortfolioLoader';
import type { PortfolioLoadResult } from './features/loader/loadPortfolio';
import { PointerIntro } from './features/intro/PointerIntro';

export default function App() {
  const films = useRef<FilmControls>(null);
  const [portfolioReadiness, setPortfolioReadiness] = useState<
    PortfolioLoadResult | 'loading'
  >('loading');
  const handlePortfolioSettled = useCallback(
    (result: PortfolioLoadResult) => setPortfolioReadiness(result),
    [],
  );

  return (
    <>
      <PortfolioLoader onSettled={handlePortfolioSettled} />
      <Navigation />
      <main>
        <PointerIntro onOpenFilm={(id, trigger) => films.current?.open(id, trigger)} />
        <SelectedFilms ref={films} />
        <EnterpriseProject />
        <HeroScrollSequence sequenceState={portfolioReadiness} />
        <AboutSection />
        <ProjectIndex />
        <FeaturedFilm />
        <WorkflowProof />
        <ProjectFlow onPlayShot={(trigger, seconds) => films.current?.open('oes-excerpt', trigger, seconds)} />
        <CapabilityGrid />
        <ContactSection />
      </main>
    </>
  );
}
