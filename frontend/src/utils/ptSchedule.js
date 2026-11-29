export const PT_FIXED_SLOTS = [
  { code: '06:00-07:30', startTime: '06:00', endTime: '07:30', label: '06:00 - 07:30 (Morning)' },
  { code: '08:00-09:30', startTime: '08:00', endTime: '09:30', label: '08:00 - 09:30 (Morning)' },
  { code: '14:00-15:30', startTime: '14:00', endTime: '15:30', label: '14:00 - 15:30 (Afternoon)' },
  { code: '16:00-17:30', startTime: '16:00', endTime: '17:30', label: '16:00 - 17:30 (Afternoon)' },
  { code: '18:00-19:30', startTime: '18:00', endTime: '19:30', label: '18:00 - 19:30 (Evening)' },
  { code: '19:30-21:00', startTime: '19:30', endTime: '21:00', label: '19:30 - 21:00 (Evening)' },
];

export const PT_WEEKLY_SCHEDULES = [
  { code: 'MON,WED,FRI', label: 'Mon · Wed · Fri', shortLabel: 'Mon/Wed/Fri', days: ['MON', 'WED', 'FRI'] },
  { code: 'TUE,THU,SAT', label: 'Tue · Thu · Sat', shortLabel: 'Tue/Thu/Sat', days: ['TUE', 'THU', 'SAT'] },
  { code: 'DAILY', label: 'Daily (Mon - Sun)', shortLabel: 'Daily', days: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] },
];

export const PT_COURSE_DURATIONS = [
  { weeks: 4, label: '4 weeks (1 month)' },
  { weeks: 8, label: '8 weeks (2 months)' },
  { weeks: 12, label: '12 weeks (3 months)' },
];

export function formatScheduleDaysLabel(raw) {
  if (!raw) return '1-on-1 course';
  const upper = String(raw).trim().toUpperCase().replace(/\s+/g, '');
  const match = PT_WEEKLY_SCHEDULES.find((p) => p.code === upper);
  if (match) return match.label;
  return upper.split(',').join(' · ');
}

export function isPatternConflictingWithOccupiedDays(patternCode, occupiedDays = []) {
  if (!Array.isArray(occupiedDays) || occupiedDays.length === 0) return false;
  const pattern = PT_WEEKLY_SCHEDULES.find((p) => p.code === patternCode);
  const targetDays = pattern ? pattern.days : String(patternCode || '').split(',');
  const occupiedSet = new Set(occupiedDays.map((d) => String(d).toUpperCase()));
  return targetDays.some((d) => occupiedSet.has(d));
}

export function toLocalDateInputValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isSlotInPast(dateStr, startTimeStr, now = new Date()) {
  if (!dateStr || !startTimeStr) return false;
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const [hh, mm] = String(startTimeStr).slice(0, 5).split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return false;
  const slotStart = new Date(y, m - 1, d, hh, mm, 0, 0);
  return slotStart.getTime() <= now.getTime();
}
