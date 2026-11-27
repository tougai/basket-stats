import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { RefreshCw, GitMerge, RotateCcw, Undo2, X, ShieldCheck } from 'lucide-react';

export function LogoQuickMenuModal({ onClose }) {
  const {
    syncQuentinData,
    replaceWithQuentinData,
    restoreSafetySnapshot,
    hasSafetySnapshot
  } = useApp();

  const [confirmReplace, setConfirmReplace] = useState(false);

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150 modal-safe-overlay">
      <div className="bg-slate-900 border border-slate-750 w-full max-w-sm rounded-3xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-lg shadow-md">
              🏀
            </div>
            <div>
              <h3 className="text-sm font-black text-white">Menu Rapide App & Données</h3>
              <p className="text-[11px] text-slate-400">Mise à jour sécurisée sans perte</p>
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
          {/* Option 1 : Fusionner sans écraser (recommandée) */}
          <button
            type="button"
            onClick={() => {
              syncQuentinData();
              onClose();
            }}
            className="w-full p-3.5 bg-gradient-to-r from-orange-500/20 to-amber-500/10 hover:from-orange-500/30 border border-orange-500/40 rounded-2xl text-left flex items-start gap-3 active:scale-98 transition"
          >
            <div className="w-8 h-8 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
              <GitMerge className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-black text-white flex items-center gap-1.5">
                <span>Fusionner nouveautés de Quentin</span>
                <span className="text-[9px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.2 rounded-full">Sûr</span>
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                Ajoute les nouveaux matchs/shoots du dépôt sans écraser vos saisies ni vos suppressions locales.
              </div>
            </div>
          </button>

          {/* Option 2 : Recharger le code de l'application */}
          <button
            type="button"
            onClick={() => {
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

          {/* Option 3 : Réinitialiser avec Quentin (double confirmation) */}
          {!confirmReplace ? (
            <button
              type="button"
              onClick={() => setConfirmReplace(true)}
              className="w-full p-3.5 bg-slate-850/60 hover:bg-slate-800 border border-slate-800 rounded-2xl text-left flex items-start gap-3 active:scale-98 transition"
            >
              <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-200">Réinitialiser sur la base Quentin</div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  Remplace les données actuelles par celles du dépôt (copie de secours conservée).
                </div>
              </div>
            </button>
          ) : (
            <div className="p-3 bg-rose-950/40 border border-rose-500/50 rounded-2xl space-y-2">
              <div className="text-xs font-bold text-rose-300">
                Confirmer le remplacement complet ?
              </div>
              <p className="text-[10px] text-slate-300">
                Un instantané de secours automatique sera créé avant le remplacement.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReplace(false)}
                  className="flex-1 py-2 bg-slate-800 text-slate-300 text-xs font-bold rounded-xl"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => {
                    replaceWithQuentinData();
                    onClose();
                  }}
                  className="flex-1 py-2 bg-rose-600 text-white text-xs font-black rounded-xl"
                >
                  Confirmer
                </button>
              </div>
            </div>
          )}

          {/* Annulation du dernier remplacement si disponible */}
          {hasSafetySnapshot && (
            <button
              type="button"
              onClick={() => {
                restoreSafetySnapshot();
                onClose();
              }}
              className="w-full p-2.5 bg-emerald-500/15 border border-emerald-500/40 rounded-xl text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Annuler le dernier remplacement (Snapshot)</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 pt-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Vos données locales restent protégées</span>
        </div>
      </div>
    </div>
  );
}
