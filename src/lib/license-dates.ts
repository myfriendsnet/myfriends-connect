// Календарные месяцы в UTC. Используется админкой (продление лицензии); та же функция есть в Edge Function register-device.
// Прибавить календарные месяцы в UTC, не вылезая за конец месяца (31 января + 1 мес = 28/29 февраля).
export function addMonths(from: Date, months: number): Date {
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth() + months;
  const targetY = y + Math.floor(m / 12);
  const targetM = ((m % 12) + 12) % 12;
  const daysInTarget = new Date(Date.UTC(targetY, targetM + 1, 0)).getUTCDate();
  const day = Math.min(from.getUTCDate(), daysInTarget);
  return new Date(
    Date.UTC(
      targetY,
      targetM,
      day,
      from.getUTCHours(),
      from.getUTCMinutes(),
      from.getUTCSeconds(),
      from.getUTCMilliseconds(),
    ),
  );
}
