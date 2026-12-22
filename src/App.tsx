import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { GameMode, HUDSnapshot } from './types/game';
import { MainMenu } from './components/MainMenu';
import { HUD } from './components/HUD';
import { UpgradeModal } from './components/UpgradeModal';
import { PauseMenu } from './components/PauseMenu';
import { EndReport } from './components/EndReport';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HUDSnapshot | null>(null);
  const [selectedMode, setSelectedMode] = useState<GameMode>('standard');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => {
    engineRef.current?.startRun(selectedMode);
  };

  return (
    <div className="app-root">
      <canvas
        ref={canvasRef}
        className={`game-canvas ${!hud || hud.phase !== 'playing' ? 'menu-cursor' : ''}`}
      />

      {hud && hud.phase === 'menu' && (
        <MainMenu
          mode={selectedMode}
          onSelectMode={setSelectedMode}
          onStart={handleStart}
          bestStats={hud.bestStats}
        />
      )}

      {hud && (hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'upgrade') && (
        <HUD
          hud={hud}
          onPause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {hud && hud.phase === 'upgrade' && (
        <UpgradeModal
          choices={hud.upgradeChoices}
          decision={hud.activeDecision}
          nextRoomNumber={hud.roomIndex + 1}
          onSelect={(id) => engineRef.current?.chooseUpgrade(id)}
        />
      )}

      {hud && hud.phase === 'paused' && (
        <PauseMenu
          onResume={() => engineRef.current?.togglePause()}
          onRestart={handleStart}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {hud && (hud.phase === 'victory' || hud.phase === 'gameover') && hud.runSummary && (
        <EndReport
          summary={hud.runSummary}
          onReplay={handleStart}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}
    </div>
  );
}
