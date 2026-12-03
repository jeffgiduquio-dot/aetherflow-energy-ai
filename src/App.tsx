import { useEffect, useMemo, useState } from 'react';
import { ThermostatMode } from './engine/constants';
import { createExergyGate } from './engine/exergyGate';
import { AskGeminiOracle } from './components/AskGeminiOracle';
import { CommunityHub } from './components/CommunityHub';
import { CurriculumAtlas } from './components/CurriculumAtlas';
import { Footer } from './components/Footer';
import { HeaderNav } from './components/HeaderNav';
import { HeroSection, SharedThermostatSnapshot } from './components/HeroSection';
import { ResearchLibrary } from './components/ResearchLibrary';
import { SimplicityLab } from './components/SimplicityLab';
import { WebAnatomyLab } from './components/WebAnatomyLab';

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [mode, setMode] = useState<ThermostatMode>('balanced');
  const [surpriseLevel, setSurpriseLevel] = useState(0.18);
  const [ambientFlux, setAmbientFlux] = useState(0.35);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const sharedSnapshot = useMemo<SharedThermostatSnapshot>(() => {
    const gate = createExergyGate({ mode });
    for (let i = 0; i < 24; i++) {
      const s = i % 5 === 0 ? Math.max(0.45, surpriseLevel * 2.2) : surpriseLevel * 0.45;
      gate.step({ surprise: s, bits: 1024, ambientFlux });
    }
    const telemetry = gate.getTelemetry();
    const params = gate.getAutoParameters();
    const totalBudget = Math.max(
      1e-18,
      telemetry.harvestedJoules + telemetry.recycledJoules + telemetry.dissipatedJoules,
    );
    const harvestPct = (telemetry.harvestedJoules / totalBudget) * 100;
    const recyclePct = (telemetry.recycledJoules / totalBudget) * 100;
    const spendPct = (telemetry.dissipatedJoules / totalBudget) * 100;
    const jPerBit = telemetry.netEnergyJoules / Math.max(1, telemetry.usefulBits);

    return {
      telemetry,
      params,
      harvestPct,
      recyclePct,
      spendPct,
      jPerBit,
    };
  }, [mode, surpriseLevel, ambientFlux]);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <HeaderNav
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        liveJPerBit={sharedSnapshot.jPerBit}
        savingsPct={sharedSnapshot.telemetry.savingsPct}
        thermostatMode={mode}
      />

      <main id="main-content">
        <HeroSection
          mode={mode}
          onModeChange={setMode}
          surpriseLevel={surpriseLevel}
          onSurpriseChange={setSurpriseLevel}
          ambientFlux={ambientFlux}
          onAmbientFluxChange={setAmbientFlux}
          snapshot={sharedSnapshot}
        />
        <WebAnatomyLab mode={mode} onModeChange={setMode} />
        <CurriculumAtlas />
        <AskGeminiOracle />
        <ResearchLibrary />
        <SimplicityLab mode={mode} />
        <CommunityHub />
      </main>

      <Footer />
    </>
  );
}

export default App;
