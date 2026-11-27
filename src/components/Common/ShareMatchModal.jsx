import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { buildMatchShareUrl } from '../../utils/storageUtils';
import { QrCode, Share2, Copy, CheckCheck, X } from 'lucide-react';

export function ShareMatchModal({ match, player, onClose }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const shareUrl = match ? buildMatchShareUrl(match, player) : '';

  useEffect(() => {
    if (!shareUrl) return;
    QRCode.toDataURL(shareUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' }
    })
      .then(url => setQrDataUrl(url))
      .catch(err => console.error(err));
  }, [shareUrl]);

  if (!match) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignorer
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Match ${player?.name || ''} vs ${match.opponent || ''}`,
          text: `Voici les stats du match contre ${match.opponent || 'Adversaire'} (${match.points || 0} pts) — ouvre le lien pour l'ajouter à ton app !`,
          url: shareUrl
        });
      } catch {
        // Annulé
      }
    } else {
      handleCopy();
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150 modal-safe-overlay">
      <div className="bg-slate-900 border border-slate-750 w-full max-w-sm rounded-3xl p-5 text-center shadow-2xl relative space-y-3.5">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-11 h-11 rounded-2xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center mx-auto text-orange-400">
          <QrCode className="w-5 h-5" />
        </div>

        <div>
          <h3 className="text-base font-black text-white">Transmettre ce Match</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {match.opponent} ({match.date}) • {match.points || 0} pts
          </p>
        </div>

        <p className="text-[11px] text-slate-300 leading-relaxed bg-slate-850/90 border border-slate-800 rounded-2xl p-2.5">
          Scannez ce QR Code avec l'autre téléphone ou envoyez le lien par WhatsApp / AirDrop pour fusionner ce match sans rien écraser.
        </p>

        {qrDataUrl ? (
          <div className="bg-white p-3.5 rounded-2xl inline-block mx-auto shadow-xl">
            <img src={qrDataUrl} alt="QR Code Match" className="w-48 h-48 mx-auto" />
          </div>
        ) : (
          <div className="w-48 h-48 bg-slate-800 animate-pulse rounded-2xl mx-auto flex items-center justify-center text-xs text-slate-500">
            Génération...
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={handleNativeShare}
            className="py-2.5 bg-gradient-to-r from-orange-500 to-amber-600 active:scale-95 text-white font-black text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/20"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Envoyer lien</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="py-2.5 bg-slate-800 hover:bg-slate-750 active:scale-95 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 flex items-center justify-center gap-1.5"
          >
            {copied ? (
              <>
                <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copié !</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copier lien</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
