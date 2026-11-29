import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  calculatePoints,
  calculateQuickScore,
  calculateEfficiency,
  calculateFibaEvaluation,
  calculateValeurAjoutee,
  calculateMatchShootingStats,
  hasTrackedShots,
  getMatchPlayStatus,
  resolveRebounds,
  getCategory,
  parseResult,
  formatMatchResult
} from '../../utils/formulas';
import { X, Save, Clock } from 'lucide-react';

export function EditMatchModal({ match, onClose, onUpdated }) {
  const { updateMatch, seasons } = useApp();

  const parseToIsoDate = (dStr) => {
    if (!dStr) return new Date().toISOString().slice(0, 10);
    if (dStr.includes('/')) {
      const parts = dStr.split('/');
      if (parts.length === 3) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
    }
    return dStr;
  };

  const parsedRes = match ? parseResult(match.result) : { teamScore: 0, opponentScore: 0 };
  const hasScoreInResult = Boolean(match?.result && (parsedRes.teamScore > 0 || parsedRes.opponentScore > 0));

  const [dateIso, setDateIso] = useState(() => (match ? parseToIsoDate(match.date) : ''));
  const [opponent, setOpponent] = useState(match?.opponent || '');
  const [season, setSeason] = useState(match?.season || '2026-2027');
  const [type, setType] = useState(match?.type || 'saison reg (dom)');
  const [matchDuration, setMatchDuration] = useState(match?.matchDuration || 40);

  const [didNotPlay, setDidNotPlay] = useState(Boolean(match?.didNotPlay));
  const [minutes, setMinutes] = useState(parseInt(match?.minutes, 10) || 0);

  // Bug C1 corrigé : lire parsedRes.opponentScore (et non oppScore inexistant)
  const [teamScore, setTeamScore] = useState(hasScoreInResult ? String(parsedRes.teamScore) : '');
  const [oppScore, setOppScore] = useState(hasScoreInResult ? String(parsedRes.opponentScore) : '');

  const [pts2Made, setPts2Made] = useState(parseInt(match?.pts2Made, 10) || 0);
  const [pts3Made, setPts3Made] = useState(parseInt(match?.pts3Made, 10) || 0);
  const [ftMade, setFtMade] = useState(parseInt(match?.ftMade, 10) || 0);

  const [shotsTracked, setShotsTracked] = useState(() => hasTrackedShots(match));
  const [pts2Missed, setPts2Missed] = useState(parseInt(match?.pts2Missed, 10) || 0);
  const [pts3Missed, setPts3Missed] = useState(parseInt(match?.pts3Missed, 10) || 0);
  const [ftMissed, setFtMissed] = useState(parseInt(match?.ftMissed, 10) || 0);

  const initialRebs = resolveRebounds(match);
  const [dreb, setDreb] = useState(initialRebs.dreb);
  const [oreb, setOreb] = useState(initialRebs.oreb);
  const reb = dreb + oreb;
  const [ast, setAst] = useState(parseInt(match?.ast, 10) || 0);
  const [stl, setStl] = useState(parseInt(match?.stl, 10) || 0);
  const [def, setDef] = useState(parseInt(match?.def, 10) || 0);
  const [to, setTo] = useState(parseInt(match?.to, 10) || 0);
  const [pf, setPf] = useState(parseInt(match?.pf, 10) || 0);
  const [notes, setNotes] = useState(match?.notes || '');

  if (!match) return null;

  const calculatedPts = calculatePoints(pts2Made, pts3Made, ftMade);
  const teamScoreNum = parseInt(teamScore, 10) || 0;
  const formattedResult = formatMatchResult(teamScore, oppScore);
  const calculatedResult = formattedResult || (match.result && !match.result.match(/^\d/) ? match.result : 'Score non renseigné');

  const previewMatch = {
    ...match,
    didNotPlay,
    minutes: didNotPlay ? 0 : minutes,
    points: calculatedPts,
    pts2Made,
    pts3Made,
    ftMade,
    shotsTracked,
    ...(shotsTracked ? { pts2Missed, pts3Missed, ftMissed } : {}),
    reb,
    dreb,
    oreb,
    ast,
    stl,
    def,
    to,
    pf,
    matchDuration
  };

  const playStatus = getMatchPlayStatus(previewMatch);
  const calculatedQS = calculateQuickScore(previewMatch);
  const calculatedEff = calculateEfficiency(previewMatch);
  const calculatedFibaEval = calculateFibaEvaluation(previewMatch);
  const calculatedVA = calculateValeurAjoutee(calculatedPts, teamScoreNum, previewMatch.minutes, matchDuration);
  const category = getCategory(calculatedQS, previewMatch.minutes, previewMatch);
  const shooting = calculateMatchShootingStats(previewMatch);

  const handleSave = () => {
    let dateFr = match.date;
    if (dateIso.includes('-')) {
      dateFr = dateIso.split('-').reverse().join('/');
    }

    const updatedData = {
      date: dateFr,
      opponent: opponent.trim() || 'Adversaire',
      season,
      type,
      matchDuration,
      didNotPlay,
      minutes: didNotPlay ? 0 : minutes,
      result: calculatedResult,
      points: calculatedPts,
      pts2Made,
      pts3Made,
      ftMade,
      shotsTracked,
      pts2Missed: shotsTracked ? pts2Missed : undefined,
      pts3Missed: shotsTracked ? pts3Missed : undefined,
      ftMissed: shotsTracked ? ftMissed : undefined,
      reb,
      dreb,
      oreb,
      ast,
      stl,
      def,
      to,
      pf,
      notes: notes.trim(),
      quickScore: calculatedQS,
      efficiency: calculatedEff,
      fibaEval: calculatedFibaEval,
      valeurAjoutee: calculatedVA
    };

    updateMatch(match.id, updatedData);
    if (onUpdated) {
      onUpdated({ ...match, ...updatedData });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150 modal-safe-overlay">
      <div className="bg-slate-900 border border-slate-750 w-full max-w-md rounded-3xl p-5 shadow-2xl flex flex-col max-h-[92vh] text-white">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3 shrink-0">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
              Modification après match
            </span>
            <h2 className="text-base font-black text-white">
              {opponent || 'Match'} • {match.date}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pr-1 space-y-4 text-xs">
          {/* 1. TEMPS DE JEU OFFICIEL */}
          <div className="bg-orange-500/10 border border-orange-500/30 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-black uppercase text-orange-300 tracking-wider flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-orange-400" />
                <span>Temps de Jeu Officiel (Minutes)</span>
              </label>
              <span className="text-[10px] text-slate-400 font-mono">
                {playStatus === 'pending_minutes' ? '⏱️ À saisir' : 'Feuille de marque'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={didNotPlay}
                onClick={() => setMinutes(m => Math.max(0, m - 1))}
                className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-750 active:scale-95 disabled:opacity-40 text-white font-bold flex items-center justify-center border border-slate-700 text-base"
              >
                -1
              </button>

              <div className="flex-1 text-center">
                <input
                  type="number"
                  min="0"
                  max="60"
                  disabled={didNotPlay}
                  value={didNotPlay ? 0 : minutes}
                  onChange={(e) => {
                    const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                    setMinutes(val);
                    if (val > 0) setDidNotPlay(false);
                  }}
                  className="w-full bg-slate-900 border-2 border-orange-500/50 focus:border-orange-500 disabled:opacity-40 rounded-xl py-2 text-2xl font-mono font-black text-center text-orange-400 outline-none"
                />
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  sur {matchDuration} min de match
                </span>
              </div>

              <button
                type="button"
                disabled={didNotPlay}
                onClick={() => {
                  setDidNotPlay(false);
                  setMinutes(m => m + 1);
                }}
                className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-750 active:scale-95 disabled:opacity-40 text-white font-bold flex items-center justify-center border border-slate-700 text-base"
              >
                +1
              </button>
            </div>

            {/* Option explicite Absent / Pas joué */}
            <label className="flex items-center justify-between pt-2 border-t border-orange-500/20 cursor-pointer">
              <span className="text-[11px] text-slate-300 font-semibold">
                Joueur absent / n'a pas joué ce match
              </span>
              <input
                type="checkbox"
                checked={didNotPlay}
                onChange={(e) => {
                  setDidNotPlay(e.target.checked);
                  if (e.target.checked) setMinutes(0);
                }}
                className="w-4 h-4 accent-orange-500 rounded"
              />
            </label>
          </div>

          {/* 2. CONTEXTE & SCORES */}
          <div className="bg-slate-850/80 border border-slate-800 rounded-2xl p-3.5 space-y-3">
            <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">
              Contexte & Score Final
            </span>

            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Adversaire :</label>
              <input
                type="text"
                value={opponent}
                onChange={(e) => setOpponent(e.target.value)}
                className="w-full bg-slate-900 border border-slate-750 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">Date :</label>
                <input
                  type="date"
                  value={dateIso}
                  onChange={(e) => setDateIso(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl px-2 py-2 text-xs font-semibold text-white outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-1">Saison :</label>
                <select
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl px-2 py-2 text-xs font-semibold text-white outline-none"
                >
                  {(seasons || [season]).map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">Format match :</label>
                <select
                  value={matchDuration}
                  onChange={(e) => setMatchDuration(parseInt(e.target.value, 10))}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl px-2 py-2 text-xs font-semibold text-white outline-none"
                >
                  <option value={40}>40 min (Standard)</option>
                  <option value={32}>32 min (Jeunes)</option>
                  <option value={20}>20 min (Tournoi)</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-1">Type de match :</label>
                <input
                  type="text"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl px-2 py-2 text-xs text-white outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
              <div>
                <span className="text-[10px] text-slate-400">Score Notre Équipe :</span>
                <input
                  type="number"
                  placeholder="0"
                  value={teamScore}
                  onChange={(e) => setTeamScore(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-750 rounded-lg px-2.5 py-1.5 text-sm font-mono font-bold text-white outline-none mt-0.5"
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-400">Score Adversaire :</span>
                <input
                  type="number"
                  placeholder="0"
                  value={oppScore}
                  onChange={(e) => setOppScore(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-750 rounded-lg px-2.5 py-1.5 text-sm font-mono font-bold text-white outline-none mt-0.5"
                />
              </div>
            </div>
          </div>

          {/* 3. STATISTIQUES INDIVIDUELLES & TIRS MANQUÉS */}
          <div className="bg-slate-850/80 border border-slate-800 rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                Points & Tirs ({calculatedPts} pts)
              </span>
              <span className="text-xs font-black font-mono text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-md">
                {calculatedPts} PTS
              </span>
            </div>

            {/* Paniers réussis */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <span className="text-[10px] font-bold text-amber-400 block mb-1">2PT Réussis</span>
                <input
                  type="number"
                  min="0"
                  value={pts2Made}
                  onChange={(e) => setPts2Made(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl py-2 text-base font-mono font-bold text-center text-white outline-none"
                />
                <span className="text-[9px] text-slate-500 block mt-0.5">{pts2Made * 2} pts</span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-purple-400 block mb-1">3PT Réussis</span>
                <input
                  type="number"
                  min="0"
                  value={pts3Made}
                  onChange={(e) => setPts3Made(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl py-2 text-base font-mono font-bold text-center text-white outline-none"
                />
                <span className="text-[9px] text-slate-500 block mt-0.5">{pts3Made * 3} pts</span>
              </div>

              <div>
                <span className="text-[10px] font-bold text-emerald-400 block mb-1">LF Réussis</span>
                <input
                  type="number"
                  min="0"
                  value={ftMade}
                  onChange={(e) => setFtMade(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl py-2 text-base font-mono font-bold text-center text-white outline-none"
                />
                <span className="text-[9px] text-slate-500 block mt-0.5">{ftMade} pt</span>
              </div>
            </div>

            {/* Interrupteur suivi des tirs ratés */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[11px] font-bold text-slate-300">
                  🎯 Suivi des paniers manqués (pour % d'adresse)
                </span>
                <input
                  type="checkbox"
                  checked={shotsTracked}
                  onChange={(e) => setShotsTracked(e.target.checked)}
                  className="w-4 h-4 accent-orange-500 rounded"
                />
              </label>

              {shotsTracked && (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <span className="text-[10px] font-bold text-rose-300 block mb-1">2PT Ratés</span>
                      <input
                        type="number"
                        min="0"
                        value={pts2Missed}
                        onChange={(e) => setPts2Missed(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full bg-slate-900 border border-rose-500/30 rounded-xl py-1.5 text-sm font-mono font-bold text-center text-rose-200 outline-none"
                      />
                      <span className="text-[9px] text-slate-400 block mt-0.5 font-mono">
                        {shooting.pts2Pct !== null ? `${shooting.pts2Pct}%` : '--'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-rose-300 block mb-1">3PT Ratés</span>
                      <input
                        type="number"
                        min="0"
                        value={pts3Missed}
                        onChange={(e) => setPts3Missed(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full bg-slate-900 border border-rose-500/30 rounded-xl py-1.5 text-sm font-mono font-bold text-center text-rose-200 outline-none"
                      />
                      <span className="text-[9px] text-slate-400 block mt-0.5 font-mono">
                        {shooting.pts3Pct !== null ? `${shooting.pts3Pct}%` : '--'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-rose-300 block mb-1">LF Ratés</span>
                      <input
                        type="number"
                        min="0"
                        value={ftMissed}
                        onChange={(e) => setFtMissed(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full bg-slate-900 border border-rose-500/30 rounded-xl py-1.5 text-sm font-mono font-bold text-center text-rose-200 outline-none"
                      />
                      <span className="text-[9px] text-slate-400 block mt-0.5 font-mono">
                        {shooting.ftPct !== null ? `${shooting.ftPct}%` : '--'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-around bg-slate-900/90 rounded-xl p-1.5 text-[10px] font-mono border border-slate-800">
                    <span>FG: <strong className="text-orange-400">{shooting.fgPct !== null ? `${shooting.fgPct}%` : '--'}</strong> ({shooting.fgMade}/{shooting.fgAtt})</span>
                    <span>eFG: <strong className="text-cyan-300">{shooting.efgPct !== null ? `${shooting.efgPct}%` : '--'}</strong></span>
                  </div>
                </div>
              )}
            </div>

            {/* Autres métriques */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                Rebonds, Passes, Défense & Pertes
              </span>
              <span className="text-[10px] font-mono font-bold text-teal-300">
                Total REB : {reb}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <span className="text-[10px] text-cyan-300 block mb-1">Passes (AST)</span>
                <input
                  type="number"
                  min="0"
                  value={ast}
                  onChange={(e) => setAst(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl py-1.5 text-sm font-mono font-bold text-center text-white outline-none"
                />
              </div>

              <div>
                <span className="text-[10px] text-blue-300 block mb-1">Interc. (STL)</span>
                <input
                  type="number"
                  min="0"
                  value={stl}
                  onChange={(e) => setStl(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl py-1.5 text-sm font-mono font-bold text-center text-white outline-none"
                />
              </div>

              <div>
                <span className="text-[10px] text-violet-300 block mb-1">Contres (DEF)</span>
                <input
                  type="number"
                  min="0"
                  value={def}
                  onChange={(e) => setDef(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl py-1.5 text-sm font-mono font-bold text-center text-white outline-none"
                />
              </div>

              <div>
                <span className="text-[10px] text-teal-300 block mb-1">Reb. Déf (DREB)</span>
                <input
                  type="number"
                  min="0"
                  value={dreb}
                  onChange={(e) => setDreb(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl py-1.5 text-sm font-mono font-bold text-center text-white outline-none"
                />
              </div>

              <div>
                <span className="text-[10px] text-emerald-300 block mb-1">Reb. Off (OREB)</span>
                <input
                  type="number"
                  min="0"
                  value={oreb}
                  onChange={(e) => setOreb(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full bg-slate-900 border border-slate-750 rounded-xl py-1.5 text-sm font-mono font-bold text-center text-white outline-none"
                />
              </div>

              <div>
                <span className="text-[10px] text-rose-300 block mb-1">Pertes (TO)</span>
                <input
                  type="number"
                  min="0"
                  value={to}
                  onChange={(e) => setTo(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full bg-slate-900 border border-rose-500/30 rounded-xl py-1.5 text-sm font-mono font-bold text-center text-rose-200 outline-none"
                />
              </div>

              <div className="col-span-3 flex items-center justify-between bg-slate-900/70 border border-slate-800 rounded-xl px-3 py-1.5">
                <span className="text-[10px] text-rose-300 font-bold">Fautes personnelles (PF / 5)</span>
                <input
                  type="number"
                  min="0"
                  max="5"
                  value={pf}
                  onChange={(e) => setPf(Math.min(5, Math.max(0, parseInt(e.target.value, 10) || 0)))}
                  className="w-16 bg-slate-850 border border-slate-750 rounded-lg py-1 text-sm font-mono font-bold text-center text-white outline-none"
                />
              </div>
            </div>
          </div>

          {/* Commentaires / Notes du match */}
          <div className="bg-slate-850/80 border border-slate-750 rounded-2xl p-3.5 space-y-1.5">
            <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">
              Commentaires & Faits Marquants (optionnel)
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Belle intensité, blessure genou Q3, consignes coach..."
              className="w-full bg-slate-900 border border-slate-750 focus:border-orange-500 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 outline-none resize-none transition"
            />
          </div>

          {/* 4. APERÇU EN DIRECT */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex items-center justify-around text-center">
            <div>
              <span className="text-[10px] text-emerald-400 font-bold block">
                {calculatedFibaEval !== null ? 'Éval FIBA' : 'Efficacité'}
              </span>
              <span className="text-base font-black font-mono text-emerald-300">
                {calculatedFibaEval !== null ? calculatedFibaEval : calculatedEff}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Quick Score</span>
              <span className="text-base font-black font-mono text-cyan-300">{calculatedQS}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Val. Ajoutée</span>
              <span className="text-base font-black font-mono text-amber-400">
                {playStatus === 'played' ? calculatedVA : '—'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Catégorie</span>
              <span className="text-xs font-black">{category.emoji} {category.label}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-slate-800 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold rounded-xl text-xs transition"
          >
            Annuler
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex-2 py-3 bg-gradient-to-r from-orange-500 to-amber-600 active:scale-98 text-white font-black uppercase tracking-wider rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-orange-500/20 transition"
          >
            <Save className="w-4 h-4" />
            <span>Enregistrer les modifications</span>
          </button>
        </div>
      </div>
    </div>
  );
}
