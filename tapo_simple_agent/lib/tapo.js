const { cloudLogin, loginDevice } = require('tp-link-tapo-connect');

function normalizeMac(value) {
  return String(value || '').toUpperCase().replace(/[^0-9A-F]/g, '');
}

async function discoverAndLoginByMac({ email, password, mac }) {
  if (!email || !password || !mac) {
    throw new Error('discoverAndLoginByMac: missing email/password/mac');
  }
  const cloudApi = await cloudLogin(email, password);
  const devices = await cloudApi.listDevicesByType('SMART.TAPOPLUG');

  const target = normalizeMac(mac);
  const found = devices.find(d => normalizeMac(d.mac) === target || normalizeMac(d.deviceMac) === target);
  if (!found) {
    const available = devices.map(d => d.mac || d.deviceMac).filter(Boolean).join(', ');
    throw new Error(`Device with MAC ${mac} not found. Available: ${available || 'none'}`);
  }

  const device = await loginDevice(email, password, found);
  return device;
}

async function turnOnByEnv() {
  const device = await discoverAndLoginByMac({
    email: process.env.TAPO_EMAIL,
    password: process.env.TAPO_PASSWORD,
    mac: process.env.TAPO_PLUG_MAC,
  });
  await device.turnOn();
}

async function turnOffByEnv() {
  const device = await discoverAndLoginByMac({
    email: process.env.TAPO_EMAIL,
    password: process.env.TAPO_PASSWORD,
    mac: process.env.TAPO_PLUG_MAC,
  });
  await device.turnOff();
}

async function getStatusByEnv() {
  const device = await discoverAndLoginByMac({
    email: process.env.TAPO_EMAIL,
    password: process.env.TAPO_PASSWORD,
    mac: process.env.TAPO_PLUG_MAC,
  });
  const info = await device.getDeviceInfo();
  const isOn = info.device_on === true || info.device_on === 1 || info.switch_state === 1;
  return { isOn, info };
}

module.exports = {
  normalizeMac,
  discoverAndLoginByMac,
  turnOnByEnv,
  turnOffByEnv,
  getStatusByEnv,
};
