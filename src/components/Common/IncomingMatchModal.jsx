import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Check, X, Share2, Calendar } from 'lucide-react';

export function IncomingMatchModal() {
  const {
    pendingSharedMatch,
    players,
    activePlayer,
    matches,
    acceptSharedMatch,
    dismissPendingSharedMatch
  } = useApp();

  const [selectedPlayerId, setSelectedPlayerId] = useState(activePlayer?.id || players[0]?.id || '');

  if (!pendingSharedMatch || !pendingSharedMatch.match) return null;

  const { match, playerName } = pendingSharedMatch;
  const targetId = selectedPlayerId || activePlayer?.id || players[0]?.id || '';
  const alreadyExists = matches.some(m => m.id === match.id);

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150 modal-safe-overlay">
      <div className="bg-slate-900 border border-orange-500/40 w-full max-w-sm rounded-3xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">Match Reçu par Partage</h3>
              <p className="text-[11px] text-slate-400">
                {playerName ? `De la fiche de ${playerName}` : 'Import unitaire sans écrasement'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissPendingSharedMatch}
            className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Aperçu du match */}
        <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-black text-white text-sm">{match.opponent || 'Adversaire'}</span>
            {match.result && (
              <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                {match.result}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <Calendar className="w-3.5 h-3.5" />
            <span>{match.date} • {match.season || 'Saison'}</span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-800 text-center">
            <div className="bg-slate-900 p-1.5 rounded-lg">
              <div className="text-[9px] text-slate-400 uppercase">Points</div>
              <div className="font-mono font-black text-orange-400 text-sm">{match.points || 0}</div>
            </div>
            <div className="bg-slate-900 p-1.5 rounded-lg">
              <div className="text-[9px] text-slate-400 uppercase">Reb</div>
              <div className="font-mono font-bold text-teal-300 text-sm">{match.reb || 0}</div>
            </div>
            <div className="bg-slate-900 p-1.5 rounded-lg">
              <div className="text-[9px] text-slate-400 uppercase">Ast</div>
              <div className="font-mono font-bold text-cyan-300 text-sm">{match.ast || 0}</div>
            </div>
            <div className="bg-slate-900 p-1.5 rounded-lg">
              <div className="text-[9px] text-slate-400 uppercase">{(match.to || 0) > 0 ? 'TO' : 'Min'}</div>
              <div className={`font-mono font-bold text-sm ${(match.to || 0) > 0 ? 'text-rose-300' : 'text-slate-200'}`}>
                {(match.to || 0) > 0 ? match.to : (match.minutes || 0)}
              </div>
            </div>
          </div>

          {alreadyExists && (
            <div className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-2.5 py-1.5">
              ℹ️ Ce match existe déjà localement : l'accepter mettra à jour sa fiche.
            </div>
          )}
        </div>

        {/* Choix du joueur destinataire */}
        {players.length > 0 && (
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1">
              Associer au profil :
            </label>
            <select
              value={targetId}
              onChange={(e) => setSelectedPlayerId(e.target.value)}
              className="w-full bg-slate-850 border border-slate-750 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
            >
              {players.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} (#{p.jerseyNumber || '?'} • {p.team || 'Équipe'})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={dismissPendingSharedMatch}
            className="flex-1 py-2.5 bg-slate-800 text-slate-300 font-bold text-xs rounded-xl"
          >
            Ignorer
          </button>
          <button
            type="button"
            disabled={!targetId}
            onClick={() => acceptSharedMatch(match, targetId)}
            className="flex-2 py-2.5 bg-gradient-to-r from-orange-500 to-amber-600 disabled:opacity-40 text-white font-black text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-orange-500/20"
          >
            <Check className="w-4 h-4" />
            <span>{alreadyExists ? 'Mettre à jour' : 'Ajouter à l\'historique'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
