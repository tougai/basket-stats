import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  calculatePoints,
  calculateQuickScore,
  calculateFibaEvaluation,
  calculateValeurAjoutee,
  calculateMatchShootingStats,
  getMatchPlayStatus,
  getShootingColorClasses,
  resolveRebounds,
  calculateAstToRatio,
  getCategory,
  parseResult
} from '../../utils/formulas';
import {
  TrendingUp,
  Award,
  Flame,
  Target,
  Zap,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Shield
} from 'lucide-react';

function parseMatchDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return 0;
  const trimmed = dateStr.trim();
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/');
    if (parts.length === 3) {
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      let year = parseInt(parts[2], 10);
      if (year < 100) year += 2000;
      return new Date(year, month, day).getTime();
    }
  }
  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

export function ProgressionCharts({ onNavigateToMatch }) {
  const {
    activePlayer,
    activePlayerMatches,
    activePlayerWorkouts,
    seasons
  } = useApp();

  const availableSeasons = Array.from(
    new Set([...(seasons || []), ...activePlayerMatches.map(m => m.season).filter(Boolean)])
  ).sort().reverse();

  if (availableSeasons.length === 0) {
    availableSeasons.push('2026-2027');
  }

  const [selectedSeason, setSelectedSeason] = useState(availableSeasons[0] || 'ALL');
  const [selectedMetric, setSelectedMetric] = useState('points'); // 'points' | 'quickScore' | 'accuracy' | 'minutes' | 'va'
  const [accuracyType, setAccuracyType] = useState('fgPct'); // 'fgPct' | 'pts2Pct' | 'pts3Pct' | 'ftPct'
  const [selectedPointIndex, setSelectedPointIndex] = useState(null);

  const seasonMatches = activePlayerMatches.filter(m => {
    if (selectedSeason === 'ALL') return true;
    return m.season === selectedSeason;
  });

  // Exclure les matchs où le joueur était absent (aligné sur StatsDashboard)
  const playedChronologicalMatches = useMemo(() => {
    return [...seasonMatches]
      .filter(m => getMatchPlayStatus(m) !== 'absent')
      .sort((a, b) => parseMatchDate(a.date) - parseMatchDate(b.date));
  }, [seasonMatches]);

  const dataPoints = useMemo(() => {
    return playedChronologicalMatches.map((m, index) => {
      const status = getMatchPlayStatus(m);
      const pts = (m.points !== undefined && m.points !== null)
        ? (parseInt(m.points, 10) || 0)
        : calculatePoints(m.pts2Made, m.pts3Made, m.ftMade);
      const qs = calculateQuickScore({ ...m, points: pts });
      const fibaEval = calculateFibaEvaluation({ ...m, points: pts });
      const mins = parseInt(m.minutes, 10) || 0;
      const cat = getCategory(qs, mins, m);
      const parsed = parseResult(m.result);
      const va = status === 'played' && parsed.teamScore > 0
        ? calculateValeurAjoutee(pts, parsed.teamScore, mins, m.matchDuration || 40)
        : null;
      const sh = calculateMatchShootingStats(m);
      const { reb, dreb, oreb } = resolveRebounds(m);
      const to = parseInt(m.to, 10) || 0;

      return {
        index,
        id: m.id,
        date: m.date,
        opponent: m.opponent || `Match ${index + 1}`,
        status,
        points: pts,
        quickScore: qs,
        fibaEval,
        minutes: mins,
        va,
        matchDuration: m.matchDuration || 40,
        category: cat,
        result: m.result,
        isWin: parsed.isWin,
        isDraw: parsed.isDraw,
        pts2Made: sh.pts2Made,
        pts3Made: sh.pts3Made,
        ftMade: sh.ftMade,
        shooting: sh,
        fgPct: sh.fgPct,
        pts2Pct: sh.pts2Pct,
        pts3Pct: sh.pts3Pct,
        ftPct: sh.ftPct,
        reb,
        dreb,
        oreb,
        ast: parseInt(m.ast, 10) || 0,
        stl: parseInt(m.stl, 10) || 0,
        def: parseInt(m.def, 10) || 0,
        to
      };
    });
  }, [playedChronologicalMatches]);

  // Points filtrés selon la métrique active du graphique principal
  const chartPoints = useMemo(() => {
    if (selectedMetric === 'fibaEval') {
      return dataPoints.filter(p => p.fibaEval !== null && p.fibaEval !== undefined);
    }
    if (selectedMetric === 'accuracy') {
      return dataPoints.filter(p => p[accuracyType] !== null && p[accuracyType] !== undefined);
    }
    if (selectedMetric === 'minutes') {
      return dataPoints.filter(p => p.status === 'played' && p.minutes > 0);
    }
    if (selectedMetric === 'va') {
      return dataPoints.filter(p => p.va !== null && p.va !== undefined);
    }
    return dataPoints;
  }, [dataPoints, selectedMetric, accuracyType]);

  const totalMatches = dataPoints.length;
  const totalPoints = dataPoints.reduce((acc, p) => acc + p.points, 0);
  const avgPoints = totalMatches > 0 ? (totalPoints / totalMatches).toFixed(1) : '0.0';
  const totalQS = dataPoints.reduce((acc, p) => acc + p.quickScore, 0);
  const avgQS = totalMatches > 0 ? (totalQS / totalMatches).toFixed(1) : '0.0';

  const fibaPoints = dataPoints.filter(p => p.fibaEval !== null && p.fibaEval !== undefined);
  const avgFiba = fibaPoints.length > 0
    ? (fibaPoints.reduce((acc, p) => acc + p.fibaEval, 0) / fibaPoints.length).toFixed(1)
    : null;

  const timedPoints = dataPoints.filter(p => p.status === 'played' && p.minutes > 0);
  const avgMinutes = timedPoints.length > 0
    ? Number((timedPoints.reduce((acc, p) => acc + p.minutes, 0) / timedPoints.length).toFixed(1))
    : 0;

  const vaPoints = dataPoints.filter(p => p.va !== null);
  const avgVA = vaPoints.length > 0
    ? Math.round(vaPoints.reduce((acc, p) => acc + p.va, 0) / vaPoints.length)
    : 0;

  // Tendance sur les 3 derniers matchs joués
  let trendIcon = Minus;
  let trendColor = 'text-slate-400';
  let trendText = 'Stable';
  if (totalMatches >= 3) {
    const last3 = dataPoints.slice(-3);
    const last3Avg = last3.reduce((acc, p) => acc + p.points, 0) / 3;
    const diff = Number((last3Avg - parseFloat(avgPoints)).toFixed(1));
    if (diff > 0.5) {
      trendIcon = ArrowUpRight;
      trendColor = 'text-emerald-400';
      trendText = `+${diff} pts sur les 3 derniers`;
    } else if (diff < -0.5) {
      trendIcon = ArrowDownRight;
      trendColor = 'text-amber-400';
      trendText = `${diff} pts sur les 3 derniers`;
    } else {
      trendText = `En ligne avec la moyenne (${avgPoints})`;
    }
  }

  // Records Personnels complets sur la sélection
  const records = useMemo(() => {
    const bestOf = (field) =>
      dataPoints.reduce((best, p) => (p[field] > best.val ? { val: p[field], opponent: p.opponent, date: p.date } : best), {
        val: 0,
        opponent: 'Aucun',
        date: ''
      });
    const trackedFiba = dataPoints.filter(p => p.fibaEval !== null && p.fibaEval !== undefined);
    const bestFiba = trackedFiba.length > 0
      ? trackedFiba.reduce(
          (best, p) => (p.fibaEval > best.val ? { val: p.fibaEval, opponent: p.opponent, date: p.date } : best),
          { val: trackedFiba[0].fibaEval, opponent: trackedFiba[0].opponent, date: trackedFiba[0].date }
        )
      : null;

    return {
      points: bestOf('points'),
      fibaEval: bestFiba,
      quickScore: bestOf('quickScore'),
      ast: bestOf('ast'),
      reb: bestOf('reb'),
      stl: bestOf('stl'),
      def: bestOf('def'),
      pts3Made: bestOf('pts3Made')
    };
  }, [dataPoints]);

  // Répartition des points
  const total2Pt = dataPoints.reduce((acc, p) => acc + p.pts2Made * 2, 0);
  const total3Pt = dataPoints.reduce((acc, p) => acc + p.pts3Made * 3, 0);
  const totalFT = dataPoints.reduce((acc, p) => acc + p.ftMade, 0);
  const totalPointsBreakdown = total2Pt + total3Pt + totalFT;

  const pct2Pt = totalPointsBreakdown > 0 ? Math.round((total2Pt / totalPointsBreakdown) * 100) : 0;
  const pct3Pt = totalPointsBreakdown > 0 ? Math.round((total3Pt / totalPointsBreakdown) * 100) : 0;
  const pctFT = totalPointsBreakdown > 0 ? Math.round((totalFT / totalPointsBreakdown) * 100) : 0;

  // Pont Entraînement -> Match (3 Pts & Lancers Francs)
  const trainingVsMatchBridge = useMemo(() => {
    const sumWorkouts = (predicate) => {
      let made = 0;
      let total = 0;
      activePlayerWorkouts.filter(predicate).forEach(w => {
        made += parseInt(w.made, 10) || 0;
        total += parseInt(w.total, 10) || 0;
      });
      return { made, total, pct: total > 0 ? Number(((made / total) * 100).toFixed(1)) : null };
    };

    const train3 = sumWorkouts(w => w.category === '3 Points' || (w.title && w.title.includes('3 P')));
    const trainLF = sumWorkouts(w => w.category === 'Lancers Francs');

    let match3Made = 0;
    let match3Att = 0;
    let matchLfMade = 0;
    let matchLfAtt = 0;
    let matchFgMade = 0;
    let matchFgAtt = 0;

    dataPoints.forEach(p => {
      if (p.shooting.tracked) {
        match3Made += p.shooting.pts3Made;
        match3Att += p.shooting.pts3Att;
        matchLfMade += p.shooting.ftMade;
        matchLfAtt += p.shooting.ftAtt;
        matchFgMade += p.shooting.fgMade;
        matchFgAtt += p.shooting.fgAtt;
      }
    });

    const match3 = {
      made: match3Made,
      total: match3Att,
      pct: match3Att > 0 ? Number(((match3Made / match3Att) * 100).toFixed(1)) : null
    };
    const matchLF = {
      made: matchLfMade,
      total: matchLfAtt,
      pct: matchLfAtt > 0 ? Number(((matchLfMade / matchLfAtt) * 100).toFixed(1)) : null
    };
    const matchFG = {
      made: matchFgMade,
      total: matchFgAtt,
      pct: matchFgAtt > 0 ? Number(((matchFgMade / matchFgAtt) * 100).toFixed(1)) : null
    };

    return { train3, trainLF, match3, matchLF, matchFG };
  }, [activePlayerWorkouts, dataPoints]);

  // Comparateur Inter-Saisons (sur toutes les saisons du joueur actif)
  const seasonComparison = useMemo(() => {
    const playedAll = activePlayerMatches.filter(m => getMatchPlayStatus(m) !== 'absent' && m.season);
    const bySeason = {};
    playedAll.forEach(m => {
      if (!bySeason[m.season]) bySeason[m.season] = [];
      bySeason[m.season].push(m);
    });

    const sortedSeasonKeys = Object.keys(bySeason).sort().reverse();
    if (sortedSeasonKeys.length < 2) return null;

    const computeSummary = (list) => {
      const n = list.length;
      let pts = 0;
      let qs = 0;
      let fibaSum = 0;
      let fibaCount = 0;
      let reb = 0;
      let ast = 0;
      let stl = 0;
      let to = 0;
      let mins = 0;
      let timed = 0;
      let fgM = 0;
      let fgA = 0;

      list.forEach(m => {
        const p = (m.points !== undefined && m.points !== null)
          ? (parseInt(m.points, 10) || 0)
          : calculatePoints(m.pts2Made, m.pts3Made, m.ftMade);
        pts += p;
        qs += calculateQuickScore({ ...m, points: p });
        const fiba = calculateFibaEvaluation({ ...m, points: p });
        if (fiba !== null) {
          fibaSum += fiba;
          fibaCount += 1;
        }
        reb += resolveRebounds(m).reb;
        ast += parseInt(m.ast, 10) || 0;
        stl += parseInt(m.stl, 10) || 0;
        to += parseInt(m.to, 10) || 0;
        const mn = parseInt(m.minutes, 10) || 0;
        if (mn > 0) {
          mins += mn;
          timed += 1;
        }
        const sh = calculateMatchShootingStats(m);
        if (sh.tracked) {
          fgM += sh.fgMade;
          fgA += sh.fgAtt;
        }
      });

      return {
        count: n,
        ptsPerGame: Number((pts / n).toFixed(1)),
        qsPerGame: Number((qs / n).toFixed(1)),
        fibaPerGame: fibaCount > 0 ? Number((fibaSum / fibaCount).toFixed(1)) : null,
        rebPerGame: Number((reb / n).toFixed(1)),
        astPerGame: Number((ast / n).toFixed(1)),
        stlPerGame: Number((stl / n).toFixed(1)),
        toPerGame: Number((to / n).toFixed(1)),
        astToRatio: calculateAstToRatio(ast, to),
        minPerGame: timed > 0 ? Number((mins / timed).toFixed(1)) : null,
        fgPct: fgA > 0 ? Number(((fgM / fgA) * 100).toFixed(1)) : null
      };
    };

    const currentKey = sortedSeasonKeys[0];
    const prevKey = sortedSeasonKeys[1];
    return {
      currentKey,
      prevKey,
      current: computeSummary(bySeason[currentKey]),
      prev: computeSummary(bySeason[prevKey])
    };
  }, [activePlayerMatches]);

  // Profil de jeu 5 Axes
  const fiveAxes = useMemo(() => {
    if (totalMatches === 0) return [];
    const avgPtsNum = parseFloat(avgPoints) || 0;
    const avgReb = dataPoints.reduce((a, p) => a + p.reb, 0) / totalMatches;
    const avgAst = dataPoints.reduce((a, p) => a + p.ast, 0) / totalMatches;
    const avgDefImpact = dataPoints.reduce((a, p) => a + p.stl + p.def, 0) / totalMatches;
    const fgScore = trainingVsMatchBridge.matchFG.pct !== null
      ? Math.min(100, Math.round((trainingVsMatchBridge.matchFG.pct / 60) * 100))
      : Math.min(100, Math.round((parseFloat(avgQS) / 35) * 100));

    return [
      { label: 'Scoring', value: `${avgPoints} pts/m`, score: Math.min(100, Math.round((avgPtsNum / 20) * 100)), color: 'from-orange-500 to-amber-400' },
      { label: trainingVsMatchBridge.matchFG.pct !== null ? 'Adresse FG' : 'Impact Global', value: trainingVsMatchBridge.matchFG.pct !== null ? `${trainingVsMatchBridge.matchFG.pct}%` : `${avgQS} QS`, score: fgScore, color: 'from-emerald-500 to-teal-400' },
      { label: 'Création', value: `${avgAst.toFixed(1)} ast/m`, score: Math.min(100, Math.round((avgAst / 5) * 100)), color: 'from-cyan-500 to-blue-400' },
      { label: 'Rebonds', value: `${avgReb.toFixed(1)} reb/m`, score: Math.min(100, Math.round((avgReb / 8) * 100)), color: 'from-teal-500 to-emerald-400' },
      { label: 'Défense', value: `${avgDefImpact.toFixed(1)} stl+blk`, score: Math.min(100, Math.round((avgDefImpact / 6) * 100)), color: 'from-violet-500 to-purple-400' }
    ];
  }, [totalMatches, avgPoints, avgQS, dataPoints, trainingVsMatchBridge]);

  // Valeur active du graphique principal
  const metricValue = (p) => {
    if (selectedMetric === 'accuracy') return p[accuracyType] ?? 0;
    return p[selectedMetric] ?? 0;
  };

  // Moyenne mobile 3 matchs (utile sur Adresse % et Points/QS)
  const movingAvgValues = useMemo(() => {
    return chartPoints.map((_, idx) => {
      const start = Math.max(0, idx - 2);
      const slice = chartPoints.slice(start, idx + 1);
      const sum = slice.reduce((acc, item) => acc + (selectedMetric === 'accuracy' ? (item[accuracyType] ?? 0) : (item[selectedMetric] ?? 0)), 0);
      return Number((sum / slice.length).toFixed(1));
    });
  }, [chartPoints, selectedMetric, accuracyType]);

  // Couleurs dynamiques du graphique
  const metricColorMap = {
    points: { hex: '#F97316', dot: '#FB923C', stroke: '#C2410C', gradId: 'curveGradientPoints' },
    fibaEval: { hex: '#10B981', dot: '#34D399', stroke: '#047857', gradId: 'curveGradientFiba' },
    quickScore: { hex: '#06B6D4', dot: '#38BDF8', stroke: '#0284C7', gradId: 'curveGradientQS' },
    accuracy: { hex: '#22C55E', dot: '#4ADE80', stroke: '#15803D', gradId: 'curveGradientAcc' },
    minutes: { hex: '#14B8A6', dot: '#2DD4BF', stroke: '#0F766E', gradId: 'curveGradientMins' },
    va: { hex: '#F59E0B', dot: '#FBBF24', stroke: '#B45309', gradId: 'curveGradientVA' }
  };
  const activeStyle = metricColorMap[selectedMetric] || metricColorMap.points;

  const svgWidth = 360;
  const svgHeight = 175;
  const padX = 24;
  const padTop = 22;
  const padBottom = 26;
  const plotWidth = svgWidth - padX * 2;
  const plotHeight = svgHeight - padTop - padBottom;

  const currentValues = chartPoints.map(metricValue);
  const minVal = (selectedMetric === 'fibaEval' || selectedMetric === 'quickScore')
    ? Math.min(0, ...currentValues)
    : 0;
  const maxVal = selectedMetric === 'accuracy'
    ? 100
    : selectedMetric === 'fibaEval'
    ? Math.max(...currentValues, 10)
    : Math.max(...currentValues, selectedMetric === 'points' ? 15 : 20, 5);

  const getCoordinates = (index, val) => {
    const n = chartPoints.length;
    const x = n <= 1 ? svgWidth / 2 : padX + (index / (n - 1)) * plotWidth;
    const ratio = maxVal === minVal ? 0.5 : (val - minVal) / (maxVal - minVal);
    const y = padTop + plotHeight - ratio * plotHeight;
    return { x, y };
  };

  const zeroY = getCoordinates(0, 0).y;

  const pointsString = chartPoints
    .map((p, idx) => {
      const { x, y } = getCoordinates(idx, metricValue(p));
      return `${x},${y}`;
    })
    .join(' ');

  const movingAvgString = chartPoints
    .map((_, idx) => {
      const { x, y } = getCoordinates(idx, movingAvgValues[idx]);
      return `${x},${y}`;
    })
    .join(' ');

  const areaBaselineY = minVal < 0 ? zeroY : padTop + plotHeight;
  const areaString = chartPoints.length > 1
    ? `${pointsString} ${getCoordinates(chartPoints.length - 1, 0).x},${areaBaselineY} ${getCoordinates(0, 0).x},${areaBaselineY}`
    : '';

  const avgVal = (() => {
    if (chartPoints.length === 0) return null;
    if (selectedMetric === 'points') return parseFloat(avgPoints);
    if (selectedMetric === 'fibaEval') return avgFiba !== null ? parseFloat(avgFiba) : null;
    if (selectedMetric === 'quickScore') return parseFloat(avgQS);
    if (selectedMetric === 'minutes') return avgMinutes;
    if (selectedMetric === 'va') return avgVA;
    if (selectedMetric === 'accuracy') {
      const avg = chartPoints.reduce((a, p) => a + metricValue(p), 0) / chartPoints.length;
      return Number(avg.toFixed(1));
    }
    return null;
  })();

  const avgY = avgVal !== null
    ? padTop + plotHeight - ((avgVal - minVal) / (maxVal - minVal || 1)) * plotHeight
    : padTop + plotHeight;

  const activeDetailPoint = selectedPointIndex !== null && chartPoints[selectedPointIndex]
    ? chartPoints[selectedPointIndex]
    : chartPoints[chartPoints.length - 1];

  return (
    <div className="space-y-4 pb-28 max-w-md mx-auto select-none animate-in fade-in duration-200">
      {/* 1. EN-TÊTE JOUEUR & SÉLECTEUR DE SAISON */}
      <div className="bg-slate-850/80 border border-slate-750 p-4 rounded-3xl shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center font-mono font-black text-white text-lg shadow-md overflow-hidden relative shrink-0">
              {activePlayer.photoUrl ? (
                <img src={activePlayer.photoUrl} alt={activePlayer.name} className="w-full h-full object-cover" />
              ) : (
                <span>#{activePlayer.jerseyNumber || '?'}</span>
              )}
            </div>
            <div>
              <h2 className="text-base font-black text-white leading-tight">
                Progression de {activePlayer.name}
              </h2>
              <div className="text-xs text-slate-400 mt-0.5">
                Matchs joués, adresse & dynamique saisonnière
              </div>
            </div>
          </div>

          <span className="text-xs font-mono font-bold text-orange-400 bg-orange-500/10 px-2.5 py-1 rounded-xl border border-orange-500/20">
            {totalMatches} match{totalMatches > 1 ? 's' : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {availableSeasons.map(s => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSelectedSeason(s);
                setSelectedPointIndex(null);
              }}
              className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                selectedSeason === s
                  ? 'bg-orange-500 text-white shadow-md'
                  : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              {s}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setSelectedSeason('ALL');
              setSelectedPointIndex(null);
            }}
            className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
              selectedSeason === 'ALL'
                ? 'bg-orange-500 text-white shadow-md'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Toutes
          </button>
        </div>
      </div>

      {totalMatches === 0 ? (
        <div className="bg-slate-850/80 border border-slate-750 p-6 rounded-3xl text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400 mx-auto text-2xl">
            📈
          </div>
          <h3 className="text-sm font-black text-white">Pas encore assez de données</h3>
          <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
            Enregistrez les premiers matchs joués de {activePlayer.name} pour voir ses courbes de progression se dessiner automatiquement !
          </p>
          {onNavigateToMatch && (
            <button
              type="button"
              onClick={onNavigateToMatch}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-orange-500/20 active:scale-95 transition"
            >
              <Activity className="w-4 h-4" />
              <span>Enregistrer un match</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 2. KPI CLÉS DE PROGRESSION */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-slate-850/80 border border-slate-750 p-3.5 rounded-3xl">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-amber-400 tracking-wider flex items-center gap-1">
                  <Award className="w-3 h-3" />
                  <span>Record Points</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400">{records.points.date}</span>
              </div>
              <div className="text-3xl font-black font-mono text-white mt-1">
                {records.points.val} <span className="text-xs font-normal text-slate-400">pts</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">
                vs {records.points.opponent}
              </div>
            </div>

            <div className="bg-slate-850/90 border border-emerald-500/35 p-3.5 rounded-3xl">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-emerald-400 tracking-wider flex items-center gap-1">
                  <Award className="w-3 h-3" />
                  <span>Record Éval FIBA</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {records.fibaEval ? records.fibaEval.date : ''}
                </span>
              </div>
              <div className="text-3xl font-black font-mono text-emerald-300 mt-1">
                {records.fibaEval ? records.fibaEval.val : '--'}{' '}
                <span className="text-xs font-normal text-emerald-400/80">FIBA</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">
                {records.fibaEval ? `vs ${records.fibaEval.opponent}` : 'Suivre les tirs ratés'}
              </div>
            </div>

            <div className="bg-slate-850/80 border border-slate-750 p-3.5 rounded-3xl">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-orange-400 tracking-wider flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  <span>Moyenne Points</span>
                </span>
              </div>
              <div className="text-3xl font-black font-mono text-white mt-1">
                {avgPoints} <span className="text-xs font-normal text-slate-400">pts/m</span>
              </div>
              <div className={`text-[11px] font-semibold mt-1 flex items-center gap-1 ${trendColor}`}>
                {React.createElement(trendIcon, { className: 'w-3 h-3 shrink-0' })}
                <span className="truncate">{trendText}</span>
              </div>
            </div>

            <div className="bg-slate-850/90 border border-emerald-500/35 p-3.5 rounded-3xl">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-emerald-400 tracking-wider flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  <span>Éval FIBA Moy.</span>
                </span>
              </div>
              <div className="text-3xl font-black font-mono text-emerald-300 mt-1">
                {avgFiba ?? '--'} <span className="text-xs font-normal text-emerald-400/80">/m</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {fibaPoints.length > 0
                  ? `${fibaPoints.length} match${fibaPoints.length > 1 ? 's' : ''} suivi${fibaPoints.length > 1 ? 's' : ''}`
                  : 'Aucun match suivi'}
              </div>
            </div>

            <div className="bg-slate-850/80 border border-slate-750 p-3.5 rounded-3xl">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-cyan-400 tracking-wider flex items-center gap-1">
                  <Zap className="w-3 h-3" />
                  <span>Pic Quick Score</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400">{records.quickScore.date}</span>
              </div>
              <div className="text-3xl font-black font-mono text-cyan-300 mt-1">
                {records.quickScore.val} <span className="text-xs font-normal text-slate-400">QS</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">
                vs {records.quickScore.opponent}
              </div>
            </div>

            <div className="bg-slate-850/80 border border-slate-750 p-3.5 rounded-3xl">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-purple-400 tracking-wider flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  <span>Quick Score Moy.</span>
                </span>
              </div>
              <div className="text-3xl font-black font-mono text-purple-300 mt-1">
                {avgQS} <span className="text-xs font-normal text-slate-400">QS/m</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {avgMinutes} min/m ({totalMatches} joués)
              </div>
            </div>
          </div>

          {/* 3. GRAPHIQUE INTERACTIF PRINCIPAL */}
          <div className="bg-slate-850/90 border border-slate-750 p-4 rounded-3xl shadow-lg space-y-3">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-orange-400" />
                <span>Évolution Match après Match</span>
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Courbe brute + tendance glissante (3 matchs) • Touchez un point
              </p>
            </div>

            {/* Sélecteur de métrique */}
            <div className="grid grid-cols-6 bg-slate-900 border border-slate-800 rounded-xl p-0.5 text-[10px] font-bold gap-0.5">
              {[
                { id: 'points', label: 'Points', activeClass: 'bg-orange-500 text-white' },
                { id: 'fibaEval', label: 'FIBA', activeClass: 'bg-emerald-500 text-white' },
                { id: 'quickScore', label: 'QS', activeClass: 'bg-cyan-500 text-white' },
                { id: 'accuracy', label: 'Tir %', activeClass: 'bg-green-500 text-white' },
                { id: 'minutes', label: 'Min', activeClass: 'bg-teal-500 text-white' },
                { id: 'va', label: 'VA', activeClass: 'bg-amber-500 text-slate-950' }
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedMetric(m.id);
                    setSelectedPointIndex(null);
                  }}
                  className={`py-1.5 px-1 rounded-lg transition truncate ${
                    selectedMetric === m.id ? `${m.activeClass} shadow-sm` : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Sous-sélecteur si Adresse % */}
            {selectedMetric === 'accuracy' && (
              <div className="grid grid-cols-4 gap-1 bg-slate-900/70 p-1 rounded-xl border border-slate-800 text-[10px] font-bold">
                {[
                  { id: 'fgPct', label: 'Global FG%' },
                  { id: 'pts2Pct', label: '2 Pts %' },
                  { id: 'pts3Pct', label: '3 Pts %' },
                  { id: 'ftPct', label: 'Lancers %' }
                ].map(sub => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setAccuracyType(sub.id);
                      setSelectedPointIndex(null);
                    }}
                    className={`py-1 rounded-lg transition ${
                      accuracyType === sub.id
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            )}

            {chartPoints.length === 0 ? (
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">
                {selectedMetric === 'fibaEval'
                  ? 'Aucun match avec tirs manqués suivis sur cette sélection. L\'évaluation FIBA officielle s\'affiche dès que les tirs ratés sont enregistrés.'
                  : selectedMetric === 'accuracy'
                  ? 'Aucun match avec tirs manqués suivis sur cette sélection. Enregistrez les ratés au prochain match pour voir la courbe d\'adresse !'
                  : 'Aucune donnée disponible pour cette métrique sur la sélection.'}
              </div>
            ) : (
              <>
                <div className="relative bg-slate-900/90 border border-slate-800/80 rounded-2xl p-2 pt-3">
                  <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto overflow-visible select-none">
                    <defs>
                      <linearGradient id="curveGradientPoints" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F97316" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#F97316" stopOpacity="0.0" />
                      </linearGradient>
                      <linearGradient id="curveGradientFiba" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                      </linearGradient>
                      <linearGradient id="curveGradientQS" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.0" />
                      </linearGradient>
                      <linearGradient id="curveGradientAcc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22C55E" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#22C55E" stopOpacity="0.0" />
                      </linearGradient>
                      <linearGradient id="curveGradientMins" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#14B8A6" stopOpacity="0.0" />
                      </linearGradient>
                      <linearGradient id="curveGradientVA" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    <line x1={padX} y1={padTop} x2={svgWidth - padX} y2={padTop} stroke="#334155" strokeDasharray="2,3" strokeWidth="1" />
                    <line x1={padX} y1={padTop + plotHeight / 2} x2={svgWidth - padX} y2={padTop + plotHeight / 2} stroke="#334155" strokeDasharray="2,3" strokeWidth="1" />
                    <line x1={padX} y1={padTop + plotHeight} x2={svgWidth - padX} y2={padTop + plotHeight} stroke="#475569" strokeWidth="1" />

                    {/* Axe zéro si valeurs négatives */}
                    {minVal < 0 && (
                      <line x1={padX} y1={zeroY} x2={svgWidth - padX} y2={zeroY} stroke="#64748B" strokeDasharray="3,2" strokeWidth="1" />
                    )}

                    {/* Ligne de moyenne */}
                    {avgVal !== null && (
                      <g>
                        <line
                          x1={padX}
                          y1={avgY}
                          x2={svgWidth - padX}
                          y2={avgY}
                          stroke={activeStyle.hex}
                          strokeDasharray="4,4"
                          strokeWidth="1.2"
                          opacity="0.7"
                        />
                        <text
                          x={svgWidth - padX + 2}
                          y={avgY + 3}
                          fill="#94A3B8"
                          fontSize="9"
                          fontFamily="monospace"
                          textAnchor="start"
                        >
                          Moy: {avgVal}{selectedMetric === 'accuracy' ? '%' : ''}
                        </text>
                      </g>
                    )}

                    {/* Aire sous la courbe */}
                    {areaString && (
                      <polygon points={areaString} fill={`url(#${activeStyle.gradId})`} />
                    )}

                    {/* Courbe principale */}
                    {chartPoints.length > 1 && (
                      <polyline
                        fill="none"
                        stroke={activeStyle.hex}
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={pointsString}
                      />
                    )}

                    {/* Moyenne mobile 3 matchs en pointillés clairs */}
                    {chartPoints.length >= 3 && (
                      <polyline
                        fill="none"
                        stroke="#E2E8F0"
                        strokeWidth="1.5"
                        strokeDasharray="3,3"
                        opacity="0.75"
                        points={movingAvgString}
                      />
                    )}

                    {/* Points individuels */}
                    {chartPoints.map((p, idx) => {
                      const val = metricValue(p);
                      const { x, y } = getCoordinates(idx, val);
                      const isSelected = (selectedPointIndex !== null && selectedPointIndex === idx) ||
                        (selectedPointIndex === null && idx === chartPoints.length - 1);

                      return (
                        <g
                          key={p.id}
                          onClick={() => setSelectedPointIndex(idx)}
                          className="cursor-pointer"
                        >
                          <circle cx={x} cy={y} r="14" fill="transparent" />

                          {isSelected && (
                            <circle
                              cx={x}
                              cy={y}
                              r="8"
                              fill={activeStyle.hex}
                              opacity="0.3"
                              className="animate-ping"
                            />
                          )}

                          <circle
                            cx={x}
                            cy={y}
                            r={isSelected ? '5' : '3.5'}
                            fill={isSelected ? '#FFFFFF' : activeStyle.dot}
                            stroke={activeStyle.stroke}
                            strokeWidth={isSelected ? '2.5' : '1.5'}
                          />

                          <text
                            x={x}
                            y={y - 8}
                            fill={isSelected ? '#FFFFFF' : '#CBD5E1'}
                            fontSize={isSelected ? '10' : '8'}
                            fontWeight={isSelected ? 'bold' : 'normal'}
                            fontFamily="monospace"
                            textAnchor="middle"
                          >
                            {val}{selectedMetric === 'accuracy' ? '%' : ''}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {chartPoints.length >= 3 && (
                    <div className="flex items-center justify-end gap-3 text-[9px] text-slate-400 px-2 pb-1">
                      <span className="flex items-center gap-1">
                        <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: activeStyle.hex }} />
                        <span>Match</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-3 border-t border-dashed border-slate-200 inline-block" />
                        <span>Tendance (3 matchs)</span>
                      </span>
                    </div>
                  )}
                </div>

                {/* Détail du point sélectionné */}
                {activeDetailPoint && (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-white">
                          vs {activeDetailPoint.opponent}
                        </span>
                        {activeDetailPoint.result && (
                          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded ${
                            activeDetailPoint.isWin === true
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : activeDetailPoint.isWin === false
                              ? 'bg-red-500/20 text-red-400'
                              : 'bg-slate-700 text-slate-300'
                          }`}>
                            {activeDetailPoint.result}
                          </span>
                        )}
                      </div>

                      <span className="text-[10px] text-slate-400 font-mono">
                        {activeDetailPoint.date}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center pt-2 border-t border-slate-800/80">
                      <div className="bg-slate-850 p-2 rounded-xl">
                        <div className="text-[9px] uppercase font-bold text-orange-400">Points</div>
                        <div className="text-base font-black font-mono text-white mt-0.5">
                          {activeDetailPoint.points}
                        </div>
                      </div>
                      <div className="bg-slate-850 p-2 rounded-xl border border-emerald-500/25">
                        <div className="text-[9px] uppercase font-bold text-emerald-400">Éval FIBA</div>
                        <div className="text-base font-black font-mono text-emerald-300 mt-0.5">
                          {activeDetailPoint.fibaEval !== null && activeDetailPoint.fibaEval !== undefined
                            ? activeDetailPoint.fibaEval
                            : '--'}
                        </div>
                      </div>
                      <div className="bg-slate-850 p-2 rounded-xl">
                        <div className="text-[9px] uppercase font-bold text-cyan-400">Quick Score</div>
                        <div className="text-base font-black font-mono text-cyan-300 mt-0.5">
                          {activeDetailPoint.quickScore}
                        </div>
                      </div>
                      <div className="bg-slate-850 p-2 rounded-xl">
                        <div className="text-[9px] uppercase font-bold text-teal-400">
                          {activeDetailPoint.shooting.tracked ? 'Adresse FG' : 'Minutes'}
                        </div>
                        <div className="text-base font-black font-mono text-teal-300 mt-0.5">
                          {activeDetailPoint.shooting.tracked && activeDetailPoint.shooting.fgPct !== null
                            ? `${activeDetailPoint.shooting.fgPct}%`
                            : (activeDetailPoint.status === 'pending_minutes' ? '⏱️' : `${activeDetailPoint.minutes}m`)}
                        </div>
                      </div>
                    </div>

                    <div className="text-[10px] text-slate-400 font-mono text-center pt-2 mt-2 border-t border-slate-800/60">
                      Reb {activeDetailPoint.reb} ({activeDetailPoint.dreb}D/{activeDetailPoint.oreb}O) • {activeDetailPoint.ast} AST • {activeDetailPoint.stl} STL • {activeDetailPoint.def} DEF • {activeDetailPoint.to} TO • {activeDetailPoint.status === 'pending_minutes' ? '⏱️ Min ?' : `${activeDetailPoint.minutes}m`}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 4. PONT ENTRAÎNEMENT -> MATCH */}
          {(trainingVsMatchBridge.train3.total > 0 || trainingVsMatchBridge.trainLF.total > 0) && (
            <div className="bg-slate-850/80 border border-slate-750 p-4 rounded-3xl shadow-sm space-y-3">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-purple-400" />
                  <span>Transfert Entraînement ➔ Match</span>
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Compare la réussite à l'entraînement face à la pression du match
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: 'Tirs à 3 Points', train: trainingVsMatchBridge.train3, match: trainingVsMatchBridge.match3, cat: '3 Points' },
                  { label: 'Lancers Francs', train: trainingVsMatchBridge.trainLF, match: trainingVsMatchBridge.matchLF, cat: 'Lancers Francs' }
                ].map(block => (
                  <div key={block.label} className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2">
                    <div className="font-bold text-white text-[11px]">{block.label}</div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">Entraînement</span>
                      <span className={`font-mono font-black ${
                        block.train.pct !== null
                          ? getShootingColorClasses(block.train.pct, block.cat, block.train.total).color
                          : 'text-slate-500'
                      }`}>
                        {block.train.pct !== null ? `${block.train.pct}%` : '--'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">Match (suivis)</span>
                      <span className={`font-mono font-black ${
                        block.match.pct !== null
                          ? getShootingColorClasses(block.match.pct, block.cat, block.match.total).color
                          : 'text-slate-500'
                      }`}>
                        {block.match.pct !== null ? `${block.match.pct}%` : 'À suivre'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. COMPARATEUR INTER-SAISONS */}
          {seasonComparison && (
            <div className="bg-slate-850/80 border border-slate-750 p-4 rounded-3xl shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-white">
                    ⚖️ Comparateur Inter-Saisons
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {seasonComparison.prevKey} ({seasonComparison.prev.count}m) ➔ {seasonComparison.currentKey} ({seasonComparison.current.count}m)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                {[
                  { label: 'Pts / m', cur: seasonComparison.current.ptsPerGame, prev: seasonComparison.prev.ptsPerGame, unit: '' },
                  ...((seasonComparison.current.fibaPerGame !== null || seasonComparison.prev.fibaPerGame !== null)
                    ? [{ label: 'FIBA / m', cur: seasonComparison.current.fibaPerGame ?? 0, prev: seasonComparison.prev.fibaPerGame ?? 0, unit: '' }]
                    : []),
                  { label: 'QS / m', cur: seasonComparison.current.qsPerGame, prev: seasonComparison.prev.qsPerGame, unit: '' },
                  { label: 'Reb / m', cur: seasonComparison.current.rebPerGame, prev: seasonComparison.prev.rebPerGame, unit: '' },
                  { label: 'Ast / m', cur: seasonComparison.current.astPerGame, prev: seasonComparison.prev.astPerGame, unit: '' },
                  { label: 'Stl / m', cur: seasonComparison.current.stlPerGame, prev: seasonComparison.prev.stlPerGame, unit: '' },
                  { label: 'Min / m', cur: seasonComparison.current.minPerGame ?? 0, prev: seasonComparison.prev.minPerGame ?? 0, unit: 'm' },
                  ...((seasonComparison.current.toPerGame > 0 || seasonComparison.prev.toPerGame > 0)
                    ? [
                        { label: 'TO / m', cur: seasonComparison.current.toPerGame, prev: seasonComparison.prev.toPerGame, unit: '', lowerIsBetter: true },
                        { label: 'Ratio AST/TO', cur: seasonComparison.current.astToRatio ?? 0, prev: seasonComparison.prev.astToRatio ?? 0, unit: '' }
                      ]
                    : [])
                ].map(stat => {
                  const diff = Number((stat.cur - stat.prev).toFixed(1));
                  const isBetter = stat.lowerIsBetter ? diff < 0 : diff > 0;
                  const isWorse = stat.lowerIsBetter ? diff > 0 : diff < 0;
                  return (
                    <div key={stat.label} className="bg-slate-900 border border-slate-800 rounded-2xl p-2">
                      <div className="text-[9px] font-bold uppercase text-slate-400">{stat.label}</div>
                      <div className="text-sm font-black font-mono text-white mt-0.5">
                        {stat.cur}{stat.unit}
                      </div>
                      <div className={`text-[10px] font-mono font-bold mt-0.5 ${
                        isBetter ? 'text-emerald-400' : isWorse ? 'text-amber-400' : 'text-slate-500'
                      }`}>
                        {diff > 0 ? `+${diff}` : diff} vs {stat.prev}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. PROFIL DE JEU 5 AXES & GALERIE DES RECORDS */}
          <div className="bg-slate-850/80 border border-slate-750 p-4 rounded-3xl shadow-sm space-y-4">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-cyan-400" />
                <span>Profil de Jeu (5 Axes)</span>
              </h3>
              <div className="space-y-2 mt-2.5">
                {fiveAxes.map(axis => (
                  <div key={axis.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-300">{axis.label}</span>
                      <span className="font-mono text-slate-200 font-bold">{axis.value}</span>
                    </div>
                    <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${axis.color} transition-all duration-300`}
                        style={{ width: `${Math.max(6, axis.score)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                🏆 Records Personnels ({selectedSeason === 'ALL' ? 'Toutes saisons' : selectedSeason})
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                {[
                  { label: 'Points', rec: records.points },
                  ...(records.fibaEval ? [{ label: 'Éval FIBA', rec: records.fibaEval }] : []),
                  { label: 'Passes', rec: records.ast },
                  { label: 'Rebonds', rec: records.reb },
                  { label: 'Interc.', rec: records.stl },
                  { label: 'Contres', rec: records.def },
                  { label: '3 Points', rec: records.pts3Made }
                ].map(item => (
                  <div key={item.label} className="bg-slate-900 border border-slate-800 rounded-xl p-2">
                    <div className="text-[9px] text-slate-400 uppercase font-bold">{item.label}</div>
                    <div className="text-base font-black font-mono text-orange-400">{item.rec.val}</div>
                    <div className="text-[9px] text-slate-500 truncate">{item.rec.opponent}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 7. RÉPARTITION DES POINTS */}
          <div className="bg-slate-850/80 border border-slate-750 p-4 rounded-3xl shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-white">
                  Répartition des Points
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  D'où proviennent les paniers marqués
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-white bg-slate-800 px-2.5 py-1 rounded-xl">
                {totalPointsBreakdown} pts au total
              </span>
            </div>

            {totalPointsBreakdown > 0 ? (
              <div className="space-y-2.5">
                <div className="w-full h-4 rounded-full overflow-hidden flex bg-slate-800 border border-slate-750">
                  {pct2Pt > 0 && (
                    <div style={{ width: `${pct2Pt}%` }} className="bg-orange-500 h-full transition-all duration-300" />
                  )}
                  {pct3Pt > 0 && (
                    <div style={{ width: `${pct3Pt}%` }} className="bg-cyan-500 h-full transition-all duration-300" />
                  )}
                  {pctFT > 0 && (
                    <div style={{ width: `${pctFT}%` }} className="bg-emerald-500 h-full transition-all duration-300" />
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1">
                  <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                    <div className="flex items-center justify-center gap-1.5 text-orange-400 font-bold text-[10px] uppercase">
                      <span className="w-2 h-2 rounded-full bg-orange-500" />
                      <span>2 Points</span>
                    </div>
                    <div className="text-sm font-black text-white font-mono mt-1">{total2Pt} pts</div>
                    <div className="text-[10px] text-slate-400">{pct2Pt}%</div>
                  </div>

                  <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                    <div className="flex items-center justify-center gap-1.5 text-cyan-400 font-bold text-[10px] uppercase">
                      <span className="w-2 h-2 rounded-full bg-cyan-500" />
                      <span>3 Points</span>
                    </div>
                    <div className="text-sm font-black text-white font-mono mt-1">{total3Pt} pts</div>
                    <div className="text-[10px] text-slate-400">{pct3Pt}%</div>
                  </div>

                  <div className="bg-slate-900 p-2 rounded-xl border border-slate-800">
                    <div className="flex items-center justify-center gap-1.5 text-emerald-400 font-bold text-[10px] uppercase">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>Lancers (FT)</span>
                    </div>
                    <div className="text-sm font-black text-white font-mono mt-1">{totalFT} pts</div>
                    <div className="text-[10px] text-slate-400">{pctFT}%</div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center py-2">
                Aucun point enregistré pour le moment.
              </p>
            )}
          </div>

          {/* 8. DERNIÈRES SÉANCES DE SHOOT */}
          {activePlayerWorkouts.length > 0 && (
            <div className="bg-slate-850/80 border border-slate-750 p-4 rounded-3xl shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-purple-400" />
                    <span>Progression aux Entraînements</span>
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Pourcentages de réussite aux shoots
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-purple-400 bg-purple-500/10 px-2.5 py-1 rounded-xl">
                  {activePlayerWorkouts.length} séance{activePlayerWorkouts.length > 1 ? 's' : ''}
                </span>
              </div>

              <div className="space-y-2">
                {activePlayerWorkouts.slice(0, 5).map(w => {
                  const styling = getShootingColorClasses(w.percentage, w.category || w.title, w.total || 1);
                  return (
                    <div
                      key={w.id}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 px-3 flex items-center justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white">{w.title}</span>
                          <span className="text-[10px] text-slate-400">{w.date}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {w.made}/{w.total} tirs rentrés {w.notes ? `• "${w.notes}"` : ''}
                        </div>
                      </div>

                      <span className={`text-xs font-mono font-black px-2 py-0.5 rounded-lg border ${styling.badge}`}>
                        {w.percentage}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
