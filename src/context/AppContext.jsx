import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import initialData from '../data/initialData.json';
import {
  idbGet,
  idbSet,
  requestPersistentStorage,
  mergeBackupData,
  extractHashMatchImport
} from '../utils/storageUtils';
import {
  calculatePoints,
  calculateQuickScore,
  calculateEfficiency,
  calculateFibaEvaluation,
  calculateValeurAjoutee,
  parseResult
} from '../utils/formulas';

const AppContext = createContext();

const STORAGE_KEY_PLAYERS = 'basket_stats_players_v1';
const STORAGE_KEY_MATCHES = 'basket_stats_matches_v1';
const STORAGE_KEY_WORKOUTS = 'basket_stats_workouts_v1';
const STORAGE_KEY_ACTIVE_PLAYER = 'basket_stats_active_player_v1';
const STORAGE_KEY_DRAFT = 'basket_stats_match_draft_v1';
const STORAGE_KEY_DRAFTS_BY_PLAYER = 'basket_stats_match_drafts_by_player_v1';
const STORAGE_KEY_WORKOUT_DRAFT = 'basket_stats_workout_draft_v1';
const STORAGE_KEY_SEASONS = 'basket_stats_seasons_v1';
const STORAGE_KEY_DELETED_IDS = 'basket_stats_deleted_ids_v1';
const STORAGE_KEY_BACKUP_META = 'basket_stats_backup_meta_v1';
const STORAGE_KEY_SAFETY_SNAPSHOT = 'basket_stats_safety_snapshot_v1';
const IDB_MIRROR_KEY = 'basket_stats_idb_mirror_v1';

let hasStorageReadErrorAtBoot = false;

function safeReadJSON(key, fallback = null) {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error(`Erreur lecture ${key}`, e);
    hasStorageReadErrorAtBoot = true;
  }
  return fallback;
}

function hasExistingLocalPlayers() {
  const saved = safeReadJSON(STORAGE_KEY_PLAYERS, []);
  return Array.isArray(saved) && saved.length > 0;
}

export function AppProvider({ children }) {
  const hadLocalPlayersAtBoot = hasExistingLocalPlayers();

  // Notification Toast éphémère
  const [toastMessage, setToastMessage] = useState('');
  // Modale menu rapide système (5 clics logo)
  const [showQuickMenu, setShowQuickMenu] = useState(false);

  // Match reçu via lien / QR code (#importMatch=...)
  const [pendingSharedMatch, setPendingSharedMatch] = useState(() => extractHashMatchImport());

  // 1. Initialiser la liste des joueurs
  const [players, setPlayers] = useState(() => {
    const saved = safeReadJSON(STORAGE_KEY_PLAYERS);
    if (Array.isArray(saved)) return saved;
    return initialData.players || [];
  });

  // 2. Joueur actif sélectionné
  const [activePlayerId, setActivePlayerId] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ACTIVE_PLAYER);
      if (saved) return saved;
    } catch (e) {
      console.error(e);
    }
    return initialData.players?.[0]?.id || '';
  });

  // 3. Matchs
  const [matches, setMatches] = useState(() => {
    const parsed = safeReadJSON(STORAGE_KEY_MATCHES);
    if (Array.isArray(parsed)) return parsed;
    return initialData.matches || [];
  });

  // 4. Séances de shoots
  const [workouts, setWorkouts] = useState(() => {
    const parsed = safeReadJSON(STORAGE_KEY_WORKOUTS);
    if (Array.isArray(parsed)) return parsed;
    return initialData.workouts || [];
  });

  // 5. Gestion des saisons
  const [seasons, setSeasons] = useState(() => {
    const saved = safeReadJSON(STORAGE_KEY_SEASONS);
    if (Array.isArray(saved) && saved.length > 0) return saved;

    const matchSeasons = Array.from(new Set((matches || []).map(m => m.season).filter(Boolean)));
    return Array.from(new Set(['2026-2027', '2025-2026', ...matchSeasons])).sort().reverse();
  });

  const [currentSeason, setCurrentSeason] = useState(() => {
    return seasons[0] || '2026-2027';
  });

  // 6. Brouillons de match isolés par joueur
  const [matchDraftsByPlayer, setMatchDraftsByPlayer] = useState(() => {
    const byPlayer = safeReadJSON(STORAGE_KEY_DRAFTS_BY_PLAYER, {});
    const legacyDraft = safeReadJSON(STORAGE_KEY_DRAFT, null);
    if (legacyDraft && legacyDraft.playerId && !byPlayer[legacyDraft.playerId]) {
      return { ...byPlayer, [legacyDraft.playerId]: legacyDraft };
    }
    return byPlayer && typeof byPlayer === 'object' ? byPlayer : {};
  });

  // 7. Brouillon persistant de la séance de shoot en cours
  const [workoutDraft, setWorkoutDraft] = useState(() => {
    return safeReadJSON(STORAGE_KEY_WORKOUT_DRAFT, null);
  });

  // 8. Registre des IDs supprimés (Tombstones) pour ne jamais réinjecter une suppression
  const [deletedIds, setDeletedIds] = useState(() => {
    const saved = safeReadJSON(STORAGE_KEY_DELETED_IDS, null);
    if (saved && typeof saved === 'object') {
      return {
        players: Array.isArray(saved.players) ? saved.players : [],
        matches: Array.isArray(saved.matches) ? saved.matches : [],
        workouts: Array.isArray(saved.workouts) ? saved.workouts : []
      };
    }
    return { players: [], matches: [], workouts: [] };
  });

  // 9. Suivi des modifications depuis le dernier backup
  const [backupMeta, setBackupMeta] = useState(() => {
    const saved = safeReadJSON(STORAGE_KEY_BACKUP_META, null);
    if (saved && typeof saved === 'object') {
      return {
        lastBackupAt: saved.lastBackupAt || null,
        changesSinceBackup: parseInt(saved.changesSinceBackup, 10) || 0
      };
    }
    return { lastBackupAt: null, changesSinceBackup: 0 };
  });

  // 10. Disponibilité d'un snapshot de sécurité (avant remplacement/suppression)
  const [hasSafetySnapshot, setHasSafetySnapshot] = useState(() => {
    return Boolean(safeReadJSON(STORAGE_KEY_SAFETY_SNAPSHOT, null));
  });

  // Demander la persistance stockage navigateur + récupération IndexedDB de secours si localStorage vidé
  useEffect(() => {
    requestPersistentStorage();

    if (!hadLocalPlayersAtBoot || hasStorageReadErrorAtBoot) {
      idbGet(IDB_MIRROR_KEY).then((mirror) => {
        if (mirror && Array.isArray(mirror.players) && mirror.players.length > 0) {
          setPlayers(mirror.players);
          setActivePlayerId(mirror.players[0].id || '');
          if (Array.isArray(mirror.matches)) setMatches(mirror.matches);
          if (Array.isArray(mirror.workouts)) setWorkouts(mirror.workouts);
          if (Array.isArray(mirror.seasons) && mirror.seasons.length > 0) setSeasons(mirror.seasons);
          setToastMessage('🛡️ Données restaurées depuis la copie de secours locale !');
        }
      });
    }
  }, [hadLocalPlayersAtBoot]);

  // Écouter les changements dans un autre onglet (Multi-onglets safe)
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key && e.key.startsWith('basket_stats_')) {
        const freshPlayers = safeReadJSON(STORAGE_KEY_PLAYERS, []);
        const freshMatches = safeReadJSON(STORAGE_KEY_MATCHES, []);
        const freshWorkouts = safeReadJSON(STORAGE_KEY_WORKOUTS, []);
        const freshSeasons = safeReadJSON(STORAGE_KEY_SEASONS, []);
        if (Array.isArray(freshPlayers)) setPlayers(freshPlayers);
        if (Array.isArray(freshMatches)) setMatches(freshMatches);
        if (Array.isArray(freshWorkouts)) setWorkouts(freshWorkouts);
        if (Array.isArray(freshSeasons) && freshSeasons.length > 0) setSeasons(freshSeasons);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Écouter les partages de match entrants via URL hash (#importMatch=...)
  useEffect(() => {
    const handleHashChange = () => {
      const incoming = extractHashMatchImport();
      if (incoming) {
        setPendingSharedMatch(incoming);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Disparition automatique du toast après 3.5s
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(''), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Sauvegardes automatiques : Miroir IndexedDB d'abord, puis localStorage avec détection d'erreur
  useEffect(() => {
    // 1. Miroir IndexedDB (indépendant des quotas stricts du localStorage)
    idbSet(IDB_MIRROR_KEY, {
      players,
      matches,
      workouts,
      seasons,
      updatedAt: new Date().toISOString()
    }).catch(err => console.warn('Miroir IDB non écrit :', err));

    // 2. LocalStorage principal
    try {
      localStorage.setItem(STORAGE_KEY_PLAYERS, JSON.stringify(players));
      localStorage.setItem(STORAGE_KEY_MATCHES, JSON.stringify(matches));
      localStorage.setItem(STORAGE_KEY_WORKOUTS, JSON.stringify(workouts));
      localStorage.setItem(STORAGE_KEY_SEASONS, JSON.stringify(seasons));
    } catch (e) {
      console.error('Erreur sauvegarde localStorage', e);
      setToastMessage('⚠️ Espace saturé sur le navigateur : exportez une sauvegarde de sécurité !');
    }
  }, [players, matches, workouts, seasons]);

  useEffect(() => {
    if (activePlayerId) {
      try {
        localStorage.setItem(STORAGE_KEY_ACTIVE_PLAYER, activePlayerId);
      } catch (e) {
        console.error(e);
      }
    }
  }, [activePlayerId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DRAFTS_BY_PLAYER, JSON.stringify(matchDraftsByPlayer));
    } catch (e) {
      console.error(e);
    }
  }, [matchDraftsByPlayer]);

  useEffect(() => {
    try {
      if (workoutDraft) {
        localStorage.setItem(STORAGE_KEY_WORKOUT_DRAFT, JSON.stringify(workoutDraft));
      } else {
        localStorage.removeItem(STORAGE_KEY_WORKOUT_DRAFT);
      }
    } catch (e) {
      console.error(e);
    }
  }, [workoutDraft]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DELETED_IDS, JSON.stringify(deletedIds));
    } catch (e) {
      console.error(e);
    }
  }, [deletedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BACKUP_META, JSON.stringify(backupMeta));
    } catch (e) {
      console.error(e);
    }
  }, [backupMeta]);

  const noteLocalMutation = useCallback(() => {
    setBackupMeta(prev => ({
      ...prev,
      changesSinceBackup: (prev.changesSinceBackup || 0) + 1
    }));
  }, []);

  const markBackupCompleted = useCallback(() => {
    setBackupMeta({
      lastBackupAt: new Date().toISOString(),
      changesSinceBackup: 0
    });
    setToastMessage('💾 Sauvegarde enregistrée !');
  }, []);

  const createSafetySnapshot = useCallback((reason = 'manual') => {
    if (players.length === 0 && matches.length === 0 && workouts.length === 0) return;
    try {
      const snapshot = {
        createdAt: new Date().toISOString(),
        reason,
        players,
        matches,
        workouts,
        seasons,
        activePlayerId
      };
      localStorage.setItem(STORAGE_KEY_SAFETY_SNAPSHOT, JSON.stringify(snapshot));
      setHasSafetySnapshot(true);
    } catch (e) {
      console.error('Erreur création snapshot sécurité', e);
    }
  }, [players, matches, workouts, seasons, activePlayerId]);

  const restoreSafetySnapshot = useCallback(() => {
    const snapshot = safeReadJSON(STORAGE_KEY_SAFETY_SNAPSHOT, null);
    if (!snapshot) return false;
    if (Array.isArray(snapshot.players)) setPlayers(snapshot.players);
    if (Array.isArray(snapshot.matches)) setMatches(snapshot.matches);
    if (Array.isArray(snapshot.workouts)) setWorkouts(snapshot.workouts);
    if (Array.isArray(snapshot.seasons) && snapshot.seasons.length > 0) setSeasons(snapshot.seasons);
    if (snapshot.activePlayerId) setActivePlayerId(snapshot.activePlayerId);
    localStorage.removeItem(STORAGE_KEY_SAFETY_SNAPSHOT);
    setHasSafetySnapshot(false);
    setToastMessage('🛡️ État précédent restauré avec succès !');
    return true;
  }, []);

  // Gestion des saisons
  const addSeason = (newSeason) => {
    if (!newSeason || typeof newSeason !== 'string') return;
    const clean = newSeason.trim();
    if (!clean) return;
    setSeasons(prev => Array.from(new Set([clean, ...prev])).sort().reverse());
    setCurrentSeason(clean);
  };

  const updateSeason = (oldSeason, newSeason) => {
    if (!newSeason || typeof newSeason !== 'string') return;
    const clean = newSeason.trim();
    if (!clean || clean === oldSeason) return;

    setSeasons(prev => Array.from(new Set(prev.map(s => (s === oldSeason ? clean : s)))).sort().reverse());
    setMatches(prev => prev.map(m => (m.season === oldSeason ? { ...m, season: clean, updatedAt: new Date().toISOString() } : m)));

    if (currentSeason === oldSeason) {
      setCurrentSeason(clean);
    }
    setToastMessage(`Saison renommée en "${clean}"`);
  };

  const deleteSeason = (seasonToDelete) => {
    if (seasons.length <= 1) {
      alert('Vous devez conserver au moins une saison.');
      return false;
    }

    const matchesCount = matches.filter(m => m.season === seasonToDelete).length;
    if (matchesCount > 0) {
      const confirmDelete = window.confirm(
        `Cette saison contient ${matchesCount} match(s). Supprimer la saison supprimera également ces matchs. Confirmer ?`
      );
      if (!confirmDelete) return false;
      createSafetySnapshot('delete_season');
      const removedIds = matches.filter(m => m.season === seasonToDelete).map(m => m.id);
      setMatches(prev => prev.filter(m => m.season !== seasonToDelete));
      setDeletedIds(prev => ({
        ...prev,
        matches: Array.from(new Set([...prev.matches, ...removedIds]))
      }));
    } else {
      createSafetySnapshot('delete_season');
    }

    const remaining = seasons.filter(s => s !== seasonToDelete);
    setSeasons(remaining);

    if (currentSeason === seasonToDelete) {
      setCurrentSeason(remaining[0] || '2026-2027');
    }
    setToastMessage(`Saison "${seasonToDelete}" supprimée (annulable dans Profils)`);
    return true;
  };

  // Réinitialiser complètement l'application (espace vierge)
  const resetAllData = () => {
    createSafetySnapshot('reset_all');
    setPlayers([]);
    setActivePlayerId('');
    setMatches([]);
    setWorkouts([]);
    setMatchDraftsByPlayer({});
    setWorkoutDraft(null);
    setDeletedIds({ players: [], matches: [], workouts: [] });
    setBackupMeta({ lastBackupAt: null, changesSinceBackup: 0 });
    localStorage.removeItem(STORAGE_KEY_PLAYERS);
    localStorage.removeItem(STORAGE_KEY_MATCHES);
    localStorage.removeItem(STORAGE_KEY_WORKOUTS);
    localStorage.removeItem(STORAGE_KEY_ACTIVE_PLAYER);
    localStorage.removeItem(STORAGE_KEY_DRAFT);
    localStorage.removeItem(STORAGE_KEY_DRAFTS_BY_PLAYER);
    localStorage.removeItem(STORAGE_KEY_WORKOUT_DRAFT);
    localStorage.removeItem(STORAGE_KEY_DELETED_IDS);
    idbSet(IDB_MIRROR_KEY, null);
    setToastMessage('🗑️ Application réinitialisée (espace vierge)');
  };

  // Joueur actuellement actif
  const activePlayer = players.find(p => p.id === activePlayerId) || players[0] || {
    id: '',
    name: 'Joueur',
    fullName: 'Joueur',
    team: 'U15',
    jerseyNumber: '',
    club: ''
  };

  // Matchs & séances du joueur actif
  const activePlayerMatches = matches.filter(m => m.playerId === activePlayer.id);
  const activePlayerWorkouts = workouts.filter(w => w.playerId === activePlayer.id);

  // Brouillon isolé du joueur actif
  const matchDraft = activePlayer.id ? (matchDraftsByPlayer[activePlayer.id] || null) : null;
  const setMatchDraft = useCallback((draftOrUpdater) => {
    if (!activePlayer.id) return;
    setMatchDraftsByPlayer(prev => {
      const current = prev[activePlayer.id] || null;
      const next = typeof draftOrUpdater === 'function' ? draftOrUpdater(current) : draftOrUpdater;
      if (!next) {
        const copy = { ...prev };
        delete copy[activePlayer.id];
        return copy;
      }
      return {
        ...prev,
        [activePlayer.id]: { ...next, playerId: activePlayer.id }
      };
    });
  }, [activePlayer.id]);

  // Actions Joueurs
  const addPlayer = (playerData) => {
    const newPlayer = {
      id: `player_${Date.now()}`,
      avatarColor: 'from-blue-500 to-indigo-600',
      updatedAt: new Date().toISOString(),
      ...playerData
    };
    setPlayers(prev => [...prev, newPlayer]);
    setActivePlayerId(newPlayer.id);
    noteLocalMutation();
    return newPlayer;
  };

  const updatePlayer = (playerId, playerData) => {
    const now = new Date().toISOString();
    setPlayers(prev => prev.map(p => (p.id === playerId ? { ...p, ...playerData, updatedAt: now } : p)));
    noteLocalMutation();
  };

  const deletePlayer = (playerId) => {
    createSafetySnapshot('delete_player');
    if (players.length <= 1) {
      if (confirm('Ce joueur est le dernier. Supprimer son profil réinitialisera l\'application à l\'état vierge. Confirmer ?')) {
        resetAllData();
      }
      return;
    }
    setPlayers(prev => prev.filter(p => p.id !== playerId));
    setMatches(prev => prev.filter(m => m.playerId !== playerId));
    setWorkouts(prev => prev.filter(w => w.playerId !== playerId));
    setDeletedIds(prev => ({
      ...prev,
      players: Array.from(new Set([...prev.players, playerId]))
    }));
    const remaining = players.filter(p => p.id !== playerId);
    if (remaining.length > 0) {
      setActivePlayerId(remaining[0].id);
    }
    noteLocalMutation();
    setToastMessage('Joueur supprimé (annulable dans Profils)');
  };

  // Actions Matchs
  const saveMatch = (matchData, overridePlayerId = null) => {
    const targetPlayerId = overridePlayerId || matchData.playerId || activePlayer.id;
    const newMatch = {
      id: matchData.id || `match_${Date.now()}`,
      playerId: targetPlayerId,
      season: matchData.season || currentSeason,
      date: matchData.date || new Date().toLocaleDateString('fr-FR'),
      updatedAt: new Date().toISOString(),
      ...matchData
    };

    setMatches(prev => {
      const exists = prev.findIndex(m => m.id === newMatch.id);
      if (exists >= 0) {
        const copy = [...prev];
        copy[exists] = newMatch;
        return copy;
      }
      return [newMatch, ...prev];
    });

    if (!overridePlayerId) {
      setMatchDraft(null);
    }
    noteLocalMutation();
    return newMatch;
  };

  const deleteMatch = (matchId) => {
    setMatches(prev => prev.filter(m => m.id !== matchId));
    setDeletedIds(prev => ({
      ...prev,
      matches: Array.from(new Set([...prev.matches, matchId]))
    }));
    noteLocalMutation();
  };

  const updateMatch = (matchId, updatedData) => {
    const now = new Date().toISOString();
    setMatches(prev =>
      prev.map(m => (m.id === matchId ? { ...m, ...updatedData, updatedAt: now } : m))
    );
    noteLocalMutation();
  };

  // Accepter un match partagé par QR Code / lien
  const acceptSharedMatch = (sharedMatchData, targetPlayerId) => {
    if (!sharedMatchData) return null;
    const playerId = targetPlayerId || activePlayer.id;
    const pts = (sharedMatchData.points !== undefined && sharedMatchData.points !== null)
      ? (parseInt(sharedMatchData.points, 10) || 0)
      : calculatePoints(sharedMatchData.pts2Made, sharedMatchData.pts3Made, sharedMatchData.ftMade);
    const parsedRes = parseResult(sharedMatchData.result);
    const fullMatch = {
      ...sharedMatchData,
      id: sharedMatchData.id || `match_${Date.now()}`,
      playerId,
      points: pts,
      quickScore: calculateQuickScore({ ...sharedMatchData, points: pts }),
      efficiency: sharedMatchData.efficiency ?? calculateEfficiency({ ...sharedMatchData, points: pts }),
      fibaEval: calculateFibaEvaluation({ ...sharedMatchData, points: pts }),
      valeurAjoutee: sharedMatchData.valeurAjoutee ?? calculateValeurAjoutee(
        pts,
        parsedRes.teamScore,
        sharedMatchData.minutes || 0,
        sharedMatchData.matchDuration || 40
      ),
      updatedAt: new Date().toISOString()
    };

    saveMatch(fullMatch, playerId);
    if (fullMatch.season && !seasons.includes(fullMatch.season)) {
      addSeason(fullMatch.season);
    }
    setPendingSharedMatch(null);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
    }
    setToastMessage('📲 Match ajouté à l\'historique avec succès !');
    return fullMatch;
  };

  const dismissPendingSharedMatch = () => {
    setPendingSharedMatch(null);
    if (typeof window !== 'undefined' && window.history?.replaceState && window.location.hash.includes('importMatch=')) {
      window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
    }
  };

  // Actions Séances de Shoot
  const saveWorkout = (workoutData) => {
    const newWorkout = {
      id: workoutData.id || `workout_${Date.now()}`,
      playerId: activePlayer.id,
      date: workoutData.date || new Date().toLocaleDateString('fr-FR'),
      updatedAt: new Date().toISOString(),
      ...workoutData
    };

    setWorkouts(prev => [newWorkout, ...prev]);
    setWorkoutDraft(null);
    noteLocalMutation();
    return newWorkout;
  };

  const deleteWorkout = (workoutId) => {
    setWorkouts(prev => prev.filter(w => w.id !== workoutId));
    setDeletedIds(prev => ({
      ...prev,
      workouts: Array.from(new Set([...prev.workouts, workoutId]))
    }));
    noteLocalMutation();
  };

  const updateWorkout = (workoutId, updatedData) => {
    const now = new Date().toISOString();
    setWorkouts(prev => prev.map(w => {
      if (w.id === workoutId) {
        const made = updatedData.made !== undefined ? parseInt(updatedData.made, 10) || 0 : w.made;
        const missed = updatedData.missed !== undefined ? parseInt(updatedData.missed, 10) || 0 : w.missed;
        const total = made + missed;
        const percentage = total > 0 ? Number(((made / total) * 100).toFixed(1)) : 0;
        return {
          ...w,
          ...updatedData,
          made,
          missed,
          total,
          percentage,
          updatedAt: now
        };
      }
      return w;
    }));
    noteLocalMutation();
    setToastMessage('Séance de shoot mise à jour !');
  };

  // Import global de sauvegarde JSON (Smart Merge par défaut, ou Replace avec snapshot)
  const importBackupData = (imported, mode = 'merge') => {
    if (!imported) return { success: false };

    if (mode === 'replace') {
      createSafetySnapshot('import_replace');
      const replaced = mergeBackupData({ players, matches, workouts, seasons }, imported, 'replace');
      setPlayers(replaced.players);
      if (replaced.players.length > 0) {
        setActivePlayerId(replaced.players[0].id);
      }
      setMatches(replaced.matches);
      setWorkouts(replaced.workouts);
      setSeasons(replaced.seasons);
      setToastMessage('✅ Sauvegarde restaurée (annulable dans Profils) !');
      return { success: true, summary: replaced.summary };
    }

    const merged = mergeBackupData({ players, matches, workouts, seasons }, imported, 'merge');
    setPlayers(merged.players);
    if (!activePlayerId && merged.players.length > 0) {
      setActivePlayerId(merged.players[0].id);
    }
    setMatches(merged.matches);
    setWorkouts(merged.workouts);
    setSeasons(merged.seasons);
    setToastMessage(
      `✅ Fusion réussie : +${merged.summary.added} ajout(s), ${merged.summary.updated} mise(s) à jour !`
    );
    return { success: true, summary: merged.summary };
  };

  return (
    <AppContext.Provider
      value={{
        players,
        activePlayer,
        activePlayerId,
        setActivePlayerId,
        addPlayer,
        updatePlayer,
        deletePlayer,
        matches,
        activePlayerMatches,
        saveMatch,
        updateMatch,
        deleteMatch,
        workouts,
        activePlayerWorkouts,
        saveWorkout,
        updateWorkout,
        deleteWorkout,
        currentSeason,
        setCurrentSeason,
        seasons,
        addSeason,
        updateSeason,
        deleteSeason,
        matchDraft,
        setMatchDraft,
        workoutDraft,
        setWorkoutDraft,
        importBackupData,
        restoreSafetySnapshot,
        hasSafetySnapshot,
        showQuickMenu,
        setShowQuickMenu,
        backupMeta,
        markBackupCompleted,
        pendingSharedMatch,
        acceptSharedMatch,
        dismissPendingSharedMatch,
        resetAllData,
        toastMessage,
        setToastMessage
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp doit être utilisé au sein de AppProvider');
  }
  return context;
}
