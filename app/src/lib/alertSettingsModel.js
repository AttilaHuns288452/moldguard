export function parseAlertThreshold(draft) {
  if (!/^\d{2}$/.test(String(draft))) return null
  const value = Number(draft)
  return Number.isInteger(value) && value >= 20 && value <= 80 ? value : null
}

export function alertSettingsChanges(settings, { draft, buzzer, tank }) {
  const value = parseAlertThreshold(draft)
  if (value === null) return null
  const threshold = settings?.threshold ?? 60
  const currentBuzzer = settings?.buzzer ?? true
  const currentTank = settings?.tank ?? true
  const changes = []
  if (value !== threshold) changes.push(['threshold', value])
  if (buzzer !== currentBuzzer) changes.push(['buzzer', buzzer])
  if (tank !== currentTank) changes.push(['tank', tank])
  return changes
}
