import { readStatus } from './status.js';

const PLUGIN = 'homebridge-pi-wifi-status';
const PLATFORM = 'PiWifiStatus';

class PiWifiStatusPlatform {
  constructor(log, config, api) {
    this.log = log;
    this.api = api;
    this.iface = typeof config.interface === 'string' && config.interface ? config.interface : 'wlan0';
    this.gateway = typeof config.gateway === 'string' && config.gateway ? config.gateway : undefined;
    this.intervalMs = Math.max(10, Math.min(3600, Number(config.intervalSec) || 30)) * 1000;
    this.names = {
      signal: config.signalName || 'Wi-Fi Signal',
      connected: config.connectedName || 'Wi-Fi Connected',
    };
    this.cached = new Map();
    this.lastConnected = undefined;
    api.on('didFinishLaunching', () => this.start());
    api.on('shutdown', () => clearInterval(this.timer));
  }

  configureAccessory(accessory) {
    this.cached.set(accessory.UUID, accessory);
  }

  accessory(key, name, serviceType) {
    const { hap, platformAccessory } = this.api;
    const uuid = hap.uuid.generate(`${PLUGIN}:${this.iface}:${key}`);
    let accessory = this.cached.get(uuid);
    if (!accessory) {
      accessory = new platformAccessory(name, uuid);
      this.api.registerPlatformAccessories(PLUGIN, PLATFORM, [accessory]);
    }
    this.cached.delete(uuid);
    accessory.getService(hap.Service.AccessoryInformation)
      .setCharacteristic(hap.Characteristic.Manufacturer, 'Homebridge')
      .setCharacteristic(hap.Characteristic.Model, `Wi-Fi status (${this.iface})`)
      .setCharacteristic(hap.Characteristic.SerialNumber, `${this.iface}-${key}`);
    const service = accessory.getService(serviceType) ?? accessory.addService(serviceType, name);
    service.setCharacteristic(hap.Characteristic.Name, name);
    return service;
  }

  start() {
    const { Service } = this.api.hap;
    this.signal = this.accessory('signal', this.names.signal, Service.HumiditySensor);
    this.connected = this.accessory('connected', this.names.connected, Service.ContactSensor);
    // Accessories from an earlier configuration (e.g. a renamed interface) are removed.
    if (this.cached.size) this.api.unregisterPlatformAccessories(PLUGIN, PLATFORM, [...this.cached.values()]);
    this.cached.clear();
    this.poll();
    this.timer = setInterval(() => this.poll(), this.intervalMs);
  }

  async poll() {
    const { Characteristic } = this.api.hap;
    const status = await readStatus(this.iface, this.gateway);
    this.signal.updateCharacteristic(Characteristic.CurrentRelativeHumidity, status.percent);
    this.connected.updateCharacteristic(Characteristic.ContactSensorState, status.connected
      ? Characteristic.ContactSensorState.CONTACT_DETECTED
      : Characteristic.ContactSensorState.CONTACT_NOT_DETECTED);
    if (status.connected !== this.lastConnected) {
      const detail = status.dbm === undefined ? 'no signal' : `${status.dbm} dBm (${status.percent} %)`;
      if (status.connected) this.log.info(`${this.iface} connected, ${detail}, gateway ${status.gateway} reachable`);
      else this.log.warn(`${this.iface} not connected: link ${status.linkUp ? 'up' : 'down'}, ${detail}, gateway ${status.gateway ?? 'unknown'} ${status.reachable ? 'reachable' : 'unreachable'}`);
      this.lastConnected = status.connected;
    }
  }
}

export default (api) => {
  api.registerPlatform(PLUGIN, PLATFORM, PiWifiStatusPlatform);
};
