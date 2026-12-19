// Keep this module free of env/auth/express imports so unit tests can validate the
// simulator allowlist without triggering startup environment validation.
const KNOWN_DEMO_DEVICE_IDS = new Set(["demo-pod", "demo-pod-living", "demo-pod-bedroom"])
const SIMULATOR_DEVICE_ID = /^(?:demo-)?pod-[a-z0-9][a-z0-9-]*$/

export function isSimulatorDeviceId(deviceId: string): boolean {
  return deviceId.length <= 64
    && (KNOWN_DEMO_DEVICE_IDS.has(deviceId) || SIMULATOR_DEVICE_ID.test(deviceId))
}
