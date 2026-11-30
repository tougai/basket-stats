import React from 'react';
import { useApp } from '../../context/AppContext';
import { RefreshCw, Undo2, X, ShieldCheck, Download } from 'lucide-react';
import { shareOrDownloadBackup } from '../../utils/storageUtils';

export function LogoQuickMenuModal({ onClose }) {
  const {
    players,
    matches,
    workouts,
    seasons,
    restoreSafetySnapshot,
    hasSafetySnapshot,
    markBackupCompleted
  } = useApp();

  const handleExport = async () => {
    const res = await shareOrDownloadBackup({ players, matches, workouts, seasons });
    if (!res?.cancelled) {
      markBackupCompleted();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150 modal-safe-overlay">
      <div className="bg-slate-900 border border-slate-750 w-full max-w-sm rounded-3xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-lg shadow-md">
              🏀
            </div>
            <div>
              <h3 className="text-sm font-black text-white">Menu Rapide & Maintenance</h3>
              <p className="text-[11px] text-slate-400">Actions système et sécurité locale</p>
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

        <div className="space-y-2.5">
          {/* Option 1 : Exporter une sauvegarde */}
          <button
            type="button"
            onClick={handleExport}
            className="w-full p-3.5 bg-gradient-to-r from-orange-500/20 to-amber-500/10 hover:from-orange-500/30 border border-orange-500/40 rounded-2xl text-left flex items-start gap-3 active:scale-98 transition"
          >
            <div className="w-8 h-8 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-black text-white flex items-center gap-1.5">
                <span>Exporter la sauvegarde (JSON)</span>
                <span className="text-[9px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.2 rounded-full">Recommandé</span>
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                Télécharger ou partager le fichier complet pour ne jamais perdre vos données.
              </div>
            </div>
          </button>

          {/* Option 2 : Recharger le code de l'application */}
          <button
            type="button"
            onClick={async () => {
              if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
                try {
                  const registrations = await navigator.serviceWorker.getRegistrations();
                  await Promise.all(registrations.map(r => r.update()));
                } catch {
                  // ignorer
                }
              }
              window.location.reload();
            }}
            className="w-full p-3.5 bg-slate-850 hover:bg-slate-800 border border-slate-750 rounded-2xl text-left flex items-start gap-3 active:scale-98 transition"
          >
            <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-black text-white">Recharger l'application</div>
              <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                Récupère la dernière version du code sans modifier vos statistiques enregistrées.
              </div>
            </div>
          </button>

          {/* Option 3 : Annuler le dernier remplacement si disponible */}
          {hasSafetySnapshot && (
            <button
              type="button"
              onClick={() => {
                restoreSafetySnapshot();
                onClose();
              }}
              className="w-full p-3 bg-emerald-500/15 border border-emerald-500/40 rounded-2xl text-xs font-bold text-emerald-300 flex items-center justify-center gap-2 hover:bg-emerald-500/25 active:scale-98 transition"
            >
              <Undo2 className="w-4 h-4" />
              <span>Restaurer l'instantané précédent (Snapshot)</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 pt-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Vos données locales restent protégées sur votre appareil</span>
        </div>
      </div>
    </div>
  );
}
