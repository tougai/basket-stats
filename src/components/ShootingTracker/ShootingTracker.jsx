import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { calculateShootingAccuracy, getShootingColorClasses } from '../../utils/formulas';
import { Target, Flame, RotateCcw, Save, Trash2, CheckCircle2, XCircle, Edit2, BarChart3 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { EditWorkoutModal } from './EditWorkoutModal';
import { ShootingStatsView } from './ShootingStatsView';

const DRILL_PRESETS = [
  { id: '3pt_corner_d', label: '3 Pts - Corner Droit', category: '3 Points', spot: 'Corner Droit', target: 20, icon: '🔥' },
  { id: '3pt_wing_d', label: '3 Pts - 45° Droit', category: '3 Points', spot: '45° Droit', target: 20, icon: '🔥' },
  { id: '3pt_top', label: '3 Pts - Axe (90°)', category: '3 Points', spot: 'Axe', target: 20, icon: '🔥' },
  { id: '3pt_wing_g', label: '3 Pts - 45° Gauche', category: '3 Points', spot: '45° Gauche', target: 20, icon: '🔥' },
  { id: '3pt_corner_g', label: '3 Pts - Corner Gauche', category: '3 Points', spot: 'Corner Gauche', target: 20, icon: '🔥' },
  { id: 'floater', label: 'Flotteurs (Floaters)', category: 'Flotteurs', target: 30, icon: '💫' },
  { id: 'lf', label: 'Lancers Francs', category: 'Lancers Francs', target: 20, icon: '🎯' },
  { id: 'mid', label: 'Tirs Mi-distance', category: 'Mi-distance', target: 25, icon: '🏹' },
  { id: 'free', label: 'Série Libre', category: 'Libre', target: 50, icon: '🏀' },
];

function deriveStatsFromHistory(stack = []) {
  let made = 0;
  let missed = 0;
  let streak = 0;
  let maxStreak = 0;

  stack.forEach(item => {
    if (item === 'made') {
      made += 1;
      streak += 1;
      if (streak > maxStreak) maxStreak = streak;
    } else {
      missed += 1;
      streak = 0;
    }
  });

  return { made, missed, streak, maxStreak };
}

export function ShootingTracker() {
  const {
    activePlayer,
    activePlayerWorkouts,
    saveWorkout,
    deleteWorkout,
    workoutDraft,
    setWorkoutDraft,
    setToastMessage
  } = useApp();

  const isDraftForActivePlayer = workoutDraft && workoutDraft.playerId === activePlayer.id;

  const [selectedDrillId, setSelectedDrillId] = useState(() =>
    isDraftForActivePlayer && workoutDraft.drillId ? workoutDraft.drillId : DRILL_PRESETS[0].id
  );
  const [historyStack, setHistoryStack] = useState(() =>
    isDraftForActivePlayer && Array.isArray(workoutDraft.historyStack) ? workoutDraft.historyStack : []
  );
  const [sessionStartTime, setSessionStartTime] = useState(() =>
    isDraftForActivePlayer && workoutDraft.sessionStartTime ? workoutDraft.sessionStartTime : Date.now()
  );
  const [notes, setNotes] = useState(() =>
    isDraftForActivePlayer && workoutDraft.notes ? workoutDraft.notes : ''
  );

  const [showHistory, setShowHistory] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState(null);
  const [activeTab, setActiveTab] = useState('live');

  const selectedDrill = useMemo(
    () => DRILL_PRESETS.find(d => d.id === selectedDrillId) || DRILL_PRESETS[0],
    [selectedDrillId]
  );

  // Persister automatiquement la séance en cours pour ne rien perdre au changement d'onglet
  useEffect(() => {
    if (historyStack.length > 0 || notes.trim().length > 0) {
      setWorkoutDraft({
        playerId: activePlayer.id,
        drillId: selectedDrillId,
        historyStack,
        sessionStartTime,
        notes
      });
    } else if (workoutDraft && workoutDraft.playerId === activePlayer.id) {
      setWorkoutDraft(null);
    }
  }, [activePlayer.id, selectedDrillId, historyStack, sessionStartTime, notes, setWorkoutDraft, workoutDraft]);

  const { made, missed, streak, maxStreak } = useMemo(
    () => deriveStatsFromHistory(historyStack),
    [historyStack]
  );

  const accuracy = calculateShootingAccuracy(made, missed, selectedDrill.category);
  const totalShots = made + missed;

  const triggerHaptic = (type = 'success') => {
    if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
      window.navigator.vibrate(type === 'success' ? 30 : 15);
    }
  };

  const handleMade = () => {
    triggerHaptic('success');
    setHistoryStack(prev => [...prev, 'made']);
  };

  const handleMissed = () => {
    triggerHaptic('miss');
    setHistoryStack(prev => [...prev, 'missed']);
  };

  const handleUndo = () => {
    if (historyStack.length === 0) return;
    setHistoryStack(prev => prev.slice(0, -1));
  };

  const clearCurrentSession = () => {
    setHistoryStack([]);
    setSessionStartTime(Date.now());
    setNotes('');
    setWorkoutDraft(null);
  };

  const handleResetSession = () => {
    if (totalShots > 0 && window.confirm('Réinitialiser la séance de shoot en cours ?')) {
      clearCurrentSession();
    }
  };

  const handleSaveWorkout = () => {
    if (totalShots === 0) {
      setToastMessage('Comptabilisez au moins un tir avant d\'enregistrer.');
      return;
    }

    const durationMinutes = Math.max(1, Math.round((Date.now() - sessionStartTime) / 60000));

    saveWorkout({
      title: selectedDrill.label,
      category: selectedDrill.category || 'Tir',
      spot: selectedDrill.spot || null,
      made,
      missed,
      total: totalShots,
      percentage: accuracy.percentage,
      durationMinutes,
      maxStreak,
      notes: notes.trim()
    });

    const colorTier = getShootingColorClasses(accuracy.percentage, selectedDrill.category, totalShots);
    if (colorTier.tier === 'hot' && totalShots >= 10) {
      try {
        confetti({ particleCount: 50, spread: 50, origin: { y: 0.6 } });
      } catch {
        // Ignorer
      }
    }

    setToastMessage(`✅ Séance enregistrée : ${made}/${totalShots} (${accuracy.percentage}%)`);
    clearCurrentSession();
  };

  const liveColor = getShootingColorClasses(accuracy.percentage, selectedDrill.category, totalShots);

  return (
    <div className="space-y-4 pb-24 max-w-md mx-auto select-none">
      {/* SOUS-NAVIGATION SHOOTING */}
      <div className="bg-slate-900/90 border border-slate-750 p-1.5 rounded-2xl flex items-center gap-1 shadow-lg sticky top-0 z-20 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setActiveTab('live')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
            activeTab === 'live'
              ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/25'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          <span>Saisie Séance</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('stats')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
            activeTab === 'stats'
              ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/25'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Bilan & Évolution</span>
          {activePlayerWorkouts.length > 0 && (
            <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
              activeTab === 'stats' ? 'bg-white/20 text-white' : 'bg-slate-800 text-orange-400'
            }`}>
              {activePlayerWorkouts.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'stats' ? (
        <ShootingStatsView
          workouts={activePlayerWorkouts}
          activePlayer={activePlayer}
          onSwitchToLive={() => setActiveTab('live')}
        />
      ) : (
        <>
          {/* 1. SÉLECTEUR D'ATELIER DE SHOOT */}
          <div className="bg-slate-850/80 border border-slate-750 p-3.5 rounded-3xl shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                🎯 Atelier de Shoot
              </span>
              <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-750">
                <div className="w-4 h-4 rounded-full overflow-hidden bg-orange-500/20 flex items-center justify-center text-[9px] font-bold text-orange-400 shrink-0">
                  {activePlayer.photoUrl ? (
                    <img src={activePlayer.photoUrl} alt={activePlayer.name} className="w-full h-full object-cover" />
                  ) : (
                    activePlayer.name?.[0]?.toUpperCase() || 'J'
                  )}
                </div>
                <span className="text-[11px] font-semibold text-slate-300">
                  {activePlayer.name}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {DRILL_PRESETS.map(drill => (
                <button
                  key={drill.id}
                  type="button"
                  onClick={() => {
                    if (drill.id === selectedDrillId) return;
                    if (totalShots === 0 || window.confirm('Changer d\'atelier et réinitialiser les compteurs ?')) {
                      setSelectedDrillId(drill.id);
                      setHistoryStack([]);
                      setSessionStartTime(Date.now());
                    }
                  }}
                  className={`p-2.5 rounded-2xl text-left border transition active:scale-95 flex items-center gap-2 ${
                    selectedDrill.id === drill.id
                      ? 'bg-orange-500/15 border-orange-500 text-orange-400 shadow-md font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="text-base">{drill.icon}</span>
                  <div className="truncate">
                    <div className="text-xs font-semibold truncate leading-tight">{drill.label}</div>
                    <div className="text-[10px] text-slate-400">Objectif: {drill.target} tirs</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. AFFICHAGE DU TAUX DE RÉUSSITE EN DIRECT */}
          <div className="bg-gradient-to-b from-slate-900 to-slate-850 border border-slate-750 p-5 rounded-3xl text-center shadow-xl relative overflow-hidden">
            <div className={`absolute -top-12 -left-12 w-32 h-32 rounded-full blur-3xl opacity-20 pointer-events-none ${
              liveColor.tier === 'hot' ? 'bg-emerald-500' : liveColor.tier === 'solid' ? 'bg-amber-500' : 'bg-red-500'
            }`} />

            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Taux de Réussite Direct
              </span>
              {streak > 1 && (
                <span className="flex items-center gap-1 text-xs font-black text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full animate-bounce">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  <span>{streak} d'affilée</span>
                </span>
              )}
            </div>

            <div className="py-2">
              <div className={`text-6xl sm:text-7xl font-black font-mono tracking-tight ${accuracy.color}`}>
                {totalShots > 0 ? `${accuracy.percentage}%` : '0.0%'}
              </div>
              <div className="text-sm font-semibold text-slate-300 mt-1">
                <span className="text-emerald-400 font-black text-base">{made}</span> rentrés sur{' '}
                <span className="text-white font-bold">{totalShots}</span> tentés
              </div>
            </div>

            <div className="w-full bg-slate-800 rounded-full h-3.5 overflow-hidden p-0.5 border border-slate-700/80 mt-3">
              <div
                className={`h-full rounded-full transition-all duration-300 bg-gradient-to-r ${liveColor.bar}`}
                style={{ width: `${totalShots > 0 ? Math.min(100, accuracy.percentage) : 0}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-800/80 text-xs">
              <div>
                <div className="text-[10px] uppercase text-slate-400">Réussis</div>
                <div className="font-mono font-bold text-emerald-400 text-sm">{made}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400">Ratés</div>
                <div className="font-mono font-bold text-rose-400 text-sm">{missed}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400">Max Série</div>
                <div className="font-mono font-bold text-amber-400 text-sm">{maxStreak}</div>
              </div>
            </div>
          </div>

          {/* 3. DEUX GROS BOUTONS TACTILES */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleMissed}
              className="py-7 bg-gradient-to-br from-red-600 via-rose-600 to-red-700 active:scale-95 text-white font-black text-xl rounded-3xl shadow-lg shadow-red-600/30 flex flex-col items-center justify-center gap-1 transition"
            >
              <XCircle className="w-8 h-8" />
              <span className="tracking-wide uppercase">RATÉ</span>
            </button>

            <button
              type="button"
              onClick={handleMade}
              className="py-7 bg-gradient-to-br from-emerald-500 via-teal-500 to-emerald-600 active:scale-95 text-white font-black text-xl rounded-3xl shadow-lg shadow-emerald-500/30 flex flex-col items-center justify-center gap-1 transition"
            >
              <CheckCircle2 className="w-8 h-8" />
              <span className="tracking-wide uppercase">RÉUSSI</span>
            </button>
          </div>

          {/* Annuler dernier tir */}
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyStack.length === 0}
              className="flex items-center gap-1.5 py-2 px-3.5 bg-slate-800/90 hover:bg-slate-750 disabled:opacity-30 text-slate-300 disabled:text-slate-500 rounded-xl text-xs font-semibold border border-slate-700/80 active:scale-95 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Annuler dernier tir</span>
            </button>

            <button
              type="button"
              onClick={handleResetSession}
              disabled={totalShots === 0}
              className="text-xs text-slate-400 hover:text-red-400 disabled:opacity-30 transition font-medium"
            >
              Réinitialiser
            </button>
          </div>

          {/* 4. COMMENTAIRE ET ENREGISTREMENT */}
          <div className="bg-slate-850/80 border border-slate-750 p-4 rounded-3xl shadow-sm space-y-3">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1">
                Remarques / Sensations (Optionnel)
              </label>
              <input
                type="text"
                placeholder="Ex: Bonne mécanique, tir fluide..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-slate-900 border border-slate-750 focus:border-orange-500 rounded-xl px-3 py-2 text-xs font-medium text-white placeholder-slate-500 outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleSaveWorkout}
              disabled={totalShots === 0}
              className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-amber-600 active:scale-98 disabled:opacity-40 text-white font-extrabold text-sm uppercase tracking-wider rounded-2xl shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 transition"
            >
              <Save className="w-4 h-4" />
              <span>Enregistrer la Séance de Shoot</span>
            </button>
          </div>

          {/* 5. HISTORIQUE DES SÉANCES DU JOUEUR */}
          <div className="bg-slate-850/80 border border-slate-750 p-4 rounded-3xl shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Historique des Shoots
                </span>
                <span className="text-xs font-mono font-bold text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-full">
                  {activePlayerWorkouts.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                className="text-xs font-semibold text-slate-400 hover:text-white"
              >
                {showHistory ? 'Masquer' : 'Afficher'}
              </button>
            </div>

            {showHistory && (
              <div className="space-y-2 mt-2">
                {activePlayerWorkouts.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    Aucune séance enregistrée pour {activePlayer.name}.
                  </p>
                ) : (
                  activePlayerWorkouts.map(w => {
                    const styling = getShootingColorClasses(w.percentage, w.category || w.title, w.total || 1);
                    return (
                      <div
                        key={w.id}
                        className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-white">{w.title}</span>
                              <span className="text-[10px] text-slate-400 font-mono">{w.date}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {w.made}/{w.total} tirs rentrés
                              {w.durationMinutes ? ` • ${w.durationMinutes} min` : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-black font-mono px-2 py-0.5 rounded-lg border ${styling.badge}`}>
                              {w.percentage}%
                            </span>

                            <button
                              type="button"
                              onClick={() => setEditingWorkout(w)}
                              className="text-slate-500 hover:text-orange-400 p-1 transition"
                              title="Modifier cette séance"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm('Supprimer cette séance ?')) {
                                  deleteWorkout(w.id);
                                }
                              }}
                              className="text-slate-500 hover:text-red-400 p-1 transition"
                              title="Supprimer cette séance"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {w.notes && (
                          <div className="text-[10px] text-slate-300 bg-slate-850/80 border border-slate-750 px-2.5 py-1 rounded-xl leading-relaxed whitespace-pre-line">
                            {w.notes}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </>
      )}

      {editingWorkout && (
        <EditWorkoutModal
          workout={editingWorkout}
          onClose={() => setEditingWorkout(null)}
        />
      )}
    </div>
  );
}
