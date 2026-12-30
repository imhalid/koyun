import { clearInitialURL, getLinkingURL } from 'expo-linking';
import { openFileRoute } from '../lib/backupFile';

/** Files opened with this app (from WhatsApp, mail, the file manager) go to the `/open` screen. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  try {
    // on a slow start the router stops waiting for the address; this one is there already
    const url = (initial && getLinkingURL()) || path;
    if (!/^(content|file):/.test(url)) return path;
    clearInitialURL(); // dealt with; a later start in the same process must not see it again
    const { pathname, params } = openFileRoute({ uri: url, from: 'tap' });
    return `${pathname}?at=${params.at}`;
  } catch {
    return path;
  }
}
