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
  getCategory
} from './formulas';

/**
 * Exporte les matchs d'un joueur sous forme de classeur Excel .xlsx
 * en conservant les 21 colonnes historiques A-U et en ajoutant les colonnes V-AC d'adresse aux tirs.
 */
export function exportMatchesToExcel(player, matches = [], workouts = []) {
  const wb = XLSX.utils.book_new();

  const seasonsMap = {};
  matches.forEach(m => {
    const s = m.season || '2025-2026';
    if (!seasonsMap[s]) seasonsMap[s] = [];
    seasonsMap[s].push(m);
  });

  if (Object.keys(seasonsMap).length === 0) {
    seasonsMap['2025-2026'] = [];
  }

  Object.keys(seasonsMap).sort().reverse().forEach(seasonName => {
    const seasonMatches = seasonsMap[seasonName];
    const sheetData = [];

    // En-têtes : Colonnes A à U + V à AC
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
      const points = (m.points !== undefined && m.points !== null)
        ? (parseInt(m.points, 10) || 0)
        : calculatePoints(m.pts2Made, m.pts3Made, m.ftMade);
      const matchDuration = m.matchDuration || 40;
      const shooting = calculateMatchShootingStats(m);
      const fibaEval = calculateFibaEvaluation(m);
      const { reb, dreb, oreb } = resolveRebounds(m);
      const to = parseInt(m.to, 10) || 0;

      const minPct =
        status === 'played'
          ? Number((calculateMinPercentage(minutes, matchDuration) * 100).toFixed(1)) + '%'
          : status === 'pending_minutes'
          ? 'À saisir'
          : 'Pas joué';

      const ptsPct =
        status === 'absent'
          ? 'Pas joué'
          : parsedRes.teamScore > 0
          ? Number((calculatePointsPercentage(points, parsedRes.teamScore) * 100).toFixed(1)) + '%'
          : '0%';

      const va =
        status === 'played'
          ? calculateValeurAjoutee(points, parsedRes.teamScore, minutes, matchDuration)
          : status === 'pending_minutes'
          ? 'À saisir'
          : 'Pas joué';

      const eff = status !== 'absent' ? calculateEfficiency(m) : 'Pas joué';
      const qs = status !== 'absent' ? calculateQuickScore(m) : 'Pas joué';
      const cat = getCategory(qs, minutes, m).label;

      sheetData.push([
        m.date || '',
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
        shooting.pts2Pct !== null ? `${shooting.pts2Pct}%` : '',
        shooting.tracked ? shooting.pts3Att : '',
        shooting.pts3Pct !== null ? `${shooting.pts3Pct}%` : '',
        shooting.tracked ? shooting.ftAtt : '',
        shooting.ftPct !== null ? `${shooting.ftPct}%` : '',
        shooting.fgPct !== null ? `${shooting.fgPct}%` : '',
        fibaEval !== null ? fibaEval : '',
        oreb,
        to,
        m.notes || ''
      ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws['!cols'] = [
      { wch: 12 }, { wch: 20 }, { wch: 18 }, { wch: 14 }, { wch: 10 },
      { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 15 }, { wch: 8 },
      { wch: 8 }, { wch: 8 }, { wch: 10 }, { wch: 8 }, { wch: 8 },
      { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 12 }, { wch: 12 },
      { wch: 14 }, { wch: 11 }, { wch: 9 }, { wch: 11 }, { wch: 9 },
      { wch: 11 }, { wch: 9 }, { wch: 9 }, { wch: 11 }, { wch: 8 }, { wch: 8 },
      { wch: 25 }
    ];

    const cleanSheetName = `${player.team || 'U15'} ${seasonName}`.slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, cleanSheetName);
  });

  if (workouts && workouts.length > 0) {
    const workoutData = [
      ['Date', 'Atelier', 'Tirs Réussis', 'Tirs Ratés', 'Total Tirs', '% Réussite', 'Durée (min)', 'Remarques']
    ];

    workouts.forEach(w => {
      workoutData.push([
        w.date || '',
        w.title || w.category || '',
        w.made || 0,
        w.missed || 0,
        (w.made || 0) + (w.missed || 0),
        `${w.percentage || 0}%`,
        w.durationMinutes || '',
        w.notes || ''
      ]);
    });

    const wsWorkouts = XLSX.utils.aoa_to_sheet(workoutData);
    wsWorkouts['!cols'] = [
      { wch: 12 }, { wch: 25 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 30 }
    ];
    XLSX.utils.book_append_sheet(wb, wsWorkouts, 'Séances de Shoot');
  }

  const fileName = `stats_basket_${player.name.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
