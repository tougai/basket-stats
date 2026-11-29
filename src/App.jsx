import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { Navigation } from './components/Navigation';
import { MatchTracker } from './components/MatchTracker/MatchTracker';
import { ShootingTracker } from './components/ShootingTracker/ShootingTracker';
import { StatsDashboard } from './components/StatsDashboard/StatsDashboard';
import { ProgressionCharts } from './components/Progression/ProgressionCharts';
import { ProfileManager } from './components/Profiles/ProfileManager';
import { WelcomeOnboarding } from './components/Welcome/WelcomeOnboarding';
import { LogoQuickMenuModal } from './components/Common/LogoQuickMenuModal';
import { IncomingMatchModal } from './components/Common/IncomingMatchModal';
import { GuideModal } from './components/Common/GuideModal';
import { Sparkles, RefreshCw } from 'lucide-react';

function MainApp() {
  const { players, toastMessage, showQuentinMenu, setShowQuentinMenu } = useApp();
  const [activeTab, setActiveTab] = useState('match');
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    const onSwUpdate = () => setSwUpdateAvailable(true);
    window.addEventListener('basket-stats-sw-update', onSwUpdate);
    return () => window.removeEventListener('basket-stats-sw-update', onSwUpdate);
  }, []);

  const hasPlayers = players && players.length > 0;

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col font-sans selection:bg-orange-500 selection:text-white">
      {/* Toast Notification globale */}
      {toastMessage && (
        <div
          style={{ top: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)' }}
          className="fixed left-1/2 -translate-x-1/2 z-70 bg-slate-900/95 border border-orange-500/60 text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-2xl shadow-black/80 flex items-center gap-2 backdrop-blur-md animate-in fade-in slide-in-from-top-3 duration-200 pointer-events-none max-w-[90vw] text-center"
        >
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Bandeau discret de mise à jour PWA */}
      {swUpdateAvailable && (
        <div className="bg-gradient-to-r from-orange-500/20 via-amber-500/20 to-orange-500/20 border-b border-orange-500/40 px-4 py-2 flex items-center justify-between gap-2 text-xs max-w-md w-full mx-auto">
          <span className="font-bold text-amber-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-orange-400" />
            <span>Nouvelle version disponible</span>
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-2.5 py-1 bg-orange-500 text-white font-black rounded-lg text-[11px] flex items-center gap-1 active:scale-95"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Actualiser</span>
          </button>
        </div>
      )}

      {/* En-tête */}
      <Header
        isWelcomeMode={!hasPlayers}
        onOpenProfileModal={() => setActiveTab('profiles')}
        onOpenGuide={() => setShowGuideModal(true)}
      />

      {/* Contenu principal */}
      <main className="flex-1 px-3 sm:px-4 pt-3.5 pb-28 max-w-md w-full mx-auto animate-in fade-in duration-200">
        {!hasPlayers ? (
          <WelcomeOnboarding />
        ) : (
          <>
            {activeTab === 'match' && (
              <MatchTracker onNavigateToStats={() => setActiveTab('stats')} />
            )}
            {activeTab === 'shoot' && (
              <ShootingTracker />
            )}
            {activeTab === 'stats' && (
              <StatsDashboard onNavigateToProgression={() => setActiveTab('progression')} />
            )}
            {activeTab === 'progression' && (
              <ProgressionCharts onNavigateToMatch={() => setActiveTab('match')} />
            )}
            {activeTab === 'profiles' && (
              <ProfileManager onOpenGuide={() => setShowGuideModal(true)} />
            )}
          </>
        )}
      </main>

      {/* Barre de navigation basse */}
      {hasPlayers && (
        <Navigation activeTab={activeTab} setActiveTab={setActiveTab} />
      )}

      {/* Modale Menu Rapide (5 clics ballon / ?demo=quentin) */}
      {showQuentinMenu && (
        <LogoQuickMenuModal onClose={() => setShowQuentinMenu(false)} />
      )}

      {/* Modale d'import de match reçu par QR Code / lien */}
      <IncomingMatchModal />

      {/* Modale Guide & Calcul des Scores */}
      {showGuideModal && (
        <GuideModal onClose={() => setShowGuideModal(false)} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
