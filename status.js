import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';

/** Maps a signal level in dBm to 0-100 %: -50 dBm or better is 100 %, -100 dBm or worse is 0 %. */
export function signalPercent(dbm) {
  return Math.max(0, Math.min(100, Math.round(2 * (dbm + 100))));
}

/** Parses the signal level (dBm) of `iface` from /proc/net/wireless text; undefined when the interface is absent. */
export function parseWireless(text, iface) {
  for (const line of text.split('\n')) {
    const match = line.match(/^\s*([^:\s]+):\s+\S+\s+\S+\s+(-?\d+(?:\.\d+)?)\.?/);
    if (match && match[1] === iface) {
      const level = Number(match[2]);
      return Number.isFinite(level) && level < 0 ? level : undefined;
    }
  }
  return undefined;
}

/** Parses the default gateway for `iface` from `ip -4 route show default` output. */
export function parseGateway(text, iface) {
  for (const line of text.split('\n')) {
    const match = line.match(/^default via (\S+) dev (\S+)/);
    if (match && match[2] === iface) return match[1];
  }
  return undefined;
}

const run = (file, args, timeout) => new Promise((resolve) => {
  execFile(file, args, { timeout }, (error, stdout) => resolve(error ? undefined : stdout));
});

/** Reads the current status: { dbm?, percent, linkUp, gateway?, reachable, connected }. */
export async function readStatus(iface, gatewayOverride) {
  const [wireless, operstate, routes] = await Promise.all([
    readFile('/proc/net/wireless', 'utf8').catch(() => ''),
    readFile(`/sys/class/net/${iface}/operstate`, 'utf8').catch(() => ''),
    gatewayOverride ? Promise.resolve('') : run('ip', ['-4', 'route', 'show', 'default'], 3000),
  ]);
  const dbm = parseWireless(wireless, iface);
  const linkUp = operstate.trim() === 'up' && dbm !== undefined;
  const gateway = gatewayOverride || parseGateway(routes ?? '', iface);
  const reachable = Boolean(linkUp && gateway && (await run('ping', ['-c', '1', '-W', '2', '-I', iface, gateway], 4000)) !== undefined);
  return { dbm, percent: dbm === undefined ? 0 : signalPercent(dbm), linkUp, gateway, reachable, connected: linkUp && reachable };
}
