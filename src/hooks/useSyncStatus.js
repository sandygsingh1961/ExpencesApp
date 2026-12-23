import { useSyncExternalStore } from 'react';
import { syncStore } from '../offline/sync.js';

// { online, pending, syncing, failed, lastSynced } - what the offline banner shows.
export default function useSyncStatus() {
  return useSyncExternalStore(syncStore.subscribe, syncStore.get);
}
