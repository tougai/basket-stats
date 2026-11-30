import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { MatchSuccessModal } from './MatchSuccessModal';
import { EndMatchModal } from './EndMatchModal';
import { LiveSingleScreen } from './LiveSingleScreen';
import { SeasonManagerModal } from '../Common/SeasonManagerModal';
import { ShareMatchModal } from '../Common/ShareMatchModal';
import {
  calculatePoints,
  calculateQuickScore,
  calculateEfficiency,
  calculateFibaEvaluation,
  calculateValeurAjoutee,
  formatMatchResult
} from '../../utils/formulas';
import { RotateCcw, Sparkles, Maximize2, Play, CheckCircle2 } from 'lucide-react';

const DEFAULT_MATCH_TYPES = [
  'brassages region',
  'saison reg (dom)',
  'saison reg (ext)',
  'championnat R2',
  'match amical',
  'playoffs',
  'tournoi'
];

function getTodayDateString() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function hasDraftLiveActions(draft) {
  if (!draft) return false;
  if (draft.undoStack && draft.undoStack.length > 0) return true;
  if ((draft.timerAccumulatedSeconds || draft.timerSeconds || 0) > 0) return true;
  if (draft.timerStartedAt) return true;
  const statsKeys = [
    'pts2Made', 'pts3Made', 'ftMade',
    'pts2Missed', 'pts3Missed', 'ftMissed',
    'dreb', 'oreb', 'reb', 'ast', 'stl', 'def', 'to', 'pf'
  ];
  return statsKeys.some(k => (draft[k] || 0) > 0);
}

function createEmptyMatchData(season) {
  return {
    date: getTodayDateString(),
    season: season || '2026-2027',
    type: 'saison reg (dom)',
    opponent: '',
    teamScore: '',
    oppScore: '',
    matchDuration: 40,
    pts2Made: 0,
    pts3Made: 0,
    ftMade: 0,
    pts2Missed: 0,
    pts3Missed: 0,
    ftMissed: 0,
    shotsTracked: true,
    reb: 0,
    dreb: 0,
    oreb: 0,
    ast: 0,
    stl: 0,
    def: 0,
    to: 0,
    pf: 0,
    notes: '',
    timerAccumulatedSeconds: 0,
    timerStartedAt: null,
    timerSeconds: 0,
    isTimerRunning: false,
    undoStack: []
  };
}

function hydrateDraft(draft, fallbackSeason) {
  if (!draft) return createEmptyMatchData(fallbackSeason);
  const isLive = hasDraftLiveActions(draft);
  const today = getTodayDateString();

  // Migration douce depuis l'ancien format timerSeconds/isTimerRunning si besoin
  const accumulated =
    draft.timerAccumulatedSeconds !== undefined
      ? draft.timerAccumulatedSeconds
      : (draft.timerSeconds || 0);
  const startedAt =
    draft.timerStartedAt !== undefined
      ? draft.timerStartedAt
      : (draft.isTimerRunning ? Date.now() : null);

  return {
    ...createEmptyMatchData(fallbackSeason),
    ...draft,
    // Toujours rafraîchir vers la date locale du jour si le brouillon n'a pas d'actions live en cours
    date: isLive && draft.date ? draft.date : today,
    timerAccumulatedSeconds: accumulated,
    timerStartedAt: startedAt
  };
}

function computeElapsedSeconds(data, nowMs = Date.now()) {
  const base = data.timerAccumulatedSeconds || 0;
  if (!data.timerStartedAt) return base;
  return base + Math.max(0, Math.floor((nowMs - data.timerStartedAt) / 1000));
}

export function MatchTracker({ onNavigateToStats }) {
  const { activePlayer, currentSeason, seasons, addSeason, saveMatch, matchDraft, setMatchDraft } = useApp();

  const [isAddingNewSeason, setIsAddingNewSeason] = useState(false);
  const [newSeasonInput, setNewSeasonInput] = useState('');
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [showSeasonManager, setShowSeasonManager] = useState(false);
  const [showEndMatchModal, setShowEndMatchModal] = useState(false);

  const [matchData, setMatchData] = useState(() => hydrateDraft(matchDraft, currentSeason));
  const [trackedPlayerId, setTrackedPlayerId] = useState(activePlayer.id);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const [savedMatchSummary, setSavedMatchSummary] = useState(null);
  const [shareSavedMatch, setShareSavedMatch] = useState(null);
  const [customTypePrompt, setCustomTypePrompt] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [matchTypes, setMatchTypes] = useState(DEFAULT_MATCH_TYPES);

  // Isoler le brouillon quand on change d'enfant (Fratries)
  useEffect(() => {
    if (activePlayer.id !== trackedPlayerId) {
      setTrackedPlayerId(activePlayer.id);
      setMatchData(hydrateDraft(matchDraft, currentSeason));
      setIsLiveMode(false);
    }
  }, [activePlayer.id, trackedPlayerId, matchDraft, currentSeason]);

  // Tick local d'affichage uniquement quand le chrono tourne (sans écrire localStorage chaque seconde)
  useEffect(() => {
    if (!matchData.timerStartedAt) return undefined;
    const interval = setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [matchData.timerStartedAt]);

  // Synchroniser le brouillon du joueur actif dès qu'une stat / métadonnée change
  useEffect(() => {
    setMatchDraft({
      ...matchData,
      playerId: activePlayer.id
    });
  }, [matchData, activePlayer.id, setMatchDraft]);

  const elapsedSeconds = computeElapsedSeconds(matchData, nowTick);
  const minutes = elapsedSeconds > 0 ? Math.max(1, Math.round(elapsedSeconds / 60)) : 0;
  const points = calculatePoints(matchData.pts2Made, matchData.pts3Made, matchData.ftMade);

  const updateField = (field, value) => {
    setMatchData(prev => ({ ...prev, [field]: value }));
  };

  const handleTimerToggle = () => {
    const now = Date.now();
    setNowTick(now);
    setMatchData(prev => {
      if (prev.timerStartedAt) {
        const accumulated = computeElapsedSeconds(prev, now);
        return {
          ...prev,
          timerAccumulatedSeconds: accumulated,
          timerStartedAt: null,
          timerSeconds: accumulated,
          isTimerRunning: false
        };
      }
      return {
        ...prev,
        timerStartedAt: now,
        isTimerRunning: true
      };
    });
  };

  const handleAdjustMinutes = (delta) => {
    const now = Date.now();
    setNowTick(now);
    setMatchData(prev => {
      const currentTotal = computeElapsedSeconds(prev, now);
      const nextTotal = Math.max(0, currentTotal + delta * 60);
      return {
        ...prev,
        timerAccumulatedSeconds: nextTotal,
        timerStartedAt: prev.timerStartedAt ? now : null,
        timerSeconds: nextTotal
      };
    });
  };

  const handleIncrement = (statKey, actionLabel, delta = 1) => {
    setMatchData(prev => {
      const prevVal = prev[statKey] || 0;
      if (delta < 0 && prevVal <= 0) return prev;
      const newVal = Math.max(0, prevVal + delta);
      const newStack = [
        ...(prev.undoStack || []),
        { statKey, delta, label: actionLabel, timestamp: Date.now() }
      ].slice(-20);

      const next = {
        ...prev,
        [statKey]: newVal,
        undoStack: newStack
      };
      if (statKey === 'dreb' || statKey === 'oreb') {
        next.reb = (next.dreb || 0) + (next.oreb || 0);
      }
      return next;
    });
  };

  const handleOpenEndMatch = () => {
    // Mettre automatiquement le chrono en pause avant l'ouverture de la modale de fin
    const now = Date.now();
    setNowTick(now);
    setMatchData(prev => {
      if (prev.timerStartedAt) {
        const accumulated = computeElapsedSeconds(prev, now);
        return {
          ...prev,
          timerAccumulatedSeconds: accumulated,
          timerStartedAt: null,
          timerSeconds: accumulated,
          isTimerRunning: false
        };
      }
      return prev;
    });
    setShowEndMatchModal(true);
  };

  const handleDecrement = (statKey) => {
    setMatchData(prev => {
      const prevVal = prev[statKey] || 0;
      if (prevVal <= 0) return prev;
      const next = {
        ...prev,
        [statKey]: prevVal - 1
      };
      if (statKey === 'dreb' || statKey === 'oreb') {
        next.reb = (next.dreb || 0) + (next.oreb || 0);
      }
      return next;
    });
  };

  const handleUndo = () => {
    setMatchData(prev => {
      if (!prev.undoStack || prev.undoStack.length === 0) return prev;
      const stack = [...prev.undoStack];
      const lastAction = stack.pop();
      const currentVal = prev[lastAction.statKey] || 0;
      const revertedVal = Math.max(0, currentVal - lastAction.delta);

      const next = {
        ...prev,
        [lastAction.statKey]: revertedVal,
        undoStack: stack
      };
      if (lastAction.statKey === 'dreb' || lastAction.statKey === 'oreb') {
        next.reb = (next.dreb || 0) + (next.oreb || 0);
      }
      return next;
    });
  };

  const lastAction = matchData.undoStack?.[matchData.undoStack.length - 1];

  const teamScoreNum = parseInt(matchData.teamScore, 10) || 0;
  const oppScoreNum = parseInt(matchData.oppScore, 10) || 0;
  const formattedResult = formatMatchResult(matchData.teamScore, matchData.oppScore);

  const handleSaveMatch = (overrides = {}) => {
    const oppName = (overrides.opponent ?? matchData.opponent).trim() || 'Adversaire';
    const currentElapsed = computeElapsedSeconds(matchData, Date.now());
    const matchDur = matchData.matchDuration || 40;
    const computedMin = currentElapsed > 0 ? Math.max(1, Math.round(currentElapsed / 60)) : 0;
    const rawMinutes = overrides.minutes !== undefined ? overrides.minutes : computedMin;
    const finalMinutes = Math.min(Math.max(0, rawMinutes), matchDur);
    const calculatedPts = calculatePoints(matchData.pts2Made, matchData.pts3Made, matchData.ftMade);

    const teamScoreVal = overrides.teamScore !== undefined ? overrides.teamScore : matchData.teamScore;
    const oppScoreVal = overrides.oppScore !== undefined ? overrides.oppScore : matchData.oppScore;
    const notesVal = overrides.notes !== undefined ? overrides.notes : (matchData.notes || '');

    const teamScoreNum = parseInt(teamScoreVal, 10) || 0;
    const formattedResult = formatMatchResult(teamScoreVal, oppScoreVal);

    const drebVal = matchData.dreb || 0;
    const orebVal = matchData.oreb || 0;
    const totalRebVal = drebVal + orebVal > 0 ? drebVal + orebVal : (matchData.reb || 0);

    const fullMatch = {
      date: matchData.date.split('-').reverse().join('/'),
      season: matchData.season || currentSeason,
      type: matchData.type,
      opponent: oppName,
      result: formattedResult || 'Score non renseigné',
      minutes: finalMinutes,
      points: calculatedPts,
      pts2Made: matchData.pts2Made,
      pts3Made: matchData.pts3Made,
      ftMade: matchData.ftMade,
      pts2Missed: matchData.pts2Missed || 0,
      pts3Missed: matchData.pts3Missed || 0,
      ftMissed: matchData.ftMissed || 0,
      shotsTracked: true,
      reb: totalRebVal,
      dreb: drebVal,
      oreb: orebVal,
      ast: matchData.ast,
      stl: matchData.stl,
      def: matchData.def,
      to: matchData.to || 0,
      pf: matchData.pf,
      notes: notesVal.trim(),
      matchDuration: matchDur
    };

    fullMatch.quickScore = calculateQuickScore(fullMatch);
    fullMatch.efficiency = calculateEfficiency(fullMatch);
    fullMatch.fibaEval = calculateFibaEvaluation(fullMatch);
    fullMatch.valeurAjoutee = calculateValeurAjoutee(calculatedPts, teamScoreNum, finalMinutes, fullMatch.matchDuration);

    const saved = saveMatch(fullMatch);
    setSavedMatchSummary(saved);
    setShowEndMatchModal(false);
    setMatchData(createEmptyMatchData(currentSeason));
    setMatchDraft(null);
  };

  const handleResetMatch = () => {
    if (window.confirm('Réinitialiser toutes les statistiques de ce match en cours ?')) {
      const resetState = createEmptyMatchData(currentSeason);
      setMatchData(resetState);
      setMatchDraft(null);
    }
  };

  if (isLiveMode) {
    return (
      <>
        <LiveSingleScreen
          matchData={{ ...matchData, points, elapsedSeconds }}
          onIncrement={handleIncrement}
          onDecrement={handleDecrement}
          onUndo={handleUndo}
          canUndo={Boolean(matchData.undoStack && matchData.undoStack.length > 0)}
          lastActionText={lastAction ? `${lastAction.label}` : ''}
          onOpenDetails={() => setIsLiveMode(false)}
          onSaveMatch={handleOpenEndMatch}
          onTimerToggle={handleTimerToggle}
          onAdjustMinutes={handleAdjustMinutes}
          onUpdateField={updateField}
          activePlayer={activePlayer}
        />
        {showEndMatchModal && (
          <EndMatchModal
            matchData={{ ...matchData, points }}
            activePlayer={activePlayer}
            elapsedSeconds={elapsedSeconds}
            onConfirmSave={(savedData) => handleSaveMatch(savedData)}
            onClose={() => setShowEndMatchModal(false)}
          />
        )}
        {savedMatchSummary && (
          <MatchSuccessModal
            match={savedMatchSummary}
            onClose={() => {
              setSavedMatchSummary(null);
              setIsLiveMode(false);
            }}
            onGoToStats={() => {
              setSavedMatchSummary(null);
              setIsLiveMode(false);
              onNavigateToStats();
            }}
            onShare={() => {
              setShareSavedMatch(savedMatchSummary);
            }}
          />
        )}
        {shareSavedMatch && (
          <ShareMatchModal
            match={shareSavedMatch}
            player={activePlayer}
            onClose={() => setShareSavedMatch(null)}
          />
        )}
      </>
    );
  }

  const hasLiveDraft = (
    points > 0 ||
    elapsedSeconds > 0 ||
    (matchData.pts2Missed || 0) > 0 ||
    (matchData.pts3Missed || 0) > 0 ||
    (matchData.ftMissed || 0) > 0 ||
    (matchData.dreb || 0) > 0 ||
    (matchData.oreb || 0) > 0 ||
    (matchData.to || 0) > 0 ||
    (matchData.undoStack && matchData.undoStack.length > 0)
  );

  return (
    <div className="space-y-4 pb-24 max-w-md mx-auto">
      {/* FICHE ÉPURÉE DE PRÉPARATION DU MATCH */}
      <div className="bg-slate-850/90 border border-slate-750 p-5 rounded-3xl shadow-xl space-y-4">
        {/* En-tête : Joueur sélectionné */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-orange-500 animate-pulse" />
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-white">
                {hasLiveDraft ? 'Match en Cours' : 'Préparation du Match'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {hasLiveDraft ? 'Session active prête à être reprise' : 'Préparez les détails puis lancez le direct'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-orange-500/10 px-2.5 py-1 rounded-full border border-orange-500/20">
            <div className="w-4 h-4 rounded-full overflow-hidden bg-orange-500/30 flex items-center justify-center text-[9px] font-bold text-orange-400 shrink-0">
              {activePlayer.photoUrl ? (
                <img src={activePlayer.photoUrl} alt={activePlayer.name} className="w-full h-full object-cover" />
              ) : (
                activePlayer.name?.[0]?.toUpperCase() || 'J'
              )}
            </div>
            <span className="text-xs font-mono font-bold text-orange-400 truncate max-w-[100px]">
              {activePlayer.name} (#{activePlayer.jerseyNumber || '?'})
            </span>
          </div>
        </div>

        {/* Bannière de reprise si match déjà en cours */}
        {hasLiveDraft && (
          <div className="bg-gradient-to-r from-orange-500/15 via-amber-500/15 to-transparent border border-orange-500/30 rounded-2xl p-3 flex items-center justify-between">
            <div>
              <div className="text-xs font-black text-amber-300">
                {matchData.opponent || 'Match Direct'}
              </div>
              <div className="text-[11px] font-mono text-slate-300">
                {points} pts • {minutes} min • {matchData.pf}/5 fautes
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsLiveMode(true)}
              className="px-3.5 py-2 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-md flex items-center gap-1.5 transition"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Reprendre</span>
            </button>
          </div>
        )}

        {/* Adversaire */}
        <div>
          <label className="text-[11px] font-bold uppercase text-slate-300 tracking-wider block mb-1.5">
            Adversaire *
          </label>
          <input
            type="text"
            placeholder="Ex: St Jory, Lavaur, Quint Fonsegrives..."
            value={matchData.opponent}
            onChange={(e) => updateField('opponent', e.target.value)}
            className="w-full bg-slate-900 border border-slate-750 focus:border-orange-500 rounded-2xl px-3.5 py-3 text-sm font-bold text-white placeholder-slate-500 outline-none transition"
          />
        </div>

        {/* Saison & Date */}
        <div className="grid grid-cols-2 gap-2.5 min-w-0">
          <div className="min-w-0 overflow-hidden">
            <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1 truncate">
              Saison
            </label>
            <select
              value={matchData.season}
              onChange={(e) => {
                if (e.target.value === '__add_season__') {
                  setIsAddingNewSeason(true);
                } else if (e.target.value === '__manage_seasons__') {
                  setShowSeasonManager(true);
                } else {
                  updateField('season', e.target.value);
                }
              }}
              className="w-full min-w-0 max-w-full box-border bg-slate-900 border border-slate-750 focus:border-orange-500 rounded-xl px-2.5 py-2.5 text-xs font-semibold text-white outline-none truncate"
            >
              {(seasons || [currentSeason]).map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
              <option value="__add_season__">+ Nouvelle saison...</option>
              <option value="__manage_seasons__">⚙️ Gérer les saisons...</option>
            </select>
          </div>

          <div className="min-w-0 overflow-hidden">
            <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1 truncate">
              Date
            </label>
            <input
              type="date"
              value={matchData.date}
              onChange={(e) => updateField('date', e.target.value)}
              className="w-full min-w-0 max-w-full box-border bg-slate-900 border border-slate-750 focus:border-orange-500 rounded-xl px-2.5 py-2.5 text-xs font-semibold text-white outline-none transition"
            />
          </div>
        </div>

        {/* Formulaire ajout nouvelle saison */}
        {isAddingNewSeason && (
          <div className="flex items-center gap-2 p-2 bg-slate-900 rounded-xl border border-orange-500/40 animate-in fade-in duration-150">
            <input
              type="text"
              autoFocus
              placeholder="Ex: 2027-2028"
              value={newSeasonInput}
              onChange={(e) => setNewSeasonInput(e.target.value)}
              className="flex-1 bg-transparent text-xs font-bold text-white placeholder-slate-500 outline-none px-2"
            />
            <button
              type="button"
              onClick={() => {
                if (newSeasonInput.trim()) {
                  addSeason(newSeasonInput.trim());
                  updateField('season', newSeasonInput.trim());
                  setNewSeasonInput('');
                  setIsAddingNewSeason(false);
                }
              }}
              className="px-2.5 py-1 bg-orange-500 text-white text-xs font-bold rounded-lg"
            >
              OK
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAddingNewSeason(false);
                setNewSeasonInput('');
              }}
              className="text-xs text-slate-400 px-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* Type de match & Format Durée */}
        <div className="grid grid-cols-2 gap-2.5 min-w-0">
          <div className="min-w-0 overflow-hidden">
            <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1 truncate">
              Type de match
            </label>
            <select
              value={matchData.type}
              onChange={(e) => {
                if (e.target.value === '__add_new__') {
                  setCustomTypePrompt(true);
                } else {
                  updateField('type', e.target.value);
                }
              }}
              className="w-full min-w-0 max-w-full box-border bg-slate-900 border border-slate-750 focus:border-orange-500 rounded-xl px-2.5 py-2.5 text-xs font-medium text-white outline-none truncate"
            >
              {matchTypes.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
              <option value="__add_new__">+ Ajouter un type...</option>
            </select>
          </div>

          <div className="min-w-0 overflow-hidden">
            <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1 truncate">
              Format Match
            </label>
            <select
              value={matchData.matchDuration}
              onChange={(e) => updateField('matchDuration', parseInt(e.target.value, 10))}
              className="w-full min-w-0 max-w-full box-border bg-slate-900 border border-slate-750 focus:border-orange-500 rounded-xl px-2.5 py-2.5 text-xs font-medium text-white outline-none"
            >
              <option value={40}>40 min (Standard)</option>
              <option value={32}>32 min (Jeunes U15/U13)</option>
              <option value={20}>20 min (Tournoi)</option>
            </select>
          </div>
        </div>

        {/* Formulaire ajout type personnalisé */}
        {customTypePrompt && (
          <div className="flex gap-2 p-2 bg-slate-900 rounded-xl border border-orange-500/30">
            <input
              type="text"
              placeholder="Nouveau type de match..."
              value={newTypeName}
              onChange={(e) => setNewTypeName(e.target.value)}
              className="flex-1 bg-transparent text-xs text-white outline-none px-2"
            />
            <button
              type="button"
              onClick={() => {
                if (newTypeName.trim()) {
                  setMatchTypes(prev => [...prev, newTypeName.trim()]);
                  updateField('type', newTypeName.trim());
                  setNewTypeName('');
                  setCustomTypePrompt(false);
                }
              }}
              className="px-3 py-1 bg-orange-500 text-white text-xs font-bold rounded-lg"
            >
              OK
            </button>
          </div>
        )}

        {/* Scores équipe & adversaire */}
        <div className="bg-slate-900/90 rounded-2xl p-3 border border-slate-800">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
              Score du Match (modifiable en direct)
            </span>
            {formattedResult && (
              <span className={`text-[11px] font-mono font-black px-2 py-0.5 rounded ${
                teamScoreNum > oppScoreNum
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : teamScoreNum < oppScoreNum
                  ? 'bg-red-500/20 text-red-400'
                  : 'bg-slate-700 text-slate-200'
              }`}>
                {formattedResult}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[10px] text-slate-400">Score Notre Équipe :</span>
              <input
                type="number"
                placeholder="0"
                value={matchData.teamScore}
                onChange={(e) => updateField('teamScore', e.target.value)}
                className="w-full bg-slate-800/90 border border-slate-750 rounded-lg px-2.5 py-1.5 text-sm font-mono font-bold text-white outline-none mt-0.5"
              />
            </div>
            <div>
              <span className="text-[10px] text-slate-400">Score Adversaire :</span>
              <input
                type="number"
                placeholder="0"
                value={matchData.oppScore}
                onChange={(e) => updateField('oppScore', e.target.value)}
                className="w-full bg-slate-800/90 border border-slate-750 rounded-lg px-2.5 py-1.5 text-sm font-mono font-bold text-white outline-none mt-0.5"
              />
            </div>
          </div>
        </div>

        {/* Commentaires / Notes du match */}
        <div className="bg-slate-900/90 rounded-2xl p-3 border border-slate-800">
          <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1">
            Commentaires & Faits Marquants (optionnel)
          </label>
          <textarea
            rows={2}
            value={matchData.notes || ''}
            onChange={(e) => updateField('notes', e.target.value)}
            placeholder="Ex: Belle intensité en défense, blessure au genou Q3, consignes coach..."
            className="w-full bg-slate-850 border border-slate-750 focus:border-orange-500 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 outline-none resize-none transition"
          />
        </div>

        {/* GRAND BOUTON UNIQUE D'ENTRÉE EN MODE DIRECT PLEIN ÉCRAN */}
        <button
          type="button"
          onClick={() => {
            if (!matchData.opponent.trim()) {
              updateField('opponent', 'Adversaire');
            }
            setIsLiveMode(true);
          }}
          className="w-full py-4 bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 active:scale-98 text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2.5 transition mt-2"
        >
          <Sparkles className="w-5 h-5 text-amber-200 animate-pulse" />
          <span>{hasLiveDraft ? '🏀 Reprendre le Suivi en Direct' : '🏀 Démarrer le Match en Direct'}</span>
          <Maximize2 className="w-4 h-4 ml-1 opacity-80" />
        </button>

        {hasLiveDraft && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleOpenEndMatch}
              className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 active:scale-98 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5 transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Clôturer / Enregistrer ce match</span>
            </button>
            <button
              type="button"
              onClick={handleResetMatch}
              className="text-xs text-slate-400 hover:text-rose-400 flex items-center justify-center gap-1 transition px-3 py-3 bg-slate-900 border border-slate-800 rounded-xl"
              title="Réinitialiser cette feuille de match"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* MODAL DE CLÔTURE DE MATCH (SCORE ET COMMENTAIRES) */}
      {showEndMatchModal && (
        <EndMatchModal
          matchData={{ ...matchData, points }}
          activePlayer={activePlayer}
          elapsedSeconds={elapsedSeconds}
          onConfirmSave={(savedData) => handleSaveMatch(savedData)}
          onClose={() => setShowEndMatchModal(false)}
        />
      )}

      {/* MODAL DE SUCCÈS */}
      {savedMatchSummary && (
        <MatchSuccessModal
          match={savedMatchSummary}
          onClose={() => setSavedMatchSummary(null)}
          onGoToStats={() => {
            setSavedMatchSummary(null);
            onNavigateToStats();
          }}
          onShare={() => setShareSavedMatch(savedMatchSummary)}
        />
      )}

      {shareSavedMatch && (
        <ShareMatchModal
          match={shareSavedMatch}
          player={activePlayer}
          onClose={() => setShareSavedMatch(null)}
        />
      )}

      {/* MODAL GESTION DES SAISONS */}
      {showSeasonManager && (
        <SeasonManagerModal onClose={() => setShowSeasonManager(false)} />
      )}
    </div>
  );
}
