import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { UserPlus, ChevronDown, Check, HelpCircle } from 'lucide-react';

export function Header({ onOpenProfileModal, onOpenGuide, isWelcomeMode }) {
  const {
    players,
    activePlayer,
    setActivePlayerId,
    currentSeason,
    loadQuentinData,
    setShowQuentinMenu
  } = useApp();

  const [showPlayerDropdown, setShowPlayerDropdown] = useState(false);
  const [tapCount, setTapCount] = useState(0);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const tapTimerRef = useRef(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    };
  }, []);

  // 5 clics rapides sur le ballon :
  // - Sur écran vierge : charge directement Quentin
  // - Avec des données locales : ouvre le menu rapide sécurisé (Fusionner / Recharger / Réinitialiser)
  const handleLogoTap = () => {
    const next = tapCount + 1;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);

    if (next >= 5) {
      setTapCount(0);
      if (!players || players.length === 0) {
        loadQuentinData();
      } else {
        setShowQuentinMenu(true);
      }
    } else {
      setTapCount(next);
      tapTimerRef.current = setTimeout(() => setTapCount(0), 2500);
    }
  };

  const hasPlayers = players && players.length > 0;

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-4 pt-safe pb-3 select-none">
      <div className="max-w-md mx-auto flex items-center justify-between">
        {/* Logo & Titre */}
        <div className="flex items-center gap-2.5">
          <div
            onClick={handleLogoTap}
            className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/20 text-lg cursor-pointer active:scale-95 transition"
            title="Basket Stats (5 clics : menu rapide)"
          >
            🏀
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-white leading-none">
              Basket Stats
            </h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span className="text-[11px] font-medium text-slate-400">
                {isOnline ? 'Prêt hors-ligne' : 'Hors-ligne (local)'}
              </span>
            </div>
          </div>
        </div>

        {/* Sélecteur de joueur (Fratries), Saison & Aide */}
        <div className="flex items-center gap-1.5">
          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-300 hover:text-orange-400 active:scale-95 transition"
              title="Guide & Calcul des scores"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          )}

          {hasPlayers && !isWelcomeMode && (
            <>
              <span className="hidden sm:inline-block text-[11px] font-mono font-bold text-slate-300 bg-slate-800 border border-slate-700 px-2 py-1 rounded-full">
                {currentSeason}
              </span>

              <div className="relative">
                <button
                  onClick={() => setShowPlayerDropdown(!showPlayerDropdown)}
                  className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-full py-1.5 px-3 transition active:scale-95 shadow-sm"
                >
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center text-[10px] font-bold text-white shadow-sm overflow-hidden shrink-0">
                    {activePlayer.photoUrl ? (
                      <img src={activePlayer.photoUrl} alt={activePlayer.name} className="w-full h-full object-cover" />
                    ) : (
                      activePlayer.name?.[0]?.toUpperCase() || 'J'
                    )}
                  </div>
                  <span className="text-xs font-bold text-white max-w-[80px] truncate">
                    {activePlayer.name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {showPlayerDropdown && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowPlayerDropdown(false)}
                    />
                    <div className="absolute right-0 mt-2 w-60 bg-slate-900 border-2 border-slate-700 rounded-2xl shadow-2xl p-2.5 z-40 animate-in fade-in zoom-in-95 duration-150 ring-1 ring-black">
                      <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-800 mb-1.5">
                        Changer de joueur (Fratries)
                      </div>
                      <div className="space-y-1">
                        {players.map(p => (
                          <button
                            key={p.id}
                            onClick={() => {
                              setActivePlayerId(p.id);
                              setShowPlayerDropdown(false);
                            }}
                            className={`w-full flex items-center justify-between p-2 rounded-xl text-xs transition ${
                              p.id === activePlayer.id
                                ? 'bg-orange-500/20 text-orange-400 font-bold border border-orange-500/40'
                                : 'hover:bg-slate-800 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 truncate">
                              <div className="w-7 h-7 rounded-xl bg-slate-800 border border-slate-750 flex items-center justify-center font-mono font-bold text-[11px] text-white shrink-0 overflow-hidden">
                                {p.photoUrl ? (
                                  <img src={p.photoUrl} alt={p.name} className="w-full h-full object-cover" />
                                ) : (
                                  `#${p.jerseyNumber || '?'}`
                                )}
                              </div>
                              <div className="text-left truncate">
                                <div className="truncate font-bold text-white">{p.name}</div>
                                <div className="text-[10px] text-slate-400">{p.team || 'U15'} • {p.club || 'Club'}</div>
                              </div>
                            </div>
                            {p.id === activePlayer.id && (
                              <Check className="w-4 h-4 text-orange-400 shrink-0" />
                            )}
                          </button>
                        ))}
                      </div>

                      <div className="border-t border-slate-800 mt-2 pt-1.5">
                        <button
                          onClick={() => {
                            setShowPlayerDropdown(false);
                            onOpenProfileModal();
                          }}
                          className="w-full flex items-center gap-2 p-2 rounded-xl text-xs text-orange-400 hover:bg-orange-500/15 transition font-bold"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Ajouter un enfant (Fratrie)</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
