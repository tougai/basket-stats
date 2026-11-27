import React from 'react';
import { useApp } from '../../context/AppContext';
import { analyzeBackupImport } from '../../utils/storageUtils';
import { GitMerge, AlertTriangle, CheckCircle2, X, FileJson } from 'lucide-react';

export function ImportBackupModal({ incomingData, fileName = 'sauvegarde.json', onClose, onCompleted }) {
  const { players, matches, workouts, seasons, importBackupData } = useApp();

  if (!incomingData) return null;

  const diff = analyzeBackupImport({ players, matches, workouts, seasons }, incomingData);

  if (!diff.valid) {
    return (
      <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md modal-safe-overlay">
        <div className="bg-slate-900 border border-rose-500/50 w-full max-w-sm rounded-3xl p-5 shadow-2xl space-y-4 text-center">
          <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
          <div>
            <h3 className="text-sm font-black text-white">Fichier incompatible</h3>
            <p className="text-xs text-slate-400 mt-1">{diff.reason}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-slate-800 text-white text-xs font-bold rounded-xl"
          >
            Fermer
          </button>
        </div>
      </div>
    );
  }

  const handleImport = (mode) => {
    const res = importBackupData(incomingData, mode);
    if (res?.success) {
      if (onCompleted) onCompleted(res);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150 modal-safe-overlay">
      <div className="bg-slate-900 border border-slate-750 w-full max-w-sm rounded-3xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400 shrink-0">
              <FileJson className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white truncate">Aperçu de l'Import</h3>
              <p className="text-[10px] text-slate-400 font-mono truncate">{fileName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Résumé différentiel */}
        <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3 space-y-2 text-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Analyse par rapport à ce téléphone :
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
              <div className="text-[10px] text-slate-400">Joueurs</div>
              <div className="text-sm font-black font-mono text-white mt-0.5">{diff.players.totalIncoming}</div>
              <div className="text-[10px] text-emerald-400 font-bold">+{diff.players.added} nouv.</div>
            </div>
            <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
              <div className="text-[10px] text-slate-400">Matchs</div>
              <div className="text-sm font-black font-mono text-white mt-0.5">{diff.matches.totalIncoming}</div>
              <div className="text-[10px] text-emerald-400 font-bold">+{diff.matches.added} nouv.</div>
            </div>
            <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
              <div className="text-[10px] text-slate-400">Shoots</div>
              <div className="text-sm font-black font-mono text-white mt-0.5">{diff.workouts.totalIncoming}</div>
              <div className="text-[10px] text-emerald-400 font-bold">+{diff.workouts.added} nouv.</div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/80 text-[11px] text-slate-300">
            <span>Mises à jour détectées :</span>
            <span className="font-mono font-bold text-amber-400">{diff.totalUpdates} élément(s)</span>
          </div>
        </div>

        {/* Actions : Fusionner vs Tout remplacer */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => handleImport('merge')}
            className="w-full py-3 px-4 bg-gradient-to-r from-orange-500 to-amber-600 active:scale-98 text-white font-black text-xs rounded-2xl shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 transition"
          >
            <GitMerge className="w-4 h-4" />
            <span>Fusionner intelligemment (Recommandé)</span>
          </button>
          <p className="text-[10px] text-slate-400 text-center px-2">
            Conserve vos saisies locales et ajoute les nouveautés du fichier.
          </p>

          <button
            type="button"
            onClick={() => handleImport('replace')}
            className="w-full py-2.5 px-4 bg-slate-850 hover:bg-slate-800 border border-slate-750 text-slate-300 hover:text-rose-300 font-bold text-xs rounded-2xl flex items-center justify-center gap-1.5 transition"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-rose-400" />
            <span>Tout remplacer (avec copie de secours)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
