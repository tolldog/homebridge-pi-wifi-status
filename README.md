# Pi Wi-Fi Status

A Homebridge plugin that exposes the Linux host’s Wi-Fi status as two HomeKit sensors:

- **Wi-Fi Signal** shows signal strength from 0% to 100%. HomeKit has no Wi-Fi signal-strength sensor type, so the plugin uses a humidity sensor. The percentage is not humidity: −50 dBm or stronger is 100%, −100 dBm or weaker is 0%, and a missing reading is shown as 0%.
- **Wi-Fi Connected** is a contact sensor. It is closed when the interface is up, reports a signal, and its gateway responds to a ping; otherwise it is open. This checks gateway reachability, not Internet access.

## Requirements

- Linux (including Raspberry Pi OS), with the Wi-Fi interface visible in `/proc/net/wireless` and `/sys/class/net/<interface>/operstate` from the Homebridge process.
- Node.js 20 or newer, and either Homebridge 1.x (1.8.0 or newer) or Homebridge 2.x.
- `ping` (for example, from `iputils-ping`) available on Homebridge’s `PATH` and usable by its service account. Automatic gateway detection also needs `ip` from `iproute2`. The plugin does not use NetworkManager or `iw`.

## Installation

In the Homebridge UI, search for `homebridge-pi-wifi-status` under **Plugins** and install it, or run:

```sh
npm install -g homebridge-pi-wifi-status
```

Configure the plugin in the UI, or add this entry to the `platforms` array in `config.json`. Restart Homebridge after saving.

```json
{
  "platform": "PiWifiStatus",
  "name": "Pi Wi-Fi Status",
  "interface": "wlan0",
  "intervalSec": 30,
  "signalName": "Wi-Fi Signal",
  "connectedName": "Wi-Fi Connected"
}
```

| Option | Default | Description |
| --- | --- | --- |
| `platform` | — | Required in manual configuration; use `PiWifiStatus`. |
| `name` | `Pi Wi-Fi Status` | Required platform name in the Homebridge UI. |
| `interface` | `wlan0` | Linux Wi-Fi interface to monitor. |
| `gateway` | Automatic | IPv4 gateway to ping. Omit or leave empty to use the interface’s default IPv4 route. |
| `intervalSec` | `30` | Polling interval in seconds, from 10 to 3600. |
| `signalName` | `Wi-Fi Signal` | HomeKit signal sensor name. |
| `connectedName` | `Wi-Fi Connected` | HomeKit contact sensor name. |

## Security and privacy

The plugin does not need Wi-Fi credentials. It reads local interface and route information and pings the configured or detected gateway. Use a gateway you trust on your network. Homebridge logs include the gateway address on connection-state changes; redact it before sharing logs. If the gateway blocks ICMP echo replies, the contact sensor reports open even when the Wi-Fi link is up.

## Development

Run `npm test` from the checkout to run the Node.js tests. The plugin has no runtime npm dependencies or build step.
