import React from 'react';
import { X, Share2, Pencil, MessageSquare } from 'lucide-react';
import {
  calculatePoints,
  parseResult,
  calculateMinPercentage,
  calculatePointsPercentage,
  calculateValeurAjoutee,
  calculateEfficiency,
  calculateFibaEvaluation,
  calculateQuickScore,
  calculateMatchShootingStats,
  getMatchPlayStatus,
  resolveRebounds,
  getCategory
} from '../../utils/formulas';

export function MatchDetailModal({ match, player, onClose, onEdit, onShare }) {
  if (!match) return null;

  const status = getMatchPlayStatus(match);
  const minutes = parseInt(match.minutes, 10) || 0;
  const matchDuration = match.matchDuration || 40;
  const parsedRes = parseResult(match.result);
  const points = (match.points !== undefined && match.points !== null)
    ? (parseInt(match.points, 10) || 0)
    : calculatePoints(match.pts2Made, match.pts3Made, match.ftMade);

  const shooting = calculateMatchShootingStats(match);
  const fibaEval = calculateFibaEvaluation(match);
  const eff = status !== 'absent' ? calculateEfficiency(match) : 'Pas joué';
  const qs = status !== 'absent' ? calculateQuickScore(match) : 'Pas joué';
  const cat = getCategory(qs, minutes, match);
  const { reb, dreb, oreb } = resolveRebounds(match);
  const to = parseInt(match.to, 10) || 0;

  const minDisplay =
    status === 'played'
      ? `${minutes} min / ${matchDuration} min (${(calculateMinPercentage(minutes, matchDuration) * 100).toFixed(1)}%)`
      : status === 'pending_minutes'
      ? '⏱️ Temps à saisir (feuille)'
      : 'Pas joué';

  const minPct =
    status === 'played'
      ? (calculateMinPercentage(minutes, matchDuration) * 100).toFixed(1) + '%'
      : status === 'pending_minutes'
      ? '⏱️ À saisir'
      : 'Pas joué';

  const ptsPct =
    status === 'absent'
      ? 'Pas joué'
      : parsedRes.teamScore > 0
      ? (calculatePointsPercentage(points, parsedRes.teamScore) * 100).toFixed(1) + '%'
      : '0%';

  const va =
    status === 'played'
      ? calculateValeurAjoutee(points, parsedRes.teamScore, minutes, matchDuration)
      : status === 'pending_minutes'
      ? '⏱️ Temps requis'
      : 'Pas joué';

  const formatShotVal = (made, att, pct) => {
    if (!shooting.tracked) return made;
    if (att === 0) return '0/0';
    return `${made}/${att} (${pct}%)`;
  };

  const columns = [
    { code: 'A', name: 'Date', value: match.date },
    { code: 'B', name: 'Type', value: match.type },
    { code: 'C', name: 'Adversaire', value: match.opponent },
    { code: 'D', name: 'Résultat', value: match.result },
    { code: 'E', name: 'Minutes jouées', value: minDisplay, actionPending: status === 'pending_minutes' },
    { code: 'F', name: '% min', value: minPct },
    { code: 'G', name: 'Points', value: `${points} pts`, highlight: true },
    { code: 'H', name: '% points', value: ptsPct },
    { code: 'I', name: 'Valeur Ajoutée', value: va, highlight: status === 'played' },
    { code: 'J', name: '2PT', value: formatShotVal(shooting.pts2Made, shooting.pts2Att, shooting.pts2Pct) },
    { code: 'K', name: '3PT', value: formatShotVal(shooting.pts3Made, shooting.pts3Att, shooting.pts3Pct) },
    { code: 'L', name: 'LF (Lancers)', value: formatShotVal(shooting.ftMade, shooting.ftAtt, shooting.ftPct) },
    ...(shooting.tracked ? [
      {
        code: 'FG%',
        name: 'Adresse Globale (FG% / eFG%)',
        value: shooting.fgAtt > 0 ? `${shooting.fgPct}% (eFG ${shooting.efgPct}%)` : 'Aucun tir',
        highlight: true
      }
    ] : []),
    { code: 'M', name: 'Reb (Tot)', value: reb },
    { code: 'N', name: 'DREB (Défensifs)', value: dreb },
    { code: 'OREB', name: 'OREB (Offensifs)', value: oreb },
    { code: 'O', name: 'AST (Passes)', value: match.ast || 0 },
    { code: 'P', name: 'STL (Interceptions)', value: match.stl || 0 },
    { code: 'DEF', name: 'DEF (Contres/Ballons sauvés)', value: match.def || 0 },
    { code: 'TO', name: 'TO (Balles perdues)', value: to > 0 ? `${to} (-${to * 2} QS)` : 0 },
    { code: 'R', name: 'PF (Fautes)', value: match.pf || 0 },
    { code: 'S', name: 'Efficiency', value: eff },
    ...(fibaEval !== null ? [{ code: 'FIBA', name: 'Évaluation FIBA officielle', value: fibaEval, highlight: true }] : []),
    { code: 'T', name: 'Quick Score', value: qs, highlight: true },
    { code: 'U', name: `Catégorie${cat.source ? ` (${cat.source})` : ''}`, value: `${cat.emoji} ${cat.label}`, highlight: true },
    ...(match.notes ? [{ code: 'NOTE', name: 'Commentaires', value: match.notes, highlight: true }] : [])
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150 modal-safe-overlay">
      <div className="bg-slate-900 border border-slate-750 w-full max-w-md rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-black text-white">{match.opponent}</span>
              {match.result && (
                <span className={`text-[11px] font-mono font-black px-2 py-0.5 rounded ${
                  parsedRes.isWin === true
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : parsedRes.isWin === false
                    ? 'bg-red-500/20 text-red-400'
                    : 'bg-slate-700 text-slate-300'
                }`}>
                  {match.result}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {match.date} • {match.type} ({player.name})
            </div>
          </div>

          <div className="flex items-center gap-1">
            {onShare && (
              <button
                type="button"
                onClick={() => onShare(match)}
                className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-cyan-400 transition"
                title="Transmettre ce match (QR Code / Lien)"
              >
                <Share2 className="w-4 h-4" />
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(match)}
                className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-orange-400 transition"
                title="Modifier ce match"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Bandeau KPI Résumé */}
        {status !== 'absent' && (
          <div className="mb-3 grid grid-cols-3 gap-2 text-center shrink-0">
            <div className="bg-slate-850 border border-slate-800 rounded-2xl p-2">
              <div className="text-[9px] font-bold uppercase text-orange-400">Points</div>
              <div className="text-lg font-black font-mono text-white">{points}</div>
            </div>
            <div className="bg-emerald-500/10 border border-emerald-500/35 rounded-2xl p-2">
              <div className="text-[9px] font-bold uppercase text-emerald-400">Éval FIBA</div>
              <div className="text-lg font-black font-mono text-emerald-300">
                {fibaEval !== null ? fibaEval : '--'}
              </div>
            </div>
            <div className="bg-slate-850 border border-slate-800 rounded-2xl p-2">
              <div className="text-[9px] font-bold uppercase text-cyan-400">Quick Score</div>
              <div className="text-lg font-black font-mono text-cyan-300">{qs}</div>
            </div>
          </div>
        )}

        {/* Bannière si temps de jeu à saisir */}
        {status === 'pending_minutes' && onEdit && (
          <button
            type="button"
            onClick={() => onEdit(match)}
            className="mb-3 w-full bg-amber-500/15 hover:bg-amber-500/20 border border-amber-500/40 rounded-2xl p-2.5 text-left text-xs text-amber-200 flex items-center justify-between transition"
          >
            <span>⏱️ Temps de jeu officiel en attente</span>
            <span className="font-black text-amber-400 underline">Compléter ➔</span>
          </button>
        )}

        {/* Commentaires / Notes du match */}
        {match.notes && (
          <div className="mb-3 p-3 bg-amber-500/10 border border-amber-500/25 rounded-2xl flex items-start gap-2.5 shrink-0">
            <MessageSquare className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-200/95 leading-relaxed">
              <span className="font-bold text-amber-300 block text-[10px] uppercase tracking-wider mb-0.5">
                Commentaires & Faits Marquants
              </span>
              "{match.notes}"
            </div>
          </div>
        )}

        {/* Tableau des colonnes */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-1.5 text-xs">
          <div className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-2">
            Détail complet du match
          </div>

          {columns.map(col => (
            <div
              key={col.code}
              onClick={col.actionPending && onEdit ? () => onEdit(match) : undefined}
              className={`flex items-center justify-between p-2 rounded-xl border ${
                col.actionPending
                  ? 'bg-amber-500/10 border-amber-500/40 cursor-pointer'
                  : col.highlight
                  ? 'bg-orange-500/10 border-orange-500/30 font-bold'
                  : 'bg-slate-850/80 border-slate-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-bold text-slate-500 w-7">
                  {col.code}
                </span>
                <span className="text-slate-300 font-medium">{col.name}</span>
              </div>
              <span className={`font-mono ${
                col.actionPending
                  ? 'text-amber-300 font-bold'
                  : col.highlight
                  ? 'text-orange-400 font-black'
                  : 'text-white'
              }`}>
                {col.value}
              </span>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-slate-800 flex items-center gap-2 shrink-0">
          {onShare && (
            <button
              type="button"
              onClick={() => onShare(match)}
              className="py-2.5 px-3 bg-slate-800 hover:bg-slate-750 border border-slate-700 text-cyan-300 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Transmettre</span>
            </button>
          )}

          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(match)}
              className="flex-1 py-2.5 bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-orange-300 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Modifier</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold rounded-xl text-xs transition"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
