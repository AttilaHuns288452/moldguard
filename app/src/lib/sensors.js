// Adapter for moldguard_sensor_data_format.pdf. One place that knows the wire format.
export const TANK_DEPTH_MM = 2000;

const RISK_LABELS = { low: 'Low', moderate: 'Medium', high: 'High' };

export function riskLevelFromIndex(index) {
  if (!Number.isFinite(index)) return null;
  if (index <= 33) return 'low';
  if (index <= 66) return 'moderate';
  return 'high';
}

export function tankLevelFromDistance(distanceMm, depthMm = TANK_DEPTH_MM) {
  if (!Number.isFinite(distanceMm)) return null;
  return Math.max(0, Math.min(100, Math.round(100 - (distanceMm / depthMm) * 100)));
}

const finiteOrNull = (value, min, max) => (
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null
);

export function normalizeReading(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const deviceId = typeof raw.device_id === 'string' ? raw.device_id.trim() : '';
  const timestamp = typeof raw.timestamp === 'string' ? raw.timestamp : '';
  if (!deviceId || !timestamp || Number.isNaN(Date.parse(timestamp))) return null;

  const humidityPct = finiteOrNull(raw.humidity_pct, 0, 100);
  const tankDistanceMm = finiteOrNull(raw.tank_distance_mm, 0, TANK_DEPTH_MM);
  const riskIndex = finiteOrNull(raw.mold_risk_index, 0, 100);

  return {
    deviceId,
    timestamp,
    temperatureC: finiteOrNull(raw.temperature_c, -40, 125),
    humidityPct,
    tankDistanceMm,
    tankPresent: typeof raw.tank_present === 'boolean' ? raw.tank_present : null,
    moldRiskIndex: riskIndex,
    moldRiskLevel: ['low', 'moderate', 'high'].includes(raw.mold_risk_level) ? raw.mold_risk_level : riskLevelFromIndex(riskIndex),
    tankLevelPct: finiteOrNull(raw.tank_level_pct, 0, 100) ?? tankLevelFromDistance(tankDistanceMm),
    tankFull: typeof raw.tank_full === 'boolean' ? raw.tank_full : null,
    powerOn: typeof raw.power_on === 'boolean' ? raw.power_on : null,
    dehumidifying: typeof raw.dehumidifying === 'boolean' ? raw.dehumidifying : null,
    faultCode: Number.isInteger(raw.fault_code) ? raw.fault_code : null,
    relay: raw.relay && typeof raw.relay === 'object' ? raw.relay : null,
    led: raw.led && typeof raw.led === 'object' ? raw.led : null,
    buzzer: typeof raw.buzzer === 'boolean' ? raw.buzzer : null,
  };
}

// Values produced by a poll. They are useful while the app is open but must not be
// written to storage: the next poll replaces them, and a persisted copy could be
// shown as if it were live after a restart.
export const VOLATILE_DEVICE_KEYS = [
  'temperature', 'humidity', 'water', 'riskPercent', 'risk',
  'tankFull', 'tankPresent', 'faultCode', 'relay', 'led', 'buzzer',
  'mode', 'lastReadingAt',
  'feedOffline', 'feedFailures', 'feedError',
];

// The durable half of a device: pairing identity, local controls and settings.
// Volatile readings and feed health are intentionally dropped.
export function toPersistedDevice(device) {
  if (!device || typeof device !== 'object') return device;
  const persisted = { ...device };
  for (const key of VOLATILE_DEVICE_KEYS) delete persisted[key];
  return persisted;
}

// Adds demo pods without replacing the user's paired devices. Loading demo data
// again is idempotent: an id that already exists keeps the device the user owns.
export function mergeDemoDevices(current = [], demoDevices = []) {
  const ids = new Set(current.map(device => device.id));
  const additions = [];
  for (const device of demoDevices) {
    if (ids.has(device.id)) continue;
    ids.add(device.id);
    additions.push(device);
  }
  return additions.length ? [...current, ...additions] : current;
}

const PAIRED_READY_DELAY_MS = 10 * 60 * 1000;

// ponytail: duplicated rather than importing dailyAnalytics.localDay, because that
// module pulls React Native styling into plain `node --test` imports.
function localDayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// A newly paired preview pod has no readings until the feed supplies one and
// stamps lastReadingAt. Do not seed display values or a fabricated timestamp.
export function createPairedPod({ name, now = new Date() }) {
  const pairedAt = now instanceof Date ? now : new Date(now);
  return {
    id: 'demo-pod-' + pairedAt.getTime(),
    name,
    room: 'Bedroom',
    pairedDay: localDayKey(pairedAt),
    pairedHour: pairedAt.getHours(),
    readingsReadyAt: pairedAt.getTime() + PAIRED_READY_DELAY_MS,
    signal: 3,
    mode: 'Standby',
    on: true,
    favorite: false,
  };
}

// Early builds persisted two seeded pod ids that the simulator no longer accepts.
// Map them to the canonical demo pods in app state; the server allowlist stays
// strict and unknown ids are left untouched rather than guessed.
const LEGACY_DEVICE_ID_MAP = { jessica: 'demo-pod-living', nads: 'demo-pod-bedroom' };

export function migrateLegacyDeviceId(id) {
  return Object.prototype.hasOwnProperty.call(LEGACY_DEVICE_ID_MAP, id)
    ? LEGACY_DEVICE_ID_MAP[id]
    : id;
}

// Hydrate saved devices: migrate legacy ids and drop duplicates that result from
// a saved account holding both an old and a canonical pod. The first entry wins,
// so the user's original order and edits are preserved.
export function migratePersistedDevices(devices = []) {
  if (!Array.isArray(devices)) return [];
  const seen = new Set();
  const migrated = [];
  for (const device of devices) {
    if (!device || typeof device !== 'object') continue;
    const id = migrateLegacyDeviceId(device.id);
    if (seen.has(id)) continue;
    seen.add(id);
    migrated.push(id === device.id ? device : { ...device, id });
  }
  return migrated;
}

// Sample signal bars are only meaningful as whole numbers from 1 to 3. Older
// saved shapes may omit the field, so callers can fall back instead of showing
// "undefined of 3 bars" or crashing a level lookup.
export function signalBars(value) {
  return Number.isInteger(value) && value >= 1 && value <= 3 ? value : null;
}

export function signalLabel(value) {
  const bars = signalBars(value);
  return bars === null ? '—' : `${bars} of 3 bars`;
}

// Cold start drops volatile readings, including `mode`. Keep the settings status
// honest instead of rendering an empty label while the pod is on.
export function deviceModeLabel(device) {
  if (!device?.on) return 'Off';
  return device.mode || '—';
}

// Stable serialization used to decide whether anything user-owned changed. Polling
// only changes volatile fields, so the string stays identical and no write happens.
export function serializeAccountState({ devices = [], profile, tourSeen, guideStarted, firstPodId }) {
  return JSON.stringify({
    devices: devices.map(toPersistedDevice),
    profile,
    tourSeen,
    guideStarted,
    firstPodId,
  });
}

// Maps a useSensorFeed health entry onto transient device state. A failed poll while
// the last reading is still fresh is not "offline"; the timestamp-based Live/Stale
// indicator stays authoritative until the reading actually ages out.
export function feedHealthPatch(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const ok = entry.ok === true;
  const failures = Number.isInteger(entry.failures) && entry.failures > 0 ? entry.failures : 0;
  return {
    feedOffline: !ok && entry.stale === true,
    feedFailures: ok ? 0 : failures,
    feedError: !ok && typeof entry.error === 'string' ? entry.error : null,
  };
}

// Readiness is a one-shot deadline. Screens evaluate it against a ticking clock
// so their waiting state clears when the deadline passes even without a reading.
export function isReadingsPending(device, now) {
  const readyAt = Number.isFinite(device?.readingsReadyAt) ? device.readingsReadyAt : null;
  return readyAt !== null && readyAt > now;
}

// Milliseconds until a readiness deadline, 0 when already passed, or null when
// there is no finite deadline. Drives the screen timeout + cleanup.
export function readingsDeadlineDelay(readyAt, now = Date.now()) {
  if (!Number.isFinite(readyAt)) return null;
  // Browsers clamp setTimeout delays above the 32-bit signed maximum to 1ms.
  return Math.min(2_147_483_647, Math.max(0, readyAt - now));
}

// Why a device's readings cannot be treated as current, or null when they can.
// `waiting` is the pairing window; `missing` means the pod never reported; `stale`
// and `offline` mean the last reading must not be shown as live. Notifications use
// this to add an explicit waiting/no-data entry instead of claiming all is well.
export function readingAttention(device, now, staleAfterMs) {
  if (isReadingsPending(device, now)) return { reason: 'waiting', lastReadingAt: null };
  const lastReadingAt = typeof device?.lastReadingAt === 'number'
    ? device.lastReadingAt
    : Date.parse(device?.lastReadingAt ?? '');
  if (!Number.isFinite(lastReadingAt)) return { reason: 'missing', lastReadingAt: null };
  if (device.feedOffline === true) return { reason: 'offline', lastReadingAt };
  if (now - lastReadingAt > staleAfterMs) return { reason: 'stale', lastReadingAt };
  return null;
}

// Only defined fields are returned so a spread never erases local state.
// power_on is deliberately not mapped: the local switch is the UI authority until a
// real device-command API exists.
export function toDevicePatch(reading) {
  if (!reading) return null;
  const patch = {};
  if (reading.temperatureC !== null) patch.temperature = reading.temperatureC;
  if (reading.humidityPct !== null) patch.humidity = reading.humidityPct;
  if (reading.tankLevelPct !== null) patch.water = reading.tankLevelPct;
  if (reading.moldRiskIndex !== null) patch.riskPercent = reading.moldRiskIndex;
  if (reading.moldRiskLevel) patch.risk = RISK_LABELS[reading.moldRiskLevel] ?? 'Low';
  if (reading.tankFull !== null) patch.tankFull = reading.tankFull;
  if (reading.tankPresent !== null) patch.tankPresent = reading.tankPresent;
  patch.faultCode = reading.faultCode;
  if (reading.relay) patch.relay = reading.relay;
  if (reading.led) patch.led = reading.led;
  if (reading.buzzer !== null) patch.buzzer = reading.buzzer;
  if (reading.dehumidifying !== null) patch.mode = reading.dehumidifying ? 'Dehumidifying' : 'Standby';
  patch.lastReadingAt = reading.timestamp;
  return patch;
}
