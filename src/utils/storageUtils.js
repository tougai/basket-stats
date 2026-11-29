/**
 * Utilitaires de persistance IndexedDB, Smart Merge des sauvegardes JSON
 * et encodage/décodage de partage unitaire d'un match par lien ou QR Code.
 */

const IDB_NAME = 'basket_stats_pro_db';
const IDB_VERSION = 1;
const IDB_STORE = 'kv_store';

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return resolve(null);
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGet(key) {
  try {
    const db = await openDB();
    if (!db) return null;
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function idbSet(key, value) {
  try {
    const db = await openDB();
    if (!db) return false;
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function requestPersistentStorage() {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignorer si non supporté
  }
  return false;
}

/**
 * Compare deux objets pour déterminer lequel est le plus récent ou différent
 */
function parseIsoTimestamp(val) {
  if (!val) return 0;
  const ts = Date.parse(val);
  return Number.isNaN(ts) ? 0 : ts;
}

function stableEntitySignature(item) {
  if (!item || typeof item !== 'object') return '';
  const clone = { ...item };
  delete clone.updatedAt;
  return JSON.stringify(clone);
}

/**
 * Analyse une sauvegarde JSON avant import pour afficher un aperçu différentiel
 */
export function analyzeBackupImport(currentState = {}, incoming = {}) {
  if (!incoming || typeof incoming !== 'object') {
    return { valid: false, reason: 'Fichier JSON invalide.' };
  }

  const hasValidCollections =
    Array.isArray(incoming.players) ||
    Array.isArray(incoming.matches) ||
    Array.isArray(incoming.workouts);

  if (!hasValidCollections) {
    return { valid: false, reason: 'Aucune donnée Basket Stats reconnue dans ce fichier.' };
  }

  const countCollectionDiff = (currentList = [], incomingList = []) => {
    const curMap = new Map(currentList.filter(i => i?.id).map(i => [i.id, i]));
    let added = 0;
    let updated = 0;
    let unchanged = 0;

    incomingList.forEach(item => {
      if (!item || !item.id) return;
      const existing = curMap.get(item.id);
      if (!existing) {
        added += 1;
      } else if (stableEntitySignature(existing) === stableEntitySignature(item)) {
        unchanged += 1;
      } else {
        const incTs = parseIsoTimestamp(item.updatedAt);
        const curTs = parseIsoTimestamp(existing.updatedAt);
        // Si l'entrant est plus récent ou si aucun n'a de timestamp et diffère
        if (incTs >= curTs) {
          updated += 1;
        } else {
          unchanged += 1;
        }
      }
    });

    return { added, updated, unchanged, totalIncoming: incomingList.length };
  };

  const playersDiff = countCollectionDiff(currentState.players || [], incoming.players || []);
  const matchesDiff = countCollectionDiff(currentState.matches || [], incoming.matches || []);
  const workoutsDiff = countCollectionDiff(currentState.workouts || [], incoming.workouts || []);

  const incomingSeasons = Array.isArray(incoming.seasons) ? incoming.seasons : [];
  const currentSeasons = new Set(currentState.seasons || []);
  const newSeasonsCount = incomingSeasons.filter(s => s && !currentSeasons.has(s)).length;

  return {
    valid: true,
    players: playersDiff,
    matches: matchesDiff,
    workouts: workoutsDiff,
    newSeasonsCount,
    totalAdditions: playersDiff.added + matchesDiff.added + workoutsDiff.added,
    totalUpdates: playersDiff.updated + matchesDiff.updated + workoutsDiff.updated
  };
}

/**
 * Fusionne ou remplace les collections de sauvegarde de façon sûre
 */
export function mergeBackupData(currentState = {}, incoming = {}, mode = 'merge', options = {}) {
  const { respectDeletedIds = false, deletedIds = null } = options;
  const deletedMatches = new Set(respectDeletedIds ? (deletedIds?.matches || []) : []);
  const deletedWorkouts = new Set(respectDeletedIds ? (deletedIds?.workouts || []) : []);
  const deletedPlayers = new Set(respectDeletedIds ? (deletedIds?.players || []) : []);

  if (mode === 'replace') {
    const nextPlayers = Array.isArray(incoming.players) ? incoming.players : (currentState.players || []);
    const nextMatches = Array.isArray(incoming.matches) ? incoming.matches : (currentState.matches || []);
    const nextWorkouts = Array.isArray(incoming.workouts) ? incoming.workouts : (currentState.workouts || []);
    const matchSeasons = nextMatches.map(m => m.season).filter(Boolean);
    const nextSeasons = Array.from(
      new Set([
        ...(Array.isArray(incoming.seasons) ? incoming.seasons : []),
        ...matchSeasons,
        '2026-2027',
        '2025-2026'
      ])
    ).sort().reverse();

    return {
      players: nextPlayers,
      matches: nextMatches,
      workouts: nextWorkouts,
      seasons: nextSeasons,
      summary: {
        added: nextPlayers.length + nextMatches.length + nextWorkouts.length,
        updated: 0
      }
    };
  }

  let totalAdded = 0;
  let totalUpdated = 0;

  const mergeList = (curList = [], incList = [], deletedSet = new Set(), prependNew = false) => {
    const map = new Map();
    curList.forEach(item => {
      if (item?.id) map.set(item.id, item);
    });

    const newlyAdded = [];

    incList.forEach(incItem => {
      if (!incItem || !incItem.id) return;
      if (deletedSet.has(incItem.id)) return;

      const curItem = map.get(incItem.id);
      if (!curItem) {
        map.set(incItem.id, incItem);
        newlyAdded.push(incItem);
        totalAdded += 1;
      } else if (stableEntitySignature(curItem) !== stableEntitySignature(incItem)) {
        const curTs = parseIsoTimestamp(curItem.updatedAt);
        const incTs = parseIsoTimestamp(incItem.updatedAt);
        // Lors d'un merge : garder le plus récent (si incTs >= curTs et si ce n'est pas un seed sans updatedAt face à une édition locale datée)
        const isUnversionedSeed = incTs === 0 && curTs > 0;
        if (!isUnversionedSeed && incTs >= curTs) {
          map.set(incItem.id, { ...curItem, ...incItem });
          totalUpdated += 1;
        }
      }
    });

    const mergedExisting = curList.map(item => (item?.id ? map.get(item.id) : item));
    return prependNew ? [...newlyAdded, ...mergedExisting] : [...mergedExisting, ...newlyAdded];
  };

  const players = mergeList(currentState.players || [], incoming.players || [], deletedPlayers, false);
  const matches = mergeList(currentState.matches || [], incoming.matches || [], deletedMatches, true);
  const workouts = mergeList(currentState.workouts || [], incoming.workouts || [], deletedWorkouts, true);

  const seasons = Array.from(
    new Set([
      ...(currentState.seasons || []),
      ...(Array.isArray(incoming.seasons) ? incoming.seasons : []),
      ...matches.map(m => m.season).filter(Boolean)
    ])
  ).sort().reverse();

  return {
    players,
    matches,
    workouts,
    seasons,
    summary: {
      added: totalAdded,
      updated: totalUpdated
    }
  };
}

/**
 * Encodage Base64URL compatible UTF-8 pour partage de match via QR Code ou lien
 */
function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach(b => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64) {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeMatchSharePayload(match, player = null) {
  if (!match) return '';
  const payload = {
    v: 1,
    playerName: player?.name || '',
    match: {
      id: match.id,
      date: match.date,
      season: match.season,
      type: match.type,
      opponent: match.opponent,
      result: match.result,
      minutes: match.minutes || 0,
      matchDuration: match.matchDuration || 40,
      points: match.points || 0,
      pts2Made: match.pts2Made || 0,
      pts3Made: match.pts3Made || 0,
      ftMade: match.ftMade || 0,
      ...(match.shotsTracked ? {
        shotsTracked: true,
        pts2Missed: match.pts2Missed || 0,
        pts3Missed: match.pts3Missed || 0,
        ftMissed: match.ftMissed || 0
      } : {}),
      reb: match.reb || 0,
      dreb: match.dreb || 0,
      ...(match.oreb !== undefined && match.oreb !== null ? { oreb: match.oreb } : {}),
      ast: match.ast || 0,
      stl: match.stl || 0,
      def: match.def || 0,
      ...(match.to ? { to: match.to } : {}),
      pf: match.pf || 0,
      ...(match.notes ? { notes: match.notes } : {}),
      ...(match.didNotPlay ? { didNotPlay: true } : {}),
      updatedAt: match.updatedAt || new Date().toISOString()
    }
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeMatchSharePayload(encoded) {
  try {
    if (!encoded || typeof encoded !== 'string') return null;
    const raw = fromBase64Url(encoded.trim());
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.match || typeof parsed.match !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildMatchShareUrl(match, player = null) {
  const encoded = encodeMatchSharePayload(match, player);
  const baseUrl =
    typeof window !== 'undefined' && !window.location.origin.includes('localhost')
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://tougai.github.io/basket-stats/';
  return `${baseUrl}#importMatch=${encoded}`;
}

export function extractHashMatchImport() {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  if (!hash.includes('importMatch=')) return null;
  const idx = hash.indexOf('importMatch=');
  const token = hash.slice(idx + 'importMatch='.length).split('&')[0];
  if (!token) return null;
  return decodeMatchSharePayload(token);
}

/**
 * Exporte les données complètes au format JSON pour sauvegarde / transfert
 */
export function exportBackupJSON(data) {
  const jsonStr = JSON.stringify(data, null, 2);
  const fileName = `basket_stats_backup_${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return fileName;
}

/**
 * Partage le fichier JSON via la feuille de partage native mobile (iCloud, WhatsApp, AirDrop)
 * ou déclenche un téléchargement standard sur ordinateur.
 */
export async function shareOrDownloadBackup(data) {
  const jsonStr = JSON.stringify(data, null, 2);
  const fileName = `basket_stats_backup_${new Date().toISOString().slice(0, 10)}.json`;

  try {
    if (typeof navigator !== 'undefined' && navigator.share && typeof File !== 'undefined') {
      const file = new File([jsonStr], fileName, { type: 'application/json' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Sauvegarde Basket Stats Pro',
          text: 'Copie de sauvegarde de mes statistiques de basket',
          files: [file]
        });
        return { shared: true, fileName };
      }
    }
  } catch (err) {
    // Si l'utilisateur annule la feuille de partage, ne pas forcer un double téléchargement
    if (err && err.name === 'AbortError') {
      return { shared: false, cancelled: true, fileName };
    }
  }

  exportBackupJSON(data);
  return { shared: false, fileName };
}
