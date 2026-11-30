/**
 * Formules de calcul basketball conformes au modèle Google Sheets
 * et métriques avancées d'adresse aux tirs.
 */

/**
 * Calcule le total des points marqués
 */
export function calculatePoints(pts2Made = 0, pts3Made = 0, ftMade = 0) {
  const p2 = parseInt(pts2Made, 10) || 0;
  const p3 = parseInt(pts3Made, 10) || 0;
  const ft = parseInt(ftMade, 10) || 0;
  return (p2 * 2) + (p3 * 3) + ft;
}

/**
 * Formate le score d'un match ("73-44 W", "59-72 L", "24-24 N")
 */
export function formatMatchResult(teamScore, oppScore) {
  const hasTeam = teamScore !== '' && teamScore !== null && teamScore !== undefined;
  const hasOpp = oppScore !== '' && oppScore !== null && oppScore !== undefined;
  if (!hasTeam && !hasOpp) return '';

  const t = parseInt(teamScore, 10) || 0;
  const o = parseInt(oppScore, 10) || 0;
  if (t === 0 && o === 0) return '';

  const outcome = t > o ? 'W' : t < o ? 'L' : 'N';
  return `${t}-${o} ${outcome}`;
}

/**
 * Analyse une date sous n'importe quel format (DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD,
 * numéro de série Excel 45913, timestamp unix, Date) et retourne un timestamp millisecondes UTC
 * pour un tri chronologique 100% fiable et cohérent.
 */
export function parseMatchDate(dateVal) {
  if (dateVal === null || dateVal === undefined || dateVal === '') return 0;

  // 1. Déjà un objet Date valide
  if (dateVal instanceof Date) {
    const t = dateVal.getTime();
    return isNaN(t) ? 0 : t;
  }

  // 2. Nombre : Timestamp unix (ms ou s) OU numéro de série Excel (ex: 45913)
  if (typeof dateVal === 'number') {
    if (isNaN(dateVal) || dateVal <= 0) return 0;
    // Numéro de série Excel (entre 10 000 et 100 000 -> années 1927 à 2173)
    if (dateVal > 10000 && dateVal < 100000) {
      return Math.round((dateVal - 25569) * 86400 * 1000);
    }
    // Timestamp en secondes
    if (dateVal > 100000 && dateVal < 10000000000) {
      return dateVal * 1000;
    }
    // Timestamp en millisecondes
    return dateVal;
  }

  if (typeof dateVal !== 'string') return 0;
  const trimmed = dateVal.trim();
  if (!trimmed) return 0;

  // Numéro de série Excel stocké sous forme de chaîne numérique (ex: "45913")
  if (/^\d{5}$/.test(trimmed)) {
    const num = parseInt(trimmed, 10);
    return Math.round((num - 25569) * 86400 * 1000);
  }

  // Timestamp numérique sous forme de chaîne (ex: "1732958400000")
  if (/^\d{10,13}$/.test(trimmed)) {
    const num = parseInt(trimmed, 10);
    return trimmed.length === 10 ? num * 1000 : num;
  }

  // Format français avec séparateur (/, -, .): DD/MM/YYYY ou DD-MM-YYYY ou DD/MM/YY
  const frMatch = trimmed.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
  if (frMatch) {
    const day = parseInt(frMatch[1], 10);
    const month = parseInt(frMatch[2], 10) - 1;
    let year = parseInt(frMatch[3], 10);
    if (year < 100) year += 2000;
    return Date.UTC(year, month, day);
  }

  // Format ISO : YYYY-MM-DD ou YYYY/MM/DD
  const isoMatch = trimmed.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    return Date.UTC(year, month, day);
  }

  const parsed = new Date(trimmed).getTime();
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Analyse une chaîne de résultat (ex: "73-44 W", "61-62 L", "24-24 N")
 */
export function parseResult(resultStr = '') {
  if (!resultStr || typeof resultStr !== 'string') {
    return { teamScore: 0, opponentScore: 0, isWin: null, isDraw: false, raw: '' };
  }

  const clean = resultStr.trim();
  const match = clean.match(/^(\d+)\s*[-/]\s*(\d+)(?:\s*([WLNDwlnd]))?/);
  if (!match) {
    return { teamScore: 0, opponentScore: 0, isWin: null, isDraw: false, raw: clean };
  }

  const teamScore = parseInt(match[1], 10) || 0;
  const opponentScore = parseInt(match[2], 10) || 0;
  const letter = match[3] ? match[3].toUpperCase() : null;

  let isWin = null;
  let isDraw = false;

  if (letter === 'W') {
    isWin = true;
  } else if (letter === 'L') {
    isWin = false;
  } else if (letter === 'N' || letter === 'D') {
    isWin = null;
    isDraw = true;
  } else if (teamScore > 0 || opponentScore > 0) {
    if (teamScore > opponentScore) isWin = true;
    else if (teamScore < opponentScore) isWin = false;
    else isDraw = true;
  }

  return { teamScore, opponentScore, isWin, isDraw, raw: clean };
}

/**
 * Résout de manière cohérente les rebonds totaux, défensifs (DREB) et offensifs (OREB)
 * avec rétrocompatibilité sur les matchs historiques où seul `reb` et `dreb` étaient stockés.
 */
export function resolveRebounds(match = {}) {
  if (!match || typeof match !== 'object') {
    return { reb: 0, dreb: 0, oreb: 0 };
  }

  if (match.oreb !== undefined && match.oreb !== null) {
    const oreb = Math.max(0, parseInt(match.oreb, 10) || 0);
    const dreb = Math.max(0, parseInt(match.dreb, 10) || 0);
    return { reb: dreb + oreb, dreb, oreb };
  }

  const reb = Math.max(0, parseInt(match.reb, 10) || 0);
  const dreb = Math.min(reb, Math.max(0, parseInt(match.dreb, 10) || 0));
  const oreb = Math.max(0, reb - dreb);
  return { reb, dreb, oreb };
}

/**
 * Calcule le ratio Passes Décisives / Pertes de balle (AST / TO)
 */
export function calculateAstToRatio(ast = 0, to = 0) {
  const a = parseInt(ast, 10) || 0;
  const t = parseInt(to, 10) || 0;
  if (t > 0) return Number((a / t).toFixed(2));
  if (a > 0) return a;
  return null;
}

/**
 * Détermine l'état de participation d'un joueur sur un match :
 * - 'played' : temps de jeu saisi (> 0 min)
 * - 'pending_minutes' : match joué (stats saisies), temps de jeu officiel en attente (0 min)
 * - 'absent' : joueur absent / pas joué
 */
export function getMatchPlayStatus(match = {}) {
  if (!match) return 'absent';
  if (match.didNotPlay === true) return 'absent';

  const minutes = parseInt(match.minutes, 10) || 0;
  if (minutes > 0) return 'played';

  const hasStats =
    (parseInt(match.points, 10) || 0) > 0 ||
    (parseInt(match.pts2Made, 10) || 0) > 0 ||
    (parseInt(match.pts3Made, 10) || 0) > 0 ||
    (parseInt(match.ftMade, 10) || 0) > 0 ||
    (parseInt(match.pts2Missed, 10) || 0) > 0 ||
    (parseInt(match.pts3Missed, 10) || 0) > 0 ||
    (parseInt(match.ftMissed, 10) || 0) > 0 ||
    (parseInt(match.reb, 10) || 0) > 0 ||
    (parseInt(match.dreb, 10) || 0) > 0 ||
    (parseInt(match.oreb, 10) || 0) > 0 ||
    (parseInt(match.ast, 10) || 0) > 0 ||
    (parseInt(match.stl, 10) || 0) > 0 ||
    (parseInt(match.def, 10) || 0) > 0 ||
    (parseInt(match.to, 10) || 0) > 0 ||
    (parseInt(match.pf, 10) || 0) > 0;

  return hasStats ? 'pending_minutes' : 'absent';
}

/**
 * Indique si les tirs manqués ont été suivis sur ce match.
 * Important : les 29 matchs historiques n'ont pas ces champs et retournent false.
 */
export function hasTrackedShots(match = {}) {
  if (!match) return false;
  if (match.shotsTracked === true) return true;
  return (
    (match.pts2Missed !== undefined && match.pts2Missed !== null) ||
    (match.pts3Missed !== undefined && match.pts3Missed !== null) ||
    (match.ftMissed !== undefined && match.ftMissed !== null)
  );
}

/**
 * Calcule les statistiques détaillées d'adresse aux tirs pour un match
 */
export function calculateMatchShootingStats(match = {}) {
  const tracked = hasTrackedShots(match);
  const pts2Made = parseInt(match?.pts2Made, 10) || 0;
  const pts3Made = parseInt(match?.pts3Made, 10) || 0;
  const ftMade = parseInt(match?.ftMade, 10) || 0;

  const pts2Missed = tracked ? (parseInt(match?.pts2Missed, 10) || 0) : 0;
  const pts3Missed = tracked ? (parseInt(match?.pts3Missed, 10) || 0) : 0;
  const ftMissed = tracked ? (parseInt(match?.ftMissed, 10) || 0) : 0;

  const pts2Att = pts2Made + pts2Missed;
  const pts3Att = pts3Made + pts3Missed;
  const ftAtt = ftMade + ftMissed;

  const fgMade = pts2Made + pts3Made;
  const fgAtt = pts2Att + pts3Att;
  const totalMissed = tracked ? (pts2Missed + pts3Missed + ftMissed) : 0;

  const pct = (made, att) => (!tracked || att <= 0) ? null : Number(((made / att) * 100).toFixed(1));

  const pts = (match?.points !== undefined && match?.points !== null && match?.points !== '')
    ? (parseInt(match.points, 10) || 0)
    : calculatePoints(pts2Made, pts3Made, ftMade);

  const efgPct = (!tracked || fgAtt <= 0)
    ? null
    : Number((((fgMade + 0.5 * pts3Made) / fgAtt) * 100).toFixed(1));

  const tsDenom = 2 * (fgAtt + 0.44 * ftAtt);
  const tsPct = (!tracked || tsDenom <= 0)
    ? null
    : Number(((pts / tsDenom) * 100).toFixed(1));

  return {
    tracked,
    fgMade,
    fgAtt,
    fgPct: pct(fgMade, fgAtt),
    pts2Made,
    pts2Missed,
    pts2Att,
    pts2Pct: pct(pts2Made, pts2Att),
    pts3Made,
    pts3Missed,
    pts3Att,
    pts3Pct: pct(pts3Made, pts3Att),
    ftMade,
    ftMissed,
    ftAtt,
    ftPct: pct(ftMade, ftAtt),
    efgPct,
    tsPct,
    totalMissed
  };
}

/**
 * Calcule le % de temps de jeu (% min)
 */
export function calculateMinPercentage(minutes = 0, matchDuration = 40) {
  const min = parseFloat(minutes) || 0;
  const dur = parseFloat(matchDuration) || 40;
  if (min <= 0 || dur <= 0) return 0;
  return min / dur;
}

/**
 * Calcule le % de points par rapport au score total de l'équipe
 */
export function calculatePointsPercentage(points = 0, teamScore = 0) {
  const pts = parseFloat(points) || 0;
  const total = parseFloat(teamScore) || 0;
  if (pts <= 0 || total <= 0) return 0;
  return pts / total;
}

/**
 * Calcule la Valeur Ajoutée (Efficacité offensive normalisée au temps de jeu)
 * Formule du tableur : ROUND(((Points / (ScoreEquipe / 5)) / (Minutes / Duree)) * 100, 0)
 */
export function calculateValeurAjoutee(points = 0, teamScore = 0, minutes = 0, matchDuration = 40) {
  const pts = parseFloat(points) || 0;
  const totalScore = parseFloat(teamScore) || 0;
  const min = parseFloat(minutes) || 0;
  const dur = parseFloat(matchDuration) || 40;

  if (min <= 0 || totalScore <= 0 || dur <= 0) return 0;

  const expectedScorePerPlayer = totalScore / 5;
  if (expectedScorePerPlayer <= 0) return 0;

  const scoringRatio = pts / expectedScorePerPlayer;
  const timeRatio = min / dur;

  if (timeRatio <= 0) return 0;

  return Math.round((scoringRatio / timeRatio) * 100);
}

/**
 * Lit les points d'un match de manière fiable (accepte 0 explicite)
 */
function resolveMatchPoints(match = {}) {
  if (match.points !== undefined && match.points !== null && match.points !== '') {
    return parseInt(match.points, 10) || 0;
  }
  return calculatePoints(match.pts2Made, match.pts3Made, match.ftMade);
}

/**
 * Calcule l'évaluation (Efficiency simplifiée du modèle historique)
 * Formule : Points + RebTot + AST + STL + DEF - PF
 */
export function calculateEfficiency(match = {}) {
  const pts = resolveMatchPoints(match);
  const { reb } = resolveRebounds(match);
  const ast = parseInt(match.ast, 10) || 0;
  const stl = parseInt(match.stl, 10) || 0;
  const def = parseInt(match.def, 10) || 0;
  const pf = parseInt(match.pf, 10) || 0;

  return pts + reb + ast + stl + def - pf;
}

/**
 * Calcule l'évaluation FIBA officielle (déduisant les tirs manqués et balles perdues) lorsque les tirs sont suivis.
 * Formule officielle FIBA (EFF) : (Pts + REB + AST + STL + DEF) - (Tirs ratés + LF ratés + TO)
 */
export function calculateFibaEvaluation(match = {}) {
  if (!hasTrackedShots(match)) return null;
  const pts = resolveMatchPoints(match);
  const { reb } = resolveRebounds(match);
  const ast = parseInt(match.ast, 10) || 0;
  const stl = parseInt(match.stl, 10) || 0;
  const def = parseInt(match.def, 10) || 0;
  const to = parseInt(match.to, 10) || 0;
  const shooting = calculateMatchShootingStats(match);
  return pts + reb + ast + stl + def - shooting.totalMissed - to;
}

/**
 * Calcule le Quick Score brut (sans normalisation par durée de match)
 * Formule : Points + RebTot + (AST * 2) + (STL * 2) + (DEF * 2) - (TO * 2) - PF
 */
export function calculateQuickScore(match = {}) {
  const pts = resolveMatchPoints(match);
  const { reb } = resolveRebounds(match);
  const ast = parseInt(match.ast, 10) || 0;
  const stl = parseInt(match.stl, 10) || 0;
  const def = parseInt(match.def, 10) || 0;
  const to = parseInt(match.to, 10) || 0;
  const pf = parseInt(match.pf, 10) || 0;

  return pts + reb + (ast * 2) + (stl * 2) + (def * 2) - (to * 2) - pf;
}

/**
 * Détermine la catégorie de performance d'après l'échelle officielle FIBA :
 * - < 5     : Faible (faible contribution statistique)
 * - 5 à 10  : Correct
 * - 10 à 15 : Bon match
 * - 15 à 20 : Très bon
 * - 20 à 25 : Excellent
 * - 25 à 30 : Remarquable (performance remarquable)
 * - 30 et + : Exceptionnel (match exceptionnel)
 */
export function getFibaCategory(fibaEval = 0) {
  const val = parseFloat(fibaEval) || 0;

  if (val < 5) {
    return {
      label: 'Faible',
      emoji: '🔴',
      color: 'red',
      source: 'FIBA',
      badgeClass: 'bg-red-500/10 text-red-400 border-red-500/30',
      pillClass: 'bg-red-500 text-white'
    };
  }
  if (val < 10) {
    return {
      label: 'Correct',
      emoji: '🟡',
      color: 'yellow',
      source: 'FIBA',
      badgeClass: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
      pillClass: 'bg-amber-500 text-slate-900'
    };
  }
  if (val < 15) {
    return {
      label: 'Bon match',
      emoji: '🟢',
      color: 'emerald',
      source: 'FIBA',
      badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
      pillClass: 'bg-emerald-500 text-white'
    };
  }
  if (val < 20) {
    return {
      label: 'Très bon',
      emoji: '🟢',
      color: 'teal',
      source: 'FIBA',
      badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/35',
      pillClass: 'bg-teal-500 text-slate-950 font-bold'
    };
  }
  if (val < 25) {
    return {
      label: 'Excellent',
      emoji: '⭐',
      color: 'cyan',
      source: 'FIBA',
      badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
      pillClass: 'bg-cyan-500 text-slate-950 font-bold'
    };
  }
  if (val < 30) {
    return {
      label: 'Remarquable',
      emoji: '🔥',
      color: 'purple',
      source: 'FIBA',
      badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
      pillClass: 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-bold'
    };
  }

  return {
    label: 'Exceptionnel',
    emoji: '👑',
    color: 'gold',
    source: 'FIBA',
    badgeClass: 'bg-amber-400/20 text-amber-200 border-amber-400/50',
    pillClass: 'bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 text-slate-950 font-black'
  };
}

/**
 * Détermine la catégorie de performance :
 * - Utilise l'échelle officielle FIBA lorsque les tirs ratés sont suivis sur le match
 * - Conserve l'échelle Quick Score (QS) pour les matchs historiques sans suivi des ratés
 */
export function getCategory(quickScore = 0, minutes = 1, match = null) {
  const status = match ? getMatchPlayStatus(match) : ((parseInt(minutes, 10) || 0) === 0 ? 'absent' : 'played');
  if (status === 'absent') {
    return {
      label: 'Pas joué',
      emoji: '⚪',
      color: 'gray',
      source: null,
      badgeClass: 'bg-slate-800 text-slate-400 border-slate-700',
      pillClass: 'bg-slate-700 text-slate-300'
    };
  }

  if (match && hasTrackedShots(match)) {
    const fibaEval = calculateFibaEvaluation(match);
    if (fibaEval !== null) {
      return getFibaCategory(fibaEval);
    }
  }

  const qs = parseInt(quickScore, 10) || 0;

  if (qs <= 10) {
    return {
      label: 'Faible',
      emoji: '🔴',
      color: 'red',
      source: 'QS',
      badgeClass: 'bg-red-500/10 text-red-400 border-red-500/30',
      pillClass: 'bg-red-500 text-white'
    };
  }
  if (qs <= 20) {
    return {
      label: 'Moyen',
      emoji: '🟡',
      color: 'yellow',
      source: 'QS',
      badgeClass: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
      pillClass: 'bg-amber-500 text-slate-900'
    };
  }
  if (qs <= 30) {
    return {
      label: 'Bon',
      emoji: '🟢',
      color: 'emerald',
      source: 'QS',
      badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
      pillClass: 'bg-emerald-500 text-white'
    };
  }
  if (qs <= 40) {
    return {
      label: 'Très bon',
      emoji: '🟢',
      color: 'green',
      source: 'QS',
      badgeClass: 'bg-teal-500/10 text-teal-300 border-teal-500/30',
      pillClass: 'bg-teal-500 text-slate-950 font-bold'
    };
  }

  return {
    label: 'Excellent',
    emoji: '⭐',
    color: 'purple',
    source: 'QS',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    pillClass: 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-bold'
  };
}

/**
 * Retourne les seuils de couleur adaptés à la discipline de tir
 */
export function getShootingThresholds(category = '') {
  const norm = String(category || '').toLowerCase();
  if (norm.includes('3')) {
    return { green: 45, amber: 35 };
  }
  if (norm.includes('lancer') || norm === 'lf' || norm === 'ft') {
    return { green: 75, amber: 60 };
  }
  if (
    norm.includes('mi-distance') ||
    norm.includes('flotteur') ||
    norm.includes('floater') ||
    norm.includes('2') ||
    norm === 'fg'
  ) {
    return { green: 55, amber: 40 };
  }
  return { green: 60, amber: 45 };
}

/**
 * Retourne les classes Tailwind et couleur hex selon le % et la catégorie de tir
 */
export function getShootingColorClasses(percentage = 0, category = '', total = 5) {
  const pct = parseFloat(percentage) || 0;
  const { green, amber } = getShootingThresholds(category);

  if (total < 1) {
    return {
      color: 'text-slate-400',
      badge: 'bg-slate-800 text-slate-300 border-slate-700',
      bar: 'from-slate-600 to-slate-500',
      hex: '#94A3B8',
      tier: 'neutral'
    };
  }

  if (pct >= green) {
    return {
      color: 'text-emerald-400',
      badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      bar: 'from-emerald-500 to-teal-400',
      hex: '#10B981',
      tier: 'hot'
    };
  }
  if (pct >= amber) {
    return {
      color: 'text-amber-400',
      badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      bar: 'from-amber-500 to-orange-400',
      hex: '#F59E0B',
      tier: 'solid'
    };
  }
  return {
    color: 'text-rose-400',
    badge: 'bg-red-500/15 text-red-400 border-red-500/30',
    bar: 'from-red-500 to-rose-400',
    hex: '#F97316',
    tier: 'work'
  };
}

/**
 * Calcule les statistiques d'un ensemble de tirs d'entraînement
 */
export function calculateShootingAccuracy(made = 0, missed = 0, category = '') {
  const m = parseInt(made, 10) || 0;
  const miss = parseInt(missed, 10) || 0;
  const total = m + miss;
  const percentage = total > 0 ? Math.round((m / total) * 1000) / 10 : 0;

  const styling = getShootingColorClasses(percentage, category, total);

  return {
    made: m,
    missed: miss,
    total,
    percentage,
    color: styling.color,
    badge: styling.badge,
    bar: styling.bar
  };
}
