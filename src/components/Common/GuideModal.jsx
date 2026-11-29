import React, { useState } from 'react';
import { X, BookOpen, Smartphone, Calculator, ShieldCheck } from 'lucide-react';

export function GuideModal({ onClose }) {
  const [tab, setTab] = useState('saisie'); // 'saisie' | 'scores' | 'partage'

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150 modal-safe-overlay">
      <div className="bg-slate-900 border border-slate-750 w-full max-w-md rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh] text-white">
        {/* En-tête */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">Guide & Calcul des Scores</h3>
              <p className="text-[11px] text-slate-400">Fonctionnement de Basket Stats Pro</p>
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

        {/* Onglets */}
        <div className="grid grid-cols-3 gap-1 bg-slate-950/70 border border-slate-800 p-1 rounded-2xl text-xs font-bold mb-3 shrink-0">
          <button
            type="button"
            onClick={() => setTab('saisie')}
            className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1 transition ${
              tab === 'saisie' ? 'bg-orange-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Saisie</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('scores')}
            className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1 transition ${
              tab === 'scores' ? 'bg-orange-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Scores</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('partage')}
            className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1 transition ${
              tab === 'partage' ? 'bg-orange-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Partage</span>
          </button>
        </div>

        {/* Corps scrollable */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-3 text-xs leading-relaxed">
          {tab === 'saisie' && (
            <>
              <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="font-black text-orange-400 uppercase text-[11px] tracking-wider">
                  1. L'écran Match en Direct (Zéro-Scroll)
                </div>
                <ul className="space-y-1.5 text-slate-300 text-[11px]">
                  <li>
                    <strong className="text-white">• Temps de jeu en direct :</strong> Touchez la grande barre dédiée en haut (<span className="text-emerald-300 font-bold">En jeu</span> / <span className="text-amber-300 font-bold">Banc</span>) pour lancer ou mettre en pause le chronomètre, ou ajustez avec <strong>-1m / +1m</strong>.
                  </li>
                  <li>
                    <strong className="text-white">• Scoring divisé (2 PTS, 3 PTS, 1 PT LF) :</strong> Touchez la zone haute <strong>✓ RÉUSSI</strong> quand le panier est marqué, ou le bouton rouge <strong>✕ RATÉ</strong> juste en dessous lorsqu'il est manqué.
                  </li>
                  <li>
                    <strong className="text-white">• Impact Positif :</strong> <span className="text-cyan-300 font-bold">AST</span> (Passe décisive), <span className="text-blue-300 font-bold">STL</span> (Interception) et <span className="text-violet-300 font-bold">DEF</span> (Contre / ballon sauvé).
                  </li>
                  <li>
                    <strong className="text-white">• Rebonds :</strong> <span className="text-teal-300 font-bold">DREB</span> (Rebond défensif) et <span className="text-emerald-300 font-bold">OREB</span> (Rebond offensif). Le total REB est calculé automatiquement.
                  </li>
                  <li>
                    <strong className="text-white">• Pertes & Fautes :</strong> <span className="text-rose-300 font-bold">TO</span> (Balle perdue / Turnover) et <span className="text-slate-200 font-bold">PF</span> (Faute personnelle /5).
                  </li>
                </ul>
              </div>

              <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="font-black text-cyan-400 uppercase text-[11px] tracking-wider">
                  2. Corriger une erreur en direct
                </div>
                <p className="text-slate-300 text-[11px]">
                  <strong>↺ Annuler</strong> retire exactement la dernière action enregistrée (jusqu'à 20 coups en arrière).
                </p>
                <p className="text-slate-300 text-[11px]">
                  <strong>+/− Corriger</strong> passe l'écran en mode soustraction pour retirer <span className="text-rose-300 font-bold">-1</span> sur n'importe quelle case (y compris sur une bande « Raté »), puis revient tout seul en mode normal.
                </p>
              </div>

              <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="font-black text-amber-400 uppercase text-[11px] tracking-wider">
                  3. Temps de jeu & Feuille de marque
                </div>
                <p className="text-slate-300 text-[11px]">
                  Le chronomètre en direct est <strong>facultatif</strong> et résiste à la mise en veille du téléphone. Si vous ne le lancez pas, le match s'enregistre avec un badge <span className="text-amber-300 font-bold">⏱️ Min ?</span> : ouvrez le match plus tard (icône crayon ✎ dans <em>Bilan</em>) pour saisir les minutes officielles depuis la feuille de marque !
                </p>
              </div>
            </>
          )}

          {tab === 'scores' && (
            <>
              <div className="bg-slate-850/90 border border-emerald-500/35 rounded-2xl p-3.5 space-y-2">
                <div className="font-black text-emerald-400 uppercase text-[11px] tracking-wider">
                  Évaluation FIBA officielle (Référence)
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2 font-mono text-[10px] text-emerald-300 leading-relaxed">
                  Éval FIBA = (Pts + REB + AST + STL + DEF) − (Tirs ratés + LF ratés + TO)
                </div>
                <p className="text-slate-300 text-[11px]">
                  Utilisée automatiquement pour évaluer la performance dès que les tirs ratés sont suivis sur le match :
                </p>
                <div className="grid grid-cols-2 gap-1 text-[10px] font-bold pt-0.5">
                  <div className="bg-red-500/15 text-red-300 border border-red-500/30 rounded-lg px-2 py-1">🔴 &lt; 5 : Faible</div>
                  <div className="bg-amber-500/15 text-amber-300 border border-amber-500/30 rounded-lg px-2 py-1">🟡 5 à 10 : Correct</div>
                  <div className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 rounded-lg px-2 py-1">🟢 10 à 15 : Bon match</div>
                  <div className="bg-teal-500/15 text-teal-300 border border-teal-500/30 rounded-lg px-2 py-1">🟢 15 à 20 : Très bon</div>
                  <div className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 rounded-lg px-2 py-1">⭐ 20 à 25 : Excellent</div>
                  <div className="bg-purple-500/15 text-purple-300 border border-purple-500/30 rounded-lg px-2 py-1">🔥 25 à 30 : Remarquable</div>
                  <div className="col-span-2 bg-amber-400/20 text-amber-200 border border-amber-400/50 rounded-lg px-2 py-1 text-center">👑 30 et + : Match exceptionnel</div>
                </div>
                <p className="text-slate-300 text-[11px] pt-1">
                  <strong>• Valeur Ajoutée (VA)</strong> : mesure l'efficacité offensive par minute passée sur le terrain par rapport au rythme de l'équipe (<code className="text-amber-300">100</code> = dans le rythme moyen du 5 majeur).
                </p>
                <p className="text-slate-300 text-[11px]">
                  <strong>• Ratio AST / TO</strong> : indique la propreté du jeu de passe (au-dessus de <strong>1.5</strong> : très propre).
                </p>
              </div>

              <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="font-black text-cyan-300 uppercase text-[11px] tracking-wider">
                  Quick Score (QS) — Anciens matchs & Impact brut
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2 font-mono text-[10px] text-cyan-200 leading-relaxed">
                  QS = Pts + REB + (AST×2) + (STL×2) + (DEF×2) − (TO×2) − PF
                </div>
                <p className="text-slate-300 text-[11px]">
                  Score d'impact brut conservé comme barème de catégorie pour les anciens matchs historiques où les tirs ratés n'étaient pas enregistrés :
                </p>
                <div className="grid grid-cols-5 gap-1 text-center text-[9px] font-bold pt-1">
                  <div className="bg-red-500/15 text-red-300 border border-red-500/30 rounded-lg py-1">🔴 ≤10<br />Faible</div>
                  <div className="bg-amber-500/15 text-amber-300 border border-amber-500/30 rounded-lg py-1">🟡 11-20<br />Moyen</div>
                  <div className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 rounded-lg py-1">🟢 21-30<br />Bon</div>
                  <div className="bg-teal-500/15 text-teal-300 border border-teal-500/30 rounded-lg py-1">🟢 31-40<br />Très bon</div>
                  <div className="bg-purple-500/15 text-purple-300 border border-purple-500/30 rounded-lg py-1">⭐ &gt;40<br />Excellent</div>
                </div>
              </div>

              <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="font-black text-orange-400 uppercase text-[11px] tracking-wider">
                  Pourcentages d'adresse (FG% & eFG%)
                </div>
                <p className="text-slate-300 text-[11px]">
                  • <strong>FG%</strong> = Tirs réussis / Tirs tentés (hors lancers francs).<br />
                  • <strong>eFG%</strong> = <code className="text-cyan-300 font-mono text-[10px]">(Paniers + 0.5 × 3PT) / Tentés</code> : valorise le fait qu'un tir à 3 pts rapporte 50% de points en plus.<br />
                  • <strong>Couleurs adaptées :</strong> 3 Pts (vert ≥45%), Mi-dist/Floaters/FG (vert ≥55%), Lancers (vert ≥75%).
                </p>
              </div>
            </>
          )}

          {tab === 'partage' && (
            <>
              <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="font-black text-emerald-400 uppercase text-[11px] tracking-wider">
                  100% Privé, Hors-Ligne & Sans Serveur
                </div>
                <p className="text-slate-300 text-[11px]">
                  Toutes les données restent strictement sur votre téléphone (stockage local + copie miroir automatique <strong>IndexedDB</strong>). Une fois ouverte une première fois, l'application fonctionne même dans les gymnases sans réseau.
                </p>
              </div>

              <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="font-black text-cyan-400 uppercase text-[11px] tracking-wider">
                  Partager un match entre parents
                </div>
                <p className="text-slate-300 text-[11px]">
                  À la fin d'un match ou depuis son détail, touchez <strong>Transmettre</strong> pour générer un <strong>QR Code</strong> ou un lien WhatsApp/AirDrop. L'autre parent ajoute le match en 1 clic sans écraser son propre historique.
                </p>
              </div>

              <div className="bg-slate-850/90 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="font-black text-orange-400 uppercase text-[11px] tracking-wider">
                  Sauvegarde JSON & Menu 5 clics
                </div>
                <p className="text-slate-300 text-[11px]">
                  • Utilisez <strong>💾 Backup</strong> dans <em>Profils</em> pour enregistrer une copie complète sur iCloud / Fichiers.<br />
                  • À l'import d'un fichier JSON, le mode <strong>Fusion intelligente</strong> combine vos données sans perte.<br />
                  • <strong>Astuce :</strong> 5 clics rapides sur le ballon 🏀 en haut à gauche ouvrent le menu rapide (fusion, rechargement du code, snapshot de secours).
                </p>
              </div>
            </>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-750 text-white text-xs font-bold rounded-xl transition"
          >
            J'ai compris
          </button>
        </div>
      </div>
    </div>
  );
}
