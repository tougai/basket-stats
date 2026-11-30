import * as XLSX from 'xlsx';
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
  getCategory,
  parseMatchDate
} from './formulas';

/**
 * Normalise l'affichage de la date au format français standard DD/MM/YYYY
 * quel que soit le format source (ISO, français avec tirets, numéro de série Excel, timestamp).
 */
function formatDateDisplay(dateVal) {
  if (!dateVal) return '';
  const ts = parseMatchDate(dateVal);
  if (!ts) return String(dateVal);
  const d = new Date(ts);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Exporte les matchs d'un joueur sous forme de classeur Excel .xlsx
 * - Ordre chronologique strict : du match le plus ancien au plus récent (contrairement à l'interface)
 * - Feuilles de saisons ordonnées chronologiquement
 * - Séances de shoot ordonnées chronologiquement
 * - Pourcentages stockés sous forme décimale avec format d'affichage '0.0%' (calculs et moyennes possibles)
 * - Catégories fidèles avec emoji (🟢 Bon, 🟡 Moyen, 🔴 Faible, etc.)
 * - 100% compatible Google Sheets, Excel, Apple Numbers et LibreOffice (sans sur-ingénierie ni corruption)
 */
export function exportMatchesToExcel(player, matches = [], workouts = []) {
  const wb = XLSX.utils.book_new();

  // 1. Regroupement des matchs par saison
  const seasonsMap = {};
  matches.forEach(m => {
    const s = m.season || '2025-2026';
    if (!seasonsMap[s]) seasonsMap[s] = [];
    seasonsMap[s].push(m);
  });

  if (Object.keys(seasonsMap).length === 0) {
    seasonsMap['2025-2026'] = [];
  }

  // 2. Tri chronologique ascendant des saisons (ex: 2024-2025 avant 2025-2026)
  const sortedSeasonNames = Object.keys(seasonsMap).sort((a, b) => a.localeCompare(b));

  sortedSeasonNames.forEach(seasonName => {
    // Tri chronologique ascendant des matchs : DU PLUS ANCIEN (en haut) AU PLUS RÉCENT (en bas)
    const seasonMatches = [...seasonsMap[seasonName]].sort((a, b) => {
      const timeA = parseMatchDate(a.date);
      const timeB = parseMatchDate(b.date);
      if (timeA && timeB && timeA !== timeB) return timeA - timeB;
      if (!timeA && timeB) return 1;
      if (timeA && !timeB) return -1;
      return (a.id || '').localeCompare(b.id || '');
    });

    const sheetData = [];

    // En-têtes : Colonnes A à U (historiques) + V à AF (statistiques avancées)
    sheetData.push([
      'Date',            // A
      'Type',            // B
      'Adversaire',      // C
      'Résultat',        // D
      'Minutes',         // E
      '% min',           // F
      'Points',          // G
      '% points',        // H
      'Valeur Ajoutee',  // I
      '2PT',             // J
      '3PT',             // K
      'FT',              // L
      'Reb (Tot)',       // M
      'DREB',            // N
      'AST',             // O
      'STL',             // P
      'DEF',             // Q
      'PF',              // R
      'Efficiency',      // S
      'Quick Score',     // T
      'Categorie',       // U
      '2PT Tentés',      // V
      '2PT %',           // W
      '3PT Tentés',      // X
      '3PT %',           // Y
      'LF Tentés',       // Z
      'LF %',            // AA
      'FG %',            // AB
      'Éval FIBA',       // AC
      'OREB',            // AD
      'TO',              // AE
      'Commentaires'     // AF
    ]);

    seasonMatches.forEach(m => {
      const status = getMatchPlayStatus(m);
      const minutes = parseInt(m.minutes, 10) || 0;
      const parsedRes = parseResult(m.result);
      const points = (m.points !== undefined && m.points !== null && m.points !== '')
        ? (parseInt(m.points, 10) || 0)
        : calculatePoints(m.pts2Made, m.pts3Made, m.ftMade);
      const matchDuration = m.matchDuration || 40;
      const shooting = calculateMatchShootingStats(m);
      const fibaEval = calculateFibaEvaluation(m);
      const { reb, dreb, oreb } = resolveRebounds(m);
      const to = parseInt(m.to, 10) || 0;

      // Pourcentages numériques réels (décimaux) pour autoriser calculs & moyennes dans Google Sheets / Excel
      const minPct =
        status === 'played'
          ? Number(calculateMinPercentage(minutes, matchDuration).toFixed(4))
          : status === 'pending_minutes'
          ? 'À saisir'
          : 'Pas joué';

      const ptsPct =
        status === 'absent'
          ? 'Pas joué'
          : parsedRes.teamScore > 0
          ? Number(calculatePointsPercentage(points, parsedRes.teamScore).toFixed(4))
          : 0;

      const va =
        status === 'played'
          ? (parsedRes.teamScore > 0 ? calculateValeurAjoutee(points, parsedRes.teamScore, minutes, matchDuration) : '')
          : status === 'pending_minutes'
          ? 'À saisir'
          : 'Pas joué';

      const eff = status !== 'absent' ? calculateEfficiency(m) : 'Pas joué';
      const qs = status !== 'absent' ? calculateQuickScore(m) : 'Pas joué';

      // Catégorie avec emoji (🟢 Bon, 🟡 Moyen, 🔴 Faible, ⭐ Excellent, ⚪ Pas joué)
      const catObj = getCategory(qs, minutes, m);
      const cat = catObj?.emoji ? `${catObj.emoji} ${catObj.label}` : (catObj?.label || '');

      sheetData.push([
        formatDateDisplay(m.date),
        m.type || '',
        m.opponent || '',
        m.result || '',
        minutes,
        minPct,
        points,
        ptsPct,
        va,
        shooting.pts2Made,
        shooting.pts3Made,
        shooting.ftMade,
        reb,
        dreb,
        parseInt(m.ast, 10) || 0,
        parseInt(m.stl, 10) || 0,
        parseInt(m.def, 10) || 0,
        parseInt(m.pf, 10) || 0,
        eff,
        qs,
        cat,
        shooting.tracked ? shooting.pts2Att : '',
        shooting.pts2Pct !== null ? Number((shooting.pts2Pct / 100).toFixed(4)) : '',
        shooting.tracked ? shooting.pts3Att : '',
        shooting.pts3Pct !== null ? Number((shooting.pts3Pct / 100).toFixed(4)) : '',
        shooting.tracked ? shooting.ftAtt : '',
        shooting.ftPct !== null ? Number((shooting.ftPct / 100).toFixed(4)) : '',
        shooting.fgPct !== null ? Number((shooting.fgPct / 100).toFixed(4)) : '',
        fibaEval !== null ? fibaEval : '',
        oreb,
        to,
        m.notes || ''
      ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(sheetData);

    // Appliquer le format d'affichage pourcentage ('0.0%') sur les colonnes numériques appropriées
    // Colonnes : F (% min), H (% points), W (2PT %), Y (3PT %), AA (LF %), AB (FG %)
    const pctCols = ['F', 'H', 'W', 'Y', 'AA', 'AB'];
    for (let r = 2; r <= sheetData.length; r++) {
      pctCols.forEach(col => {
        const cellRef = `${col}${r}`;
        const cell = ws[cellRef];
        if (cell && typeof cell.v === 'number') {
          cell.z = '0.0%';
        }
      });
    }

    ws['!cols'] = [
      { wch: 12 }, // A Date
      { wch: 20 }, // B Type
      { wch: 18 }, // C Adversaire
      { wch: 14 }, // D Résultat
      { wch: 10 }, // E Minutes
      { wch: 10 }, // F % min
      { wch: 10 }, // G Points
      { wch: 10 }, // H % points
      { wch: 15 }, // I Valeur Ajoutée
      { wch: 8 },  // J 2PT
      { wch: 8 },  // K 3PT
      { wch: 8 },  // L FT
      { wch: 10 }, // M Reb (Tot)
      { wch: 8 },  // N DREB
      { wch: 8 },  // O AST
      { wch: 8 },  // P STL
      { wch: 8 },  // Q DEF
      { wch: 8 },  // R PF
      { wch: 12 }, // S Efficiency
      { wch: 12 }, // T Quick Score
      { wch: 15 }, // U Catégorie
      { wch: 11 }, // V 2PT Tentés
      { wch: 9 },  // W 2PT %
      { wch: 11 }, // X 3PT Tentés
      { wch: 9 },  // Y 3PT %
      { wch: 11 }, // Z LF Tentés
      { wch: 9 },  // AA LF %
      { wch: 9 },  // AB FG %
      { wch: 11 }, // AC Éval FIBA
      { wch: 8 },  // AD OREB
      { wch: 8 },  // AE TO
      { wch: 25 }  // AF Commentaires
    ];

    const cleanSheetName = `${player.team || 'U15'} ${seasonName}`.slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, cleanSheetName);
  });

  // 3. Onglet Séances de shoot (tri chronologique ascendant)
  if (workouts && workouts.length > 0) {
    const sortedWorkouts = [...workouts].sort((a, b) => {
      const timeA = parseMatchDate(a.date);
      const timeB = parseMatchDate(b.date);
      if (timeA !== timeB) return timeA - timeB;
      return (a.id || '').localeCompare(b.id || '');
    });

    const workoutData = [
      ['Date', 'Atelier', 'Tirs Réussis', 'Tirs Ratés', 'Total Tirs', '% Réussite', 'Durée (min)', 'Remarques']
    ];

    sortedWorkouts.forEach(w => {
      const pct = (w.percentage !== undefined && w.percentage !== null)
        ? Number((w.percentage / 100).toFixed(4))
        : 0;

      workoutData.push([
        formatDateDisplay(w.date),
        w.title || w.category || '',
        w.made || 0,
        w.missed || 0,
        (w.made || 0) + (w.missed || 0),
        pct,
        w.durationMinutes || '',
        w.notes || ''
      ]);
    });

    const wsWorkouts = XLSX.utils.aoa_to_sheet(workoutData);

    // Appliquer le format pourcentage sur la colonne F (% Réussite)
    for (let r = 2; r <= workoutData.length; r++) {
      const cell = wsWorkouts[`F${r}`];
      if (cell && typeof cell.v === 'number') {
        cell.z = '0.0%';
      }
    }

    wsWorkouts['!cols'] = [
      { wch: 12 }, { wch: 25 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 30 }
    ];
    XLSX.utils.book_append_sheet(wb, wsWorkouts, 'Séances de Shoot');
  }

  // 4. Téléchargement direct (100% universel et supporté par Google Sheets)
  const playerName = (player?.name || 'joueur').toLowerCase().replace(/\s+/g, '_');
  const fileName = `stats_basket_${playerName}_${new Date().toISOString().slice(0, 10)}.xlsx`;

  XLSX.writeFile(wb, fileName);

  return wb;
}
