import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Trophy, ArrowRight, Share2, MessageSquare } from 'lucide-react';
import {
  getCategory,
  getMatchPlayStatus,
  calculateMatchShootingStats,
  calculateFibaEvaluation,
  calculateQuickScore,
  resolveRebounds
} from '../../utils/formulas';

export function MatchSuccessModal({ match, onClose, onGoToStats, onShare }) {
  useEffect(() => {
    try {
      confetti({
        particleCount: 75,
        spread: 60,
        origin: { y: 0.6 }
      });
    } catch {
      // Ignorer si non disponible
    }
  }, []);

  if (!match) return null;

  const status = getMatchPlayStatus(match);
  const qs = calculateQuickScore(match);
  const fibaEval = calculateFibaEvaluation(match);
  const category = getCategory(qs, match.minutes, match);
  const shooting = calculateMatchShootingStats(match);
  const { reb, dreb, oreb } = resolveRebounds(match);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200 modal-safe-overlay">
      <div className="bg-slate-900 border border-slate-750 w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-orange-500/30">
          <Trophy className="w-8 h-8 text-white" />
        </div>

        <h2 className="text-xl font-black text-white">
          Match Enregistré !
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          {match.opponent ? `Contre ${match.opponent}` : 'Statistiques sauvegardées'} ({match.date})
        </p>

        {/* Fiche récapitulative */}
        <div className="bg-slate-850/80 rounded-2xl p-4 my-5 border border-slate-800 text-left space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Résultat :</span>
            <span className="text-xs font-black text-white px-2 py-0.5 rounded bg-slate-800">
              {match.result || 'Terminé'}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Points marqués :</span>
            <span className="text-base font-mono font-black text-orange-400">
              {match.points} pts
            </span>
          </div>

          {shooting.tracked && shooting.fgAtt > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">Adresse aux tirs :</span>
              <span className="text-xs font-mono font-black text-emerald-400">
                {shooting.fgMade}/{shooting.fgAtt} ({shooting.fgPct}%)
              </span>
            </div>
          )}

          {fibaEval !== null && (
            <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-2.5 py-1.5">
              <span className="text-xs text-emerald-300 font-bold">Évaluation FIBA officielle :</span>
              <span className="text-base font-mono font-black text-emerald-300">
                {fibaEval} FIBA
              </span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Quick Score :</span>
            <span className="text-base font-mono font-black text-cyan-300">
              {qs} QS
            </span>
          </div>

          {reb > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">Rebonds :</span>
              <span className="text-xs font-mono font-bold text-teal-300">
                {reb} ({dreb} DREB / {oreb} OREB)
              </span>
            </div>
          )}

          {(match.to || 0) > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">Balles perdues (TO) :</span>
              <span className="text-xs font-mono font-bold text-rose-300">
                {match.to} (-{match.to * 2} QS)
              </span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">
              Catégorie{category.source ? ` (${category.source})` : ''} :
            </span>
            <span className={`inline-flex items-center gap-1 text-xs font-black px-2 py-0.5 rounded-full border ${category.badgeClass}`}>
              <span>{category.emoji}</span>
              <span>{category.label}</span>
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Temps de jeu :</span>
            <span className="text-xs font-mono font-bold text-slate-300">
              {status === 'played'
                ? `${match.minutes} minutes`
                : status === 'pending_minutes'
                ? '⏱️ À saisir après feuille'
                : '0 minute'}
            </span>
          </div>

          {match.notes && (
            <div className="pt-2 border-t border-slate-800 text-left">
              <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1 mb-1">
                <MessageSquare className="w-3 h-3" />
                Commentaires :
              </span>
              <p className="text-xs text-amber-200/90 italic bg-slate-900/70 p-2.5 rounded-xl border border-slate-800/80 leading-relaxed">
                "{match.notes}"
              </p>
            </div>
          )}
        </div>

        {/* Boutons d'action */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={onGoToStats}
            className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-amber-600 active:scale-95 text-white font-extrabold rounded-2xl text-sm shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2 transition"
          >
            <span>Voir l'historique complet</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {onShare && (
            <button
              type="button"
              onClick={onShare}
              className="w-full py-2.5 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 active:scale-95 text-cyan-300 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Transmettre ce match (QR / Lien)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 bg-slate-800 hover:bg-slate-750 active:scale-95 text-slate-300 font-bold rounded-2xl text-xs border border-slate-700 transition"
          >
            Nouveau match
          </button>
        </div>
      </div>
    </div>
  );
}
