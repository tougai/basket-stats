import React, { useState } from 'react';
import {
  calculatePoints,
  calculateMatchShootingStats,
  calculateFibaEvaluation,
  calculateQuickScore,
  resolveRebounds,
  formatMatchResult,
  parseResult
} from '../../utils/formulas';
import {
  Trophy,
  MessageSquare,
  CheckCircle2,
  ArrowLeft,
  X
} from 'lucide-react';

const QUICK_TAGS = [
  '🔥 Super adresse',
  '🛡️ Grosse défense',
  '🩹 Blessure',
  '⚠️ Fautes rapides',
  '⏱️ Temps à vérifier',
  '💪 Gros combat'
];

export function EndMatchModal({
  matchData,
  activePlayer,
  elapsedSeconds = 0,
  onConfirmSave,
  onClose
}) {
  const [teamScore, setTeamScore] = useState(
    matchData.teamScore !== undefined && matchData.teamScore !== null ? String(matchData.teamScore) : ''
  );
  const [oppScore, setOppScore] = useState(
    matchData.oppScore !== undefined && matchData.oppScore !== null ? String(matchData.oppScore) : ''
  );
  const [notes, setNotes] = useState(matchData.notes || '');

  const matchDur = matchData.matchDuration || 40;
  const initialMin = elapsedSeconds > 0 ? Math.max(1, Math.round(elapsedSeconds / 60)) : (matchData.minutes || 0);
  const [minutes, setMinutes] = useState(Math.min(initialMin, matchDur));

  // Calculs dérivés pour le joueur
  const calculatedPts = calculatePoints(matchData.pts2Made, matchData.pts3Made, matchData.ftMade);
  const shooting = calculateMatchShootingStats(matchData);
  const { reb, dreb, oreb } = resolveRebounds(matchData);
  const previewMatch = {
    ...matchData,
    points: calculatedPts,
    reb,
    dreb,
    oreb,
    shotsTracked: true,
    minutes
  };
  const fibaEval = calculateFibaEvaluation(previewMatch);
  const quickScore = calculateQuickScore(previewMatch);

  // Analyse en direct du score
  const teamScoreNum = parseInt(teamScore, 10);
  const oppScoreNum = parseInt(oppScore, 10);
  const hasScores = !isNaN(teamScoreNum) && !isNaN(oppScoreNum) && (teamScore !== '' || oppScore !== '');
  const formattedResult = formatMatchResult(teamScore, oppScore);
  const parsedRes = parseResult(formattedResult);

  const addScore = (team, amount) => {
    if (team === 'team') {
      const current = parseInt(teamScore, 10) || 0;
      setTeamScore(String(Math.max(0, current + amount)));
    } else {
      const current = parseInt(oppScore, 10) || 0;
      setOppScore(String(Math.max(0, current + amount)));
    }
  };

  const handleAddTag = (tag) => {
    if (!notes.trim()) {
      setNotes(tag);
    } else if (!notes.includes(tag)) {
      setNotes(`${notes.trim()} • ${tag}`);
    }
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    onConfirmSave({
      teamScore: teamScore.trim(),
      oppScore: oppScore.trim(),
      notes: notes.trim(),
      minutes: Math.min(Math.max(0, parseInt(minutes, 10) || 0), matchDur)
    });
  };

  const oppName = matchData.opponent?.trim() || 'Adversaire';
  const displayDate = matchData.date ? (matchData.date.includes('-') ? matchData.date.split('-').reverse().join('/') : matchData.date) : '';

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150 modal-safe-overlay">
      <div className="bg-slate-900 border border-slate-750 w-full max-w-md rounded-3xl p-4 sm:p-5 shadow-2xl flex flex-col max-h-[92vh] overflow-y-auto">
        {/* En-tête */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center shadow-md shadow-orange-500/25">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-black text-white leading-tight">
                Fin du Match
              </h2>
              <p className="text-[11px] text-slate-400">
                vs {oppName} • {displayDate} • {activePlayer?.name || 'Joueur'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition"
            title="Retour au match"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* 1. SCORE DU MATCH */}
          <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                Score Final du Match *
              </span>
              {hasScores && formattedResult && (
                <span className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-full border ${
                  parsedRes.isWin === true
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                    : parsedRes.isWin === false
                    ? 'bg-red-500/20 text-red-400 border-red-500/30'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}>
                  {parsedRes.isWin === true ? '🏆 Victoire' : parsedRes.isWin === false ? 'Défaite' : 'Égalité'} ({formattedResult})
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* Notre Équipe */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Notre Équipe
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="0"
                  value={teamScore}
                  onChange={(e) => setTeamScore(e.target.value)}
                  className="w-full bg-transparent text-2xl font-black font-mono text-center text-white outline-none mb-1.5"
                />
                <div className="flex items-center justify-center gap-1">
                  <button
                    type="button"
                    onClick={() => addScore('team', 1)}
                    className="px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-800 hover:bg-slate-750 text-slate-300 rounded border border-slate-700 active:scale-95 transition"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => addScore('team', 2)}
                    className="px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-800 hover:bg-slate-750 text-slate-300 rounded border border-slate-700 active:scale-95 transition"
                  >
                    +2
                  </button>
                  <button
                    type="button"
                    onClick={() => addScore('team', 3)}
                    className="px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-800 hover:bg-slate-750 text-slate-300 rounded border border-slate-700 active:scale-95 transition"
                  >
                    +3
                  </button>
                </div>
              </div>

              {/* Adversaire */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1 truncate" title={oppName}>
                  {oppName}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="0"
                  value={oppScore}
                  onChange={(e) => setOppScore(e.target.value)}
                  className="w-full bg-transparent text-2xl font-black font-mono text-center text-white outline-none mb-1.5"
                />
                <div className="flex items-center justify-center gap-1">
                  <button
                    type="button"
                    onClick={() => addScore('opp', 1)}
                    className="px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-800 hover:bg-slate-750 text-slate-300 rounded border border-slate-700 active:scale-95 transition"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => addScore('opp', 2)}
                    className="px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-800 hover:bg-slate-750 text-slate-300 rounded border border-slate-700 active:scale-95 transition"
                  >
                    +2
                  </button>
                  <button
                    type="button"
                    onClick={() => addScore('opp', 3)}
                    className="px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-800 hover:bg-slate-750 text-slate-300 rounded border border-slate-700 active:scale-95 transition"
                  >
                    +3
                  </button>
                </div>
              </div>
            </div>

            {hasScores && teamScoreNum > 0 && calculatedPts > teamScoreNum && (
              <div className="bg-amber-500/20 border border-amber-500/50 rounded-xl p-2.5 text-[11px] text-amber-200">
                ⚠️ Attention : Les points individuels ({calculatedPts} pts) dépassent le score total de l'équipe ({teamScoreNum} pts).
              </div>
            )}

            {!hasScores && (
              <p className="text-[10px] text-slate-500 italic text-center">
                💡 Si le score final n'est pas encore connu, vous pourrez le compléter ultérieurement depuis l'historique.
              </p>
            )}
          </div>

          {/* 2. COMMENTAIRES / NOTES */}
          <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-orange-400">
              <MessageSquare className="w-3.5 h-3.5" />
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                Commentaires & faits marquants (optionnel)
              </label>
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Super intensité en défense, blessure au genou Q3, félicité par le coach..."
              className="w-full bg-slate-900 border border-slate-750 focus:border-orange-500 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 outline-none resize-none transition"
            />

            {/* Suggestions rapides en 1 clic */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              {QUICK_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleAddTag(tag)}
                  className="text-[10px] px-2 py-0.5 bg-slate-900 hover:bg-slate-800 border border-slate-750 hover:border-slate-700 text-slate-300 rounded-full active:scale-95 transition"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* 3. MINI RÉCAPITULATIF DU JOUEUR */}
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center justify-between gap-1.5 flex-wrap">
              <span>Bilan : {activePlayer?.name}</span>
              <div className="flex items-center gap-1.5 font-mono font-bold">
                <span className="text-orange-400">{calculatedPts} pts</span>
                {fibaEval !== null && (
                  <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.2 rounded-md">
                    {fibaEval} FIBA
                  </span>
                )}
                <span className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 px-1.5 py-0.2 rounded-md">
                  {quickScore} QS
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-mono">
              <div className="bg-slate-850 p-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 block text-[9px]">Tirs FG</span>
                <span className="font-bold text-emerald-300">
                  {shooting.tracked && shooting.fgAtt > 0
                    ? `${shooting.fgMade}/${shooting.fgAtt} (${shooting.fgPct}%)`
                    : `${shooting.fgMade} rentrés`}
                </span>
              </div>

              <div className="bg-slate-850 p-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 block text-[9px]">Rebonds</span>
                <span className="font-bold text-teal-300">
                  {reb} ({dreb}D/{oreb}O)
                </span>
              </div>

              <div className="bg-slate-850 p-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 block text-[9px]">Passes (AST)</span>
                <span className="font-bold text-cyan-300">{matchData.ast || 0}</span>
              </div>

              <div className="bg-slate-850 p-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 block text-[9px]">Interc. (STL)</span>
                <span className="font-bold text-blue-300">{matchData.stl || 0}</span>
              </div>

              <div className="bg-slate-850 p-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 block text-[9px]">Contres (DEF)</span>
                <span className="font-bold text-violet-300">{matchData.def || 0}</span>
              </div>

              <div className="bg-slate-850 p-1.5 rounded-lg border border-slate-800">
                <span className="text-slate-400 block text-[9px]">Balles p. (TO)</span>
                <span className="font-bold text-rose-300">{matchData.to || 0}</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-300 pt-2 mt-2 border-t border-slate-800/80">
              <span className="text-[10px] text-slate-400">Fautes : <strong className="text-rose-300 font-mono text-xs">{matchData.pf || 0}/5</strong></span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-400 uppercase font-bold">Temps :</span>
                <button
                  type="button"
                  onClick={() => setMinutes(m => Math.max(0, m - 1))}
                  className="w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-750 active:scale-95 text-white font-bold flex items-center justify-center text-xs border border-slate-700"
                  title="Retirer 1 minute"
                >
                  -
                </button>
                <span className="font-mono font-bold text-white px-1 text-xs">
                  {minutes} / {matchDur}m
                </span>
                <button
                  type="button"
                  onClick={() => setMinutes(m => Math.min(matchDur, m + 1))}
                  className="w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-750 active:scale-95 text-white font-bold flex items-center justify-center text-xs border border-slate-700"
                  title="Ajouter 1 minute"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Boutons d'action */}
          <div className="space-y-2 pt-1">
            <button
              type="submit"
              className="w-full py-3.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 active:scale-98 text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Valider et Enregistrer le Match</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-750 active:scale-95 text-slate-300 font-bold rounded-2xl text-xs border border-slate-700 flex items-center justify-center gap-1.5 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour au match</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
