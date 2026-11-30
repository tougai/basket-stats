import React, { useState, useEffect } from 'react';
import {
  calculatePoints,
  calculateQuickScore,
  calculateFibaEvaluation,
  calculateMatchShootingStats,
  getCategory
} from '../../utils/formulas';
import {
  Play,
  Pause,
  RotateCcw,
  Settings,
  Save,
  ChevronLeft,
  Check,
  X
} from 'lucide-react';

export function LiveSingleScreen({
  matchData,
  onIncrement,
  onDecrement: _onDecrement,
  onUndo,
  canUndo,
  lastActionText,
  onOpenDetails,
  onSaveMatch,
  onTimerToggle,
  onAdjustMinutes,
  onUpdateField
}) {
  const [isCorrectionMode, setIsCorrectionMode] = useState(false);
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [teamScoreInput, setTeamScoreInput] = useState(matchData.teamScore || '');
  const [oppScoreInput, setOppScoreInput] = useState(matchData.oppScore || '');

  // Maintenir l'écran allumé pendant le suivi en direct (Screen WakeLock API)
  useEffect(() => {
    let wakeLock = null;
    const requestLock = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          wakeLock = await navigator.wakeLock.request('screen');
        }
      } catch {
        // Ignorer si non supporté sur l'appareil
      }
    };

    requestLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLock) {
        wakeLock.release().catch(() => {});
      }
    };
  }, []);

  const triggerHaptic = (intensity = 'normal') => {
    if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
      window.navigator.vibrate(intensity === 'heavy' ? 45 : intensity === 'light' ? 15 : 25);
    }
  };

  const handleKeyTap = (key, label, haptic = 'normal') => {
    triggerHaptic(haptic);

    if (isCorrectionMode) {
      onIncrement(key, `Correction (-1 ${label})`, -1);
      setIsCorrectionMode(false);
    } else {
      onIncrement(key, label, 1);
    }
  };

  const elapsedSeconds = matchData.elapsedSeconds ?? (matchData.timerSeconds || 0);
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  const formattedTimer = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const drebCount = matchData.dreb || 0;
  const orebCount = matchData.oreb || 0;
  const totalReb = drebCount + orebCount > 0 ? drebCount + orebCount : (matchData.reb || 0);
  const toCount = matchData.to || 0;

  const points = calculatePoints(matchData.pts2Made, matchData.pts3Made, matchData.ftMade);
  const teamScoreNum = parseInt(matchData.teamScore, 10) || 0;
  const oppScoreNum = parseInt(matchData.oppScore, 10) || 0;

  const fullMatch = {
    ...matchData,
    reb: totalReb,
    dreb: drebCount,
    oreb: orebCount,
    to: toCount,
    points,
    minutes: elapsedSeconds > 0 ? Math.max(1, Math.round(elapsedSeconds / 60)) : 0,
    shotsTracked: true
  };
  const quickScore = calculateQuickScore(fullMatch);
  const fibaEval = calculateFibaEvaluation(fullMatch);
  const shooting = calculateMatchShootingStats(fullMatch);
  const category = getCategory(quickScore, fullMatch.minutes, fullMatch);
  const isTimerRunning = Boolean(matchData.timerStartedAt || matchData.isTimerRunning);

  const handleSaveQuickScores = () => {
    if (onUpdateField) {
      onUpdateField('teamScore', teamScoreInput);
      onUpdateField('oppScore', oppScoreInput);
    }
    setShowScoreModal(false);
  };

  const renderSplitShotCard = ({
    shotTitle,
    madeKey,
    missedKey,
    madeLabel,
    missedLabel,
    madeCount,
    missedCount,
    attCount,
    pct,
    gradientClass,
    shadowClass
  }) => (
    <div
      className={`rounded-2xl flex flex-col overflow-hidden shadow-lg border border-white/15 ${shadowClass} ${
        isCorrectionMode ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-slate-900 saturate-75' : ''
      }`}
    >
      {/* ZONE HAUTE : PANIER RÉUSSI */}
      <button
        type="button"
        onClick={() => handleKeyTap(madeKey, madeLabel, 'heavy')}
        className={`flex-[1.2] bg-gradient-to-br ${gradientClass} active:brightness-110 active:scale-[0.98] text-white p-1.5 sm:p-2 flex flex-col items-center justify-between transition min-h-0`}
      >
        <div className="w-full flex items-center justify-between text-[11px] font-bold px-0.5">
          <span className="px-1.5 py-0.5 rounded-md bg-black/35 font-mono font-black text-[11px] text-white">
            {madeCount}/{attCount}
          </span>
          <span className="font-mono font-black text-white">
            {pct !== null ? `${pct}%` : '--%'}
          </span>
        </div>

        <div className="my-auto flex flex-col items-center justify-center">
          <span className="text-base sm:text-lg font-black tracking-tight leading-none">
            {shotTitle}
          </span>
          <span className="bg-black/30 px-2 py-0.5 rounded-full text-[11px] sm:text-xs font-black uppercase tracking-wide text-white mt-1">
            {isCorrectionMode ? '−1 RÉUSSI' : '✓ RÉUSSI'}
          </span>
        </div>
      </button>

      {/* ZONE BASSE : TIR MANQUÉ EN 1 CLIC (HAUT CONTRASTE) */}
      <button
        type="button"
        onClick={() => handleKeyTap(missedKey, missedLabel, 'light')}
        className="flex-1 bg-gradient-to-br from-rose-600 to-red-800 hover:from-rose-500 hover:to-red-700 active:brightness-110 active:scale-[0.98] border-t-2 border-slate-950 text-white px-1.5 py-1.5 flex flex-col items-center justify-center gap-0.5 transition min-h-[48px]"
        title={`Enregistrer 1 ${shotTitle} raté`}
      >
        <span className="text-[11px] sm:text-xs font-black tracking-tight leading-none">
          {isCorrectionMode ? `−1 ${shotTitle}` : `✕ ${shotTitle}`}
        </span>
        <div className="flex items-center justify-center gap-1">
          <span className="text-[11px] font-black uppercase tracking-wide text-rose-100">
            RATÉ
          </span>
          <span className="bg-black/40 border border-white/25 text-white font-mono font-black text-xs px-1.5 py-0.2 rounded-md">
            {missedCount}
          </span>
        </div>
      </button>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 w-full h-[100dvh] max-h-[100dvh] overflow-hidden bg-[#0B0F19] text-white flex flex-col justify-between p-2 sm:p-3 select-none safe-top safe-bottom">

      {/* 1. TOP BAR COMPACTE */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-1.5 px-2.5 shadow-lg flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onOpenDetails}
            className="p-1.5 bg-slate-800 hover:bg-slate-750 active:scale-95 rounded-xl text-slate-300 border border-slate-700 shrink-0"
            title="Revenir aux détails du match"
          >
            <ChevronLeft className="w-4 h-4 text-orange-400" />
          </button>

          <button
            type="button"
            onClick={() => {
              setTeamScoreInput(matchData.teamScore || '');
              setOppScoreInput(matchData.oppScore || '');
              setShowScoreModal(true);
            }}
            className="text-left min-w-0 max-w-[130px] sm:max-w-[190px] truncate group"
          >
            <div className="text-xs font-black text-white truncate group-hover:text-orange-400 transition">
              {matchData.opponent || 'Match Direct'}
            </div>
            <div className="text-[10px] font-mono text-slate-400 truncate flex items-center gap-1">
              {teamScoreNum > 0 || oppScoreNum > 0 ? (
                <span className="text-amber-400 font-bold">{teamScoreNum} - {oppScoreNum}</span>
              ) : (
                <span className="text-slate-500">Score --/-- ✎</span>
              )}
            </div>
          </button>
        </div>

        {/* Stats en direct */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 leading-none">
              <span className="text-xs font-black font-mono text-orange-400">
                {points} <span className="text-[9px] font-normal text-slate-400">pts</span>
              </span>
              {fibaEval !== null && (
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.5 rounded-md font-mono font-black text-[11px]">
                  {fibaEval} FIBA
                </span>
              )}
            </div>
            <div className="text-[10px] font-bold font-mono text-cyan-300 leading-none mt-1">
              {quickScore} <span className="text-[8px] font-normal text-slate-400">QS</span>
              {shooting.fgAtt > 0 && (
                <span className="text-[9px] text-emerald-300 ml-1">• {shooting.fgPct}% FG</span>
              )}
            </div>
          </div>

          <span
            className={`text-[10px] font-black px-1.5 py-0.5 rounded-lg border ${category.badgeClass}`}
            title={`Performance: ${category.label}`}
          >
            {category.emoji}
          </span>
        </div>
      </div>

      {/* 1B. BARRE DÉDIÉE TEMPS DE JEU EN DIRECT (HAUTE VISIBILITÉ) */}
      <div
        className={`rounded-2xl px-2.5 py-1.5 mt-1 flex items-center justify-between gap-2 shrink-0 border-2 transition ${
          isTimerRunning
            ? 'bg-emerald-500/20 border-emerald-400 shadow-md shadow-emerald-500/20'
            : 'bg-slate-900 border-amber-400/80 shadow-md shadow-amber-500/10'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onTimerToggle();
          }}
          className="flex-1 flex items-center gap-2.5 text-left active:scale-[0.98] transition min-w-0"
          title={isTimerRunning ? 'Mettre le temps de jeu en pause (sortie banc)' : 'Démarrer le temps de jeu (entrée sur le terrain)'}
        >
          <span
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider shrink-0 shadow-sm ${
              isTimerRunning
                ? 'bg-emerald-400 text-slate-950'
                : 'bg-amber-400 text-slate-950'
            }`}
          >
            {isTimerRunning ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{isTimerRunning ? 'En jeu' : 'Banc'}</span>
          </span>

          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-xl sm:text-2xl font-black font-mono tracking-wider text-white leading-none">
              {formattedTimer}
            </span>
            <span className={`text-[10px] font-bold uppercase tracking-wide truncate hidden xs:inline ${
              isTimerRunning ? 'text-emerald-300' : 'text-amber-300'
            }`}>
              {isTimerRunning ? '● Chrono actif' : 'Temps jeu'}
            </span>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              if (onAdjustMinutes) onAdjustMinutes(-1);
            }}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 active:scale-90 text-xs font-mono font-black text-white rounded-xl border border-slate-500 transition"
            title="Retirer 1 minute de jeu"
          >
            -1m
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              if (onAdjustMinutes) onAdjustMinutes(1);
            }}
            className="px-2.5 py-1.5 bg-amber-500/25 hover:bg-amber-500/35 active:scale-90 text-xs font-mono font-black text-amber-200 rounded-xl border border-amber-400/70 transition"
            title="Ajouter 1 minute de jeu"
          >
            +1m
          </button>
        </div>
      </div>

      {/* BANDEAU MODE CORRECTION */}
      {isCorrectionMode && (
        <div className="bg-rose-500/20 border border-rose-500/60 rounded-xl px-3 py-1 mt-1 flex items-center justify-between text-[11px] font-bold text-rose-300 animate-pulse shrink-0">
          <span>⚠️ CORRECTION : Touchez une touche ou "Raté" pour -1</span>
          <button
            type="button"
            onClick={() => setIsCorrectionMode(false)}
            className="text-[10px] bg-rose-500 text-white px-2 py-0.5 rounded-md uppercase font-black"
          >
            Annuler
          </button>
        </div>
      )}

      {/* 2. CORPS CENTRAL 4 LIGNES ZERO-SCROLL */}
      <div className="flex-1 flex flex-col justify-between py-1 gap-1.5 min-h-0">

        {/* LIGNE 1 : SCORING */}
        <div className="flex-[1.65] flex flex-col gap-1 min-h-0">
          <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 px-1 hidden [@media(min-height:760px)]:block">
            Scoring
          </div>
          <div className="grid grid-cols-3 gap-1.5 flex-1 min-h-0">
            {renderSplitShotCard({
              shotTitle: '2 PTS',
              madeKey: 'pts2Made',
              missedKey: 'pts2Missed',
              madeLabel: '2 pts réussi',
              missedLabel: '2 pts raté',
              madeCount: matchData.pts2Made || 0,
              missedCount: matchData.pts2Missed || 0,
              attCount: shooting.pts2Att,
              pct: shooting.pts2Pct,
              gradientClass: 'from-amber-500 to-orange-600',
              shadowClass: 'shadow-orange-500/20'
            })}

            {renderSplitShotCard({
              shotTitle: '3 PTS',
              madeKey: 'pts3Made',
              missedKey: 'pts3Missed',
              madeLabel: '3 pts réussi',
              missedLabel: '3 pts raté',
              madeCount: matchData.pts3Made || 0,
              missedCount: matchData.pts3Missed || 0,
              attCount: shooting.pts3Att,
              pct: shooting.pts3Pct,
              gradientClass: 'from-purple-500 to-indigo-600',
              shadowClass: 'shadow-purple-500/20'
            })}

            {renderSplitShotCard({
              shotTitle: '1 PT (LF)',
              madeKey: 'ftMade',
              missedKey: 'ftMissed',
              madeLabel: '1 pt (LF) réussi',
              missedLabel: '1 pt (LF) raté',
              madeCount: matchData.ftMade || 0,
              missedCount: matchData.ftMissed || 0,
              attCount: shooting.ftAtt,
              pct: shooting.ftPct,
              gradientClass: 'from-emerald-500 to-teal-600',
              shadowClass: 'shadow-emerald-500/20'
            })}
          </div>
        </div>

        {/* LIGNE 2 : IMPACT POSITIF (AST, STL, DEF) */}
        <div className="flex-[0.95] flex flex-col gap-1 min-h-0">
          <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 px-1 hidden [@media(min-height:760px)]:block">
            Impact Positif
          </div>
          <div className="grid grid-cols-3 gap-1.5 flex-1 min-h-0">
            <button
              type="button"
              onClick={() => handleKeyTap('ast', '+1 AST')}
              className={`bg-gradient-to-br from-cyan-600 to-blue-700 active:scale-95 text-white rounded-2xl p-1.5 sm:p-2 flex flex-col items-center justify-between shadow-md shadow-cyan-600/15 transition ${
                isCorrectionMode ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-slate-900 saturate-50' : ''
              }`}
            >
              <div className="w-full flex items-center justify-between text-[10px] font-bold opacity-90 px-0.5">
                <span>PASSE</span>
                <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-black/30 flex items-center justify-center font-mono font-black text-xs text-cyan-200">
                  {matchData.ast || 0}
                </span>
              </div>
              <span className="text-xl sm:text-2xl font-black font-mono tracking-tight my-auto leading-none">
                {isCorrectionMode ? '-AST' : 'AST'}
              </span>
              <div className="text-[10px] font-bold text-cyan-200 opacity-90">
                +{(matchData.ast || 0) * 2} QS
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleKeyTap('stl', '+1 STL')}
              className={`bg-gradient-to-br from-blue-600 to-indigo-700 active:scale-95 text-white rounded-2xl p-1.5 sm:p-2 flex flex-col items-center justify-between shadow-md shadow-blue-600/15 transition ${
                isCorrectionMode ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-slate-900 saturate-50' : ''
              }`}
            >
              <div className="w-full flex items-center justify-between text-[10px] font-bold opacity-90 px-0.5">
                <span>INTERC.</span>
                <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-black/30 flex items-center justify-center font-mono font-black text-xs text-blue-200">
                  {matchData.stl || 0}
                </span>
              </div>
              <span className="text-xl sm:text-2xl font-black font-mono tracking-tight my-auto leading-none">
                {isCorrectionMode ? '-STL' : 'STL'}
              </span>
              <div className="text-[10px] font-bold text-blue-200 opacity-90">
                +{(matchData.stl || 0) * 2} QS
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleKeyTap('def', '+1 DEF')}
              className={`bg-gradient-to-br from-violet-600 to-purple-800 active:scale-95 text-white rounded-2xl p-1.5 sm:p-2 flex flex-col items-center justify-between shadow-md shadow-violet-600/15 transition ${
                isCorrectionMode ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-slate-900 saturate-50' : ''
              }`}
            >
              <div className="w-full flex items-center justify-between text-[10px] font-bold opacity-90 px-0.5">
                <span>CONTRE</span>
                <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-black/30 flex items-center justify-center font-mono font-black text-xs text-violet-200">
                  {matchData.def || 0}
                </span>
              </div>
              <span className="text-xl sm:text-2xl font-black font-mono tracking-tight my-auto leading-none">
                {isCorrectionMode ? '-DEF' : 'DEF'}
              </span>
              <div className="text-[10px] font-bold text-violet-200 opacity-90">
                +{(matchData.def || 0) * 2} QS
              </div>
            </button>
          </div>
        </div>

        {/* LIGNE 3 : REBONDS DIFFÉRENCIÉS (DREB & OREB) */}
        <div className="flex-[0.82] flex flex-col gap-1 min-h-0">
          <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 px-1 hidden [@media(min-height:760px)]:block">
            Rebonds
          </div>
          <div className="grid grid-cols-2 gap-1.5 flex-1 min-h-0">
            <button
              type="button"
              onClick={() => handleKeyTap('dreb', '+1 DREB')}
              className={`bg-gradient-to-br from-teal-600 to-emerald-700 active:scale-95 text-white rounded-2xl p-1.5 sm:p-2 flex flex-col items-center justify-between shadow-md shadow-teal-600/15 transition ${
                isCorrectionMode ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-slate-900 saturate-50' : ''
              }`}
            >
              <div className="w-full flex items-center justify-between text-[10px] font-bold opacity-90 px-1">
                <span>REB. DÉFENSIF</span>
                <span className="w-6 h-6 rounded-lg bg-black/30 flex items-center justify-center font-mono font-black text-xs text-teal-200">
                  {drebCount}
                </span>
              </div>
              <span className="text-xl sm:text-2xl font-black font-mono tracking-tight my-auto leading-none">
                {isCorrectionMode ? '-1 DREB' : '+1 DREB'}
              </span>
              <div className="text-[10px] font-medium opacity-85">
                Défense (Tot: {totalReb})
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleKeyTap('oreb', '+1 OREB')}
              className={`bg-gradient-to-br from-emerald-500 to-teal-500 active:scale-95 text-white rounded-2xl p-1.5 sm:p-2 flex flex-col items-center justify-between shadow-md shadow-emerald-500/15 transition ${
                isCorrectionMode ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-slate-900 saturate-50' : ''
              }`}
            >
              <div className="w-full flex items-center justify-between text-[10px] font-bold opacity-90 px-1">
                <span>REB. OFFENSIF</span>
                <span className="w-6 h-6 rounded-lg bg-black/30 flex items-center justify-center font-mono font-black text-xs text-emerald-100">
                  {orebCount}
                </span>
              </div>
              <span className="text-xl sm:text-2xl font-black font-mono tracking-tight my-auto leading-none">
                {isCorrectionMode ? '-1 OREB' : '+1 OREB'}
              </span>
              <div className="text-[10px] font-medium opacity-90">
                Attaque (Tot: {totalReb})
              </div>
            </button>
          </div>
        </div>

        {/* LIGNE 4 : PERTES & FAUTES (TO & PF) */}
        <div className="flex-[0.82] flex flex-col gap-1 min-h-0">
          <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 px-1 hidden [@media(min-height:760px)]:block">
            Pertes & Fautes
          </div>
          <div className="grid grid-cols-2 gap-1.5 flex-1 min-h-0">
            <button
              type="button"
              onClick={() => handleKeyTap('to', '+1 TO', 'light')}
              className={`bg-gradient-to-br from-rose-600 to-red-800 active:scale-95 text-white rounded-2xl p-1.5 sm:p-2 flex flex-col items-center justify-between shadow-md shadow-rose-600/20 transition ${
                isCorrectionMode ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-slate-900 saturate-50' : ''
              }`}
            >
              <div className="w-full flex items-center justify-between text-[10px] font-bold opacity-95 px-1">
                <span>BALLE PERDUE</span>
                <span className="w-6 h-6 rounded-lg bg-black/35 flex items-center justify-center font-mono font-black text-xs text-rose-200">
                  {toCount}
                </span>
              </div>
              <span className="text-xl sm:text-2xl font-black font-mono tracking-tight my-auto leading-none">
                {isCorrectionMode ? '-1 TO' : '+1 TO'}
              </span>
              <div className="text-[10px] font-bold text-rose-200 opacity-90">
                {toCount > 0 ? `-${toCount * 2} QS` : 'Perte de balle (-2 QS)'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleKeyTap('pf', '+1 Faute')}
              disabled={!isCorrectionMode && matchData.pf >= 5}
              className={`rounded-2xl p-1.5 sm:p-2 flex flex-col items-center justify-between shadow-md transition ${
                matchData.pf >= 5 && !isCorrectionMode
                  ? 'bg-rose-950 border border-rose-500 text-rose-300 opacity-60'
                  : matchData.pf === 4 && !isCorrectionMode
                  ? 'bg-gradient-to-br from-red-600 to-rose-700 text-white animate-pulse shadow-red-500/30'
                  : 'bg-gradient-to-br from-slate-750 to-slate-800 border border-rose-500/20 text-slate-200 hover:bg-slate-700'
              } ${isCorrectionMode ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-slate-900' : ''}`}
            >
              <div className="w-full flex items-center justify-between text-[10px] font-bold opacity-90 px-1">
                <span className={matchData.pf >= 4 ? 'text-rose-200 font-black' : ''}>FAUTES</span>
                <span className={`px-1.5 py-0.5 rounded-lg flex items-center justify-center font-mono font-black text-xs ${
                  matchData.pf >= 4 ? 'bg-black text-rose-400 font-extrabold' : 'bg-rose-500/20 text-rose-200 border border-rose-500/30'
                }`}>
                  {matchData.pf || 0}/5
                </span>
              </div>

              <span className="text-xl sm:text-2xl font-black font-mono tracking-tight my-auto leading-none">
                {isCorrectionMode ? '-1 FAUTE' : '+1 FAUTE'}
              </span>

              <div className="text-[10px] font-bold">
                {matchData.pf >= 5
                  ? '🔴 SORTIE (5 Fautes)'
                  : matchData.pf === 4
                  ? '⚠️ Attention 4 fautes !'
                  : `${5 - (matchData.pf || 0)} restante${5 - (matchData.pf || 0) > 1 ? 's' : ''}`}
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* 3. BARRE BASSE COMPACTE */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-1.5 px-2 flex items-center justify-between gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-slate-800 hover:bg-slate-750 active:scale-95 disabled:opacity-30 text-slate-300 rounded-xl text-xs font-bold border border-slate-700 transition shrink-0"
          title={lastActionText ? `Annuler : ${lastActionText}` : 'Annuler la dernière action'}
        >
          <RotateCcw className="w-3.5 h-3.5 text-orange-400 shrink-0" />
          <span className="inline">Annuler</span>
          {canUndo && lastActionText && (
            <span className="hidden sm:inline text-[10px] text-orange-300 font-normal truncate max-w-[80px]">
              ({lastActionText})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsCorrectionMode(prev => !prev)}
          className={`flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold border transition active:scale-95 ${
            isCorrectionMode
              ? 'bg-rose-500 text-white border-rose-400 shadow-sm shadow-rose-500/30'
              : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
          }`}
          title="Activer le mode soustraction pour corriger une erreur"
        >
          <span className="font-mono font-black text-sm">{isCorrectionMode ? '−' : '+/−'}</span>
          <span className="text-[11px] inline">{isCorrectionMode ? 'Correction' : 'Corriger'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTeamScoreInput(matchData.teamScore || '');
            setOppScoreInput(matchData.oppScore || '');
            setShowScoreModal(true);
          }}
          className="flex items-center gap-1 px-2.5 py-2 bg-slate-800 hover:bg-slate-750 active:scale-95 text-slate-300 rounded-xl text-xs font-bold border border-slate-700 shrink-0"
          title="Modifier le score du match"
        >
          <Settings className="w-3.5 h-3.5 text-slate-400" />
          <span className="inline">Score</span>
        </button>

        <button
          type="button"
          onClick={onSaveMatch}
          className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-orange-500 to-amber-600 active:scale-95 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-orange-500/25 transition shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Terminer</span>
        </button>
      </div>

      {/* MODAL RAPIDE DE SCORE */}
      {showScoreModal && (
        <div className="fixed inset-0 z-60 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-750 rounded-3xl p-5 w-full max-w-xs shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-sm font-black uppercase tracking-wider text-white">
                Score du Match
              </span>
              <button
                type="button"
                onClick={() => setShowScoreModal(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div>
                <span className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Notre Équipe
                </span>
                <input
                  type="number"
                  pattern="[0-9]*"
                  value={teamScoreInput}
                  onChange={(e) => setTeamScoreInput(e.target.value)}
                  placeholder="0"
                  className="w-full bg-slate-800 border-2 border-slate-700 focus:border-orange-500 rounded-xl py-2.5 text-xl font-mono font-black text-center text-white outline-none"
                />
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Adversaire
                </span>
                <input
                  type="number"
                  pattern="[0-9]*"
                  value={oppScoreInput}
                  onChange={(e) => setOppScoreInput(e.target.value)}
                  placeholder="0"
                  className="w-full bg-slate-800 border-2 border-slate-700 focus:border-orange-500 rounded-xl py-2.5 text-xl font-mono font-black text-center text-white outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveQuickScores}
              className="w-full py-3 bg-orange-500 active:scale-98 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg shadow-orange-500/20"
            >
              <Check className="w-4 h-4" />
              <span>Valider le score</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
