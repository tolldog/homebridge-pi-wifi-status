import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseGateway, parseWireless, signalPercent } from './status.js';

const WIRELESS = `Inter-| sta-|   Quality        |   Discarded packets               | Missed | WE
 face | tus | link level noise |  nwid  crypt   frag  retry   misc | beacon | 22
 wlan0: 0000   46.  -64.  -256        0      0      0     30      0        0
`;

test('signalPercent clamps -50 dBm and better to 100 and -100 dBm and worse to 0', () => {
  assert.equal(signalPercent(-40), 100);
  assert.equal(signalPercent(-50), 100);
  assert.equal(signalPercent(-64), 72);
  assert.equal(signalPercent(-100), 0);
  assert.equal(signalPercent(-110), 0);
});

test('parseWireless reads the level of the requested interface only', () => {
  assert.equal(parseWireless(WIRELESS, 'wlan0'), -64);
  assert.equal(parseWireless(WIRELESS, 'wlan1'), undefined);
  assert.equal(parseWireless('', 'wlan0'), undefined);
});

test('parseWireless treats a disconnected interface (level 0) as no signal', () => {
  assert.equal(parseWireless(' wlan0: 0000    0.    0.  -256        0      0      0      0      0        0\n', 'wlan0'), undefined);
});

test('parseGateway picks the default route of the interface', () => {
  const routes = 'default via 198.51.100.254 dev eth0 proto dhcp metric 100\ndefault via 192.0.2.1 dev wlan0 proto dhcp src 192.0.2.199 metric 600\n';
  assert.equal(parseGateway(routes, 'wlan0'), '192.0.2.1');
  assert.equal(parseGateway(routes, 'eth0'), '198.51.100.254');
  assert.equal(parseGateway(routes, 'wlan1'), undefined);
});
