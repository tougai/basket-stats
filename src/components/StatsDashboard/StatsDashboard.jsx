import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { MatchDetailModal } from './MatchDetailModal';
import { EditMatchModal } from './EditMatchModal';
import { ShareMatchModal } from '../Common/ShareMatchModal';
import { SeasonManagerModal } from '../Common/SeasonManagerModal';
import { shareOrDownloadBackup } from '../../utils/storageUtils';
import {
  calculatePoints,
  calculateQuickScore,
  calculateFibaEvaluation,
  calculateMatchShootingStats,
  getMatchPlayStatus,
  getShootingColorClasses,
  getCategory,
  parseResult
} from '../../utils/formulas';
import { Download, Trash2, Target, Pencil, Settings, ChevronRight, Share2, ShieldAlert } from 'lucide-react';

export function StatsDashboard({ onNavigateToProgression }) {
  const {
    activePlayer,
    activePlayerMatches,
    activePlayerWorkouts,
    deleteMatch,
    players,
    matches,
    workouts,
    seasons,
    addSeason,
    backupMeta,
    markBackupCompleted
  } = useApp();

  const availableSeasons = Array.from(
    new Set([...(seasons || []), ...activePlayerMatches.map(m => m.season).filter(Boolean)])
  ).sort().reverse();

  if (availableSeasons.length === 0) {
    availableSeasons.push('2026-2027');
  }

  const [selectedSeason, setSelectedSeason] = useState(availableSeasons[0] || '2026-2027');
  const [selectedType, setSelectedType] = useState('ALL');
  const [inspectMatch, setInspectMatch] = useState(null);
  const [editingMatch, setEditingMatch] = useState(null);
  const [sharingMatch, setSharingMatch] = useState(null);
  const [isAddingSeason, setIsAddingSeason] = useState(false);
  const [newSeasonInput, setNewSeasonInput] = useState('');
  const [showSeasonManager, setShowSeasonManager] = useState(false);

  // Types disponibles pour la saison sélectionnée
  const seasonOnlyMatches = activePlayerMatches.filter(
    m => selectedSeason === 'ALL' || m.season === selectedSeason
  );
  const availableTypes = Array.from(new Set(seasonOnlyMatches.map(m => m.type).filter(Boolean)));

  // Filtrer les matchs selon la saison et le type
  const filteredMatches = seasonOnlyMatches.filter(m => {
    return selectedType === 'ALL' || m.type === selectedType;
  });

  const parseMatchDate = (dateStr) => {
    if (!dateStr || typeof dateStr !== 'string') return 0;
    const trimmed = dateStr.trim();
    if (trimmed.includes('/')) {
      const parts = trimmed.split('/');
      if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const year = parseInt(parts[2], 10);
        const d = new Date(year, month, day);
        if (!isNaN(d.getTime())) return d.getTime();
      }
    }
    if (trimmed.includes('-')) {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) return d.getTime();
    }
    return 0;
  };

  const sortedMatches = [...filteredMatches].sort((a, b) => {
    const timeA = parseMatchDate(a.date);
    const timeB = parseMatchDate(b.date);
    if (timeA !== timeB) return timeB - timeA;
    return (b.id || '').localeCompare(a.id || '');
  });

  // Matchs joués (inclut ceux en attente du temps de jeu officiel) vs absents
  const playedMatches = filteredMatches.filter(m => getMatchPlayStatus(m) !== 'absent');
  const matchCount = playedMatches.length;

  let totalPts = 0;
  let totalQuickScore = 0;
  let totalFiba = 0;
  let fibaMatchCount = 0;
  let totalMinutes = 0;
  let timedMatchCount = 0;
  let pendingMinutesCount = 0;
  let wins = 0;
  let losses = 0;

  // Agrégats d'adresse pour les matchs avec tirs suivis
  let trackedMatchCount = 0;
  let agg2Made = 0;
  let agg2Att = 0;
  let agg3Made = 0;
  let agg3Att = 0;
  let aggFtMade = 0;
  let aggFtAtt = 0;

  playedMatches.forEach(m => {
    const status = getMatchPlayStatus(m);
    const pts = (m.points !== undefined && m.points !== null)
      ? (parseInt(m.points, 10) || 0)
      : calculatePoints(m.pts2Made, m.pts3Made, m.ftMade);
    const qs = calculateQuickScore({ ...m, points: pts });
    const fiba = calculateFibaEvaluation({ ...m, points: pts });
    totalPts += pts;
    totalQuickScore += qs;
    if (fiba !== null) {
      totalFiba += fiba;
      fibaMatchCount += 1;
    }

    const min = parseInt(m.minutes, 10) || 0;
    if (min > 0) {
      totalMinutes += min;
      timedMatchCount += 1;
    } else if (status === 'pending_minutes') {
      pendingMinutesCount += 1;
    }

    const parsed = parseResult(m.result);
    if (parsed.isWin === true) wins++;
    if (parsed.isWin === false) losses++;

    const sh = calculateMatchShootingStats(m);
    if (sh.tracked) {
      trackedMatchCount += 1;
      agg2Made += sh.pts2Made;
      agg2Att += sh.pts2Att;
      agg3Made += sh.pts3Made;
      agg3Att += sh.pts3Att;
      aggFtMade += sh.ftMade;
      aggFtAtt += sh.ftAtt;
    }
  });

  const avgPts = matchCount > 0 ? (totalPts / matchCount).toFixed(1) : '0';
  const avgQS = matchCount > 0 ? (totalQuickScore / matchCount).toFixed(1) : '0';
  const avgFiba = fibaMatchCount > 0 ? (totalFiba / fibaMatchCount).toFixed(1) : null;
  const avgMin = timedMatchCount > 0 ? (totalMinutes / timedMatchCount).toFixed(1) : '0';
  const winRate = (wins + losses) > 0 ? Math.round((wins / (wins + losses)) * 100) : 0;

  const aggFgMade = agg2Made + agg3Made;
  const aggFgAtt = agg2Att + agg3Att;
  const seasonFgPct = aggFgAtt > 0 ? Number(((aggFgMade / aggFgAtt) * 100).toFixed(1)) : null;
  const seasonEfgPct = aggFgAtt > 0 ? Number((((aggFgMade + 0.5 * agg3Made) / aggFgAtt) * 100).toFixed(1)) : null;
  const season2Pct = agg2Att > 0 ? Number(((agg2Made / agg2Att) * 100).toFixed(1)) : null;
  const season3Pct = agg3Att > 0 ? Number(((agg3Made / agg3Att) * 100).toFixed(1)) : null;
  const seasonFtPct = aggFtAtt > 0 ? Number(((aggFtMade / aggFtAtt) * 100).toFixed(1)) : null;

  // Adresse moyenne aux shoots d'entraînement
  let totalShotsMade = 0;
  let totalShotsAttempted = 0;
  activePlayerWorkouts.forEach(w => {
    totalShotsMade += (w.made || 0);
    totalShotsAttempted += (w.total || 0);
  });
  const workoutAccuracy = totalShotsAttempted > 0
    ? (Math.round((totalShotsMade / totalShotsAttempted) * 1000) / 10).toFixed(1)
    : '0';

  const handleExcelExport = async () => {
    const { exportMatchesToExcel } = await import('../../utils/exportExcel');
    exportMatchesToExcel(activePlayer, activePlayerMatches, activePlayerWorkouts);
  };

  const handleQuickBackup = async () => {
    const res = await shareOrDownloadBackup({ players, matches, workouts, seasons });
    if (!res?.cancelled) {
      markBackupCompleted();
    }
  };

  return (
    <div className="space-y-4 pb-24 max-w-md mx-auto select-none">
      {/* Bannière discrète de sauvegarde si >= 3 ajouts/modifs non exportés */}
      {(backupMeta?.changesSinceBackup || 0) >= 3 && (
        <div className="bg-amber-500/15 border border-amber-500/40 rounded-2xl p-2.5 px-3.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-200 min-w-0">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate font-semibold">
              {backupMeta.changesSinceBackup} modif(s) non sauvegardée(s)
            </span>
          </div>
          <button
            type="button"
            onClick={handleQuickBackup}
            className="px-2.5 py-1 bg-amber-500 text-slate-950 font-black rounded-xl text-[11px] shrink-0 active:scale-95"
          >
            💾 Sauvegarder
          </button>
        </div>
      )}

      {/* 1. SÉLECTEUR DE SAISON, TYPE & EXPORT */}
      <div className="bg-slate-850/80 border border-slate-750 p-3.5 rounded-3xl shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center font-mono font-bold text-white text-xs overflow-hidden shrink-0 shadow-sm">
              {activePlayer.photoUrl ? (
                <img src={activePlayer.photoUrl} alt={activePlayer.name} className="w-full h-full object-cover" />
              ) : (
                activePlayer.name?.[0]?.toUpperCase() || 'J'
              )}
            </div>
            <div>
              <div className="text-xs font-black text-white leading-tight">
                Bilan {activePlayer.name}
              </div>
              <div className="text-[10px] text-slate-400 font-medium">
                #{activePlayer.jerseyNumber || '?'} • {activePlayer.team || 'U15'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExcelExport}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-95 text-white text-xs font-extrabold rounded-xl shadow-md shadow-emerald-600/20 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel (.xlsx)</span>
          </button>
        </div>

        {/* Pilules de saisons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {availableSeasons.map(s => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSelectedSeason(s);
                setSelectedType('ALL');
              }}
              className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                selectedSeason === s
                  ? 'bg-orange-500 text-white shadow-md'
                  : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              {s}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setSelectedSeason('ALL');
              setSelectedType('ALL');
            }}
            className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
              selectedSeason === 'ALL'
                ? 'bg-orange-500 text-white shadow-md'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Toutes
          </button>

          <button
            type="button"
            onClick={() => setIsAddingSeason(true)}
            className="px-2.5 py-1.5 rounded-xl font-bold bg-slate-800 hover:bg-slate-700 text-orange-400 border border-slate-700 flex items-center gap-1 whitespace-nowrap active:scale-95 transition"
            title="Créer une nouvelle saison"
          >
            <span>+</span>
            <span>Saison</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSeasonManager(true)}
            className="p-1.5 px-2 rounded-xl font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-orange-400 border border-slate-700 flex items-center justify-center whitespace-nowrap active:scale-95 transition"
            title="Gérer les saisons"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Filtre rapide par type de match */}
        {availableTypes.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setSelectedType('ALL')}
              className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap border transition ${
                selectedType === 'ALL'
                  ? 'bg-slate-700 text-white border-slate-600'
                  : 'bg-slate-900/70 text-slate-400 border-slate-800'
              }`}
            >
              Tous formats
            </button>
            {availableTypes.map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedType(t)}
                className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap border transition ${
                  selectedType === t
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-slate-900/70 text-slate-400 border-slate-800'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}

        {isAddingSeason && (
          <div className="flex items-center gap-2 p-2.5 bg-slate-900 rounded-2xl border border-orange-500/40 animate-in fade-in duration-150">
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
                  setSelectedSeason(newSeasonInput.trim());
                  setNewSeasonInput('');
                  setIsAddingSeason(false);
                }
              }}
              className="px-3 py-1 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-extrabold rounded-lg shadow-sm"
            >
              Créer
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAddingSeason(false);
                setNewSeasonInput('');
              }}
              className="text-xs text-slate-400 hover:text-white px-1.5"
            >
              Annuler
            </button>
          </div>
        )}
      </div>

      {/* 2. GRILLE KPI MOYENNES DE SAISON */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-slate-850/80 border border-slate-750 p-3.5 rounded-3xl">
          <div className="text-[10px] font-bold uppercase text-orange-400 tracking-wider">
            Moyenne Points / m
          </div>
          <div className="text-3xl font-black font-mono text-white mt-1">
            {avgPts} <span className="text-xs font-normal text-slate-400">pts</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Total : {totalPts} pts ({matchCount} matchs)
          </div>
        </div>

        <div className="bg-slate-850/90 border border-emerald-500/35 p-3.5 rounded-3xl">
          <div className="text-[10px] font-bold uppercase text-emerald-400 tracking-wider">
            Éval FIBA Moy.
          </div>
          <div className="text-3xl font-black font-mono text-emerald-300 mt-1">
            {avgFiba !== null ? avgFiba : '--'} <span className="text-xs font-normal text-emerald-400/80">FIBA</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {fibaMatchCount > 0
              ? `Sur ${fibaMatchCount} match${fibaMatchCount > 1 ? 's' : ''} suivi${fibaMatchCount > 1 ? 's' : ''}`
              : 'Suivre les tirs ratés'}
          </div>
        </div>

        <div className="bg-slate-850/80 border border-slate-750 p-3.5 rounded-3xl">
          <div className="text-[10px] font-bold uppercase text-cyan-400 tracking-wider">
            Quick Score Moyen
          </div>
          <div className="text-3xl font-black font-mono text-cyan-300 mt-1">
            {avgQS} <span className="text-xs font-normal text-slate-400">QS</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Temps moyen : {avgMin} min/m
            {pendingMinutesCount > 0 ? ` • ${pendingMinutesCount} à saisir` : ''}
          </div>
        </div>

        <div className="bg-slate-850/80 border border-slate-750 p-3.5 rounded-3xl">
          <div className="text-[10px] font-bold uppercase text-emerald-400 tracking-wider">
            Victoires équipe
          </div>
          <div className="text-3xl font-black font-mono text-emerald-300 mt-1">
            {winRate}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {wins} victoires • {losses} défaites
          </div>
        </div>
      </div>

      {/* Bandeau compact Adresse Shoots (Entraînements) */}
      <div className="bg-slate-850/80 border border-slate-750 px-4 py-3 rounded-2xl flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase text-purple-400 tracking-wider">
              Adresse Shoots (Entraînements)
            </div>
            <div className="text-[11px] text-slate-400">
              {totalShotsMade}/{totalShotsAttempted} tirs rentrés
            </div>
          </div>
        </div>
        <div className="text-xl font-black font-mono text-purple-300">
          {workoutAccuracy}%
        </div>
      </div>

      {/* 2B. SPLITS D'ADRESSE EN MATCH (SI DES TIRS ONT ÉTÉ SUIVIS) */}
      {trackedMatchCount > 0 && (
        <div className="bg-slate-850/90 border border-slate-750 p-4 rounded-3xl shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                🎯 Adresse en Match ({trackedMatchCount} match{trackedMatchCount > 1 ? 's' : ''})
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Calculée uniquement sur les matchs avec tirs manqués saisis
              </p>
            </div>
            {seasonEfgPct !== null && (
              <span className="text-[11px] font-mono font-black bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 px-2 py-0.5 rounded-lg">
                eFG {seasonEfgPct}%
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { label: 'Global FG', pct: seasonFgPct, made: aggFgMade, att: aggFgAtt, cat: 'FG' },
              { label: '2 Points', pct: season2Pct, made: agg2Made, att: agg2Att, cat: '2 Points' },
              { label: '3 Points', pct: season3Pct, made: agg3Made, att: agg3Att, cat: '3 Points' },
              { label: 'Lancers', pct: seasonFtPct, made: aggFtMade, att: aggFtAtt, cat: 'Lancers Francs' },
            ].map(item => {
              const styling = getShootingColorClasses(item.pct || 0, item.cat, item.att);
              return (
                <div key={item.label} className="bg-slate-900 border border-slate-800 rounded-2xl p-2">
                  <div className="text-[9px] font-bold uppercase text-slate-400">{item.label}</div>
                  <div className={`text-sm font-black font-mono mt-0.5 ${item.pct !== null ? styling.color : 'text-slate-500'}`}>
                    {item.pct !== null ? `${item.pct}%` : '--'}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500">
                    {item.made}/{item.att}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Raccourci vers les graphiques de progression */}
      {onNavigateToProgression && sortedMatches.length > 0 && (
        <button
          type="button"
          onClick={onNavigateToProgression}
          className="w-full p-3 bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-transparent border border-orange-500/30 rounded-2xl flex items-center justify-between group active:scale-98 transition shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500/20 border border-orange-500/40 text-orange-400 flex items-center justify-center font-bold text-base shadow-sm">
              📈
            </div>
            <div className="text-left">
              <div className="text-xs font-black text-white group-hover:text-orange-400 transition">
                Voir les graphiques de progression
              </div>
              <div className="text-[10px] text-slate-400">
                Courbes de points, % d'adresse & records de {activePlayer.name}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-orange-400 group-hover:translate-x-0.5 transition-transform" />
        </button>
      )}

      {/* 3. LISTE DES MATCHS */}
      <div className="bg-slate-850/80 border border-slate-750 p-4 rounded-3xl shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              Historique des Matchs
            </span>
            <span className="text-xs font-mono font-bold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
              {sortedMatches.length}
            </span>
          </div>

          <span className="text-[10px] text-slate-500 font-mono">
            Plus récents en haut ↓
          </span>
        </div>

        <div className="space-y-2.5">
          {sortedMatches.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">
              Aucun match enregistré pour cette sélection.
            </p>
          ) : (
            sortedMatches.map(m => {
              const status = getMatchPlayStatus(m);
              const pts = (m.points !== undefined && m.points !== null)
                ? (parseInt(m.points, 10) || 0)
                : calculatePoints(m.pts2Made, m.pts3Made, m.ftMade);
              const qs = calculateQuickScore({ ...m, points: pts });
              const fiba = calculateFibaEvaluation({ ...m, points: pts });
              const cat = getCategory(qs, m.minutes, m);
              const parsed = parseResult(m.result);
              const sh = calculateMatchShootingStats(m);

              return (
                <div
                  key={m.id}
                  onClick={() => setInspectMatch(m)}
                  className="bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 hover:border-slate-700 rounded-2xl p-3 cursor-pointer transition active:scale-98"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-bold text-white truncate max-w-[140px]">
                        {m.opponent || 'Adversaire inconnu'}
                      </span>
                      {m.result && (
                        <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                          parsed.isWin === true
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : parsed.isWin === false
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-slate-700/70 text-slate-300'
                        }`}>
                          {m.result}
                        </span>
                      )}
                      {m.matchDuration && m.matchDuration !== 40 && (
                        <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          {m.matchDuration}m
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full border shrink-0 ${cat.badgeClass}`}
                      title={cat.source ? `Barème ${cat.source}` : undefined}
                    >
                      {cat.emoji} {cat.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-300 pt-1 border-t border-slate-800/60">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-orange-400 font-extrabold font-mono">{pts} pts</span>
                      {fiba !== null && (
                        <span className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 px-1.5 py-0.2 rounded-md font-black font-mono text-[11px]">
                          {fiba} FIBA
                        </span>
                      )}
                      <span className="text-cyan-300 font-bold font-mono">{qs} QS</span>
                      {sh.tracked && sh.fgAtt > 0 && (
                        <span className="text-emerald-300 font-mono text-[11px]">
                          {sh.fgMade}/{sh.fgAtt} ({sh.fgPct}%)
                        </span>
                      )}
                      {(m.to || 0) > 0 && (
                        <span className="text-rose-300 font-mono text-[11px]">{m.to} TO</span>
                      )}
                      {status === 'pending_minutes' ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingMatch(m);
                          }}
                          className="text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 px-1.5 py-0.2 rounded-md"
                          title="Compléter le temps de jeu depuis la feuille"
                        >
                          ⏱️ Min ?
                        </button>
                      ) : status === 'played' ? (
                        <span className="text-slate-400 font-mono">{m.minutes} min</span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[10px] text-slate-500">{m.date}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSharingMatch(m);
                        }}
                        className="text-slate-500 hover:text-cyan-400 p-1 rounded-lg hover:bg-slate-800 transition"
                        title="Transmettre ce match (QR Code)"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingMatch(m);
                        }}
                        className="text-slate-500 hover:text-orange-400 p-1 rounded-lg hover:bg-slate-800 transition"
                        title="Modifier ce match"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Supprimer le match contre ${m.opponent} ?`)) {
                            deleteMatch(m.id);
                          }
                        }}
                        className="text-slate-600 hover:text-red-400 p-1 rounded-lg hover:bg-slate-800 transition"
                        title="Supprimer ce match"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 4. SAUVEGARDE GLOBALE JSON */}
      <div className="text-center pt-2">
        <button
          type="button"
          onClick={handleQuickBackup}
          className="text-xs text-slate-400 hover:text-orange-400 transition font-medium"
        >
          💾 Télécharger / Partager une sauvegarde complète (JSON)
        </button>
      </div>

      {inspectMatch && (
        <MatchDetailModal
          match={inspectMatch}
          player={activePlayer}
          onClose={() => setInspectMatch(null)}
          onEdit={(m) => {
            setInspectMatch(null);
            setEditingMatch(m);
          }}
          onShare={(m) => {
            setInspectMatch(null);
            setSharingMatch(m);
          }}
        />
      )}

      {editingMatch && (
        <EditMatchModal
          match={editingMatch}
          onClose={() => setEditingMatch(null)}
          onUpdated={(updated) => {
            if (inspectMatch && inspectMatch.id === updated.id) {
              setInspectMatch(updated);
            }
          }}
        />
      )}

      {sharingMatch && (
        <ShareMatchModal
          match={sharingMatch}
          player={activePlayer}
          onClose={() => setSharingMatch(null)}
        />
      )}

      {showSeasonManager && (
        <SeasonManagerModal onClose={() => setShowSeasonManager(false)} />
      )}
    </div>
  );
}
