/**
 * Universal Date & Time formatting utility
 * Enforces the requested 'DD-MM-YYYY' format across all components and pages.
 */

/**
 * Format any date input to 'DD-MM-YYYY'
 * @param {string|number|Date} dateInput
 * @returns {string} e.g. "17-11-2026"
 */
export const formatDate = (dateInput) => {
  if (!dateInput) return '';

  // 1. If it's already a clean 'YYYY-MM-DD' string
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [year, month, day] = trimmed.split('-');
      return `${day}-${month}-${year}`;
    }
  }

  // 2. Parse via Date object
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return String(dateInput);

    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch (err) {
    return String(dateInput);
  }
};

/**
 * Format datetime to 'HH:mm DD-MM-YYYY' or 'DD-MM-YYYY HH:mm'
 * @param {string|number|Date} dateInput
 * @param {boolean} timeFirst default true (e.g. "09:00 17-11-2026")
 * @returns {string}
 */
export const formatDateTime = (dateInput, timeFirst = true) => {
  if (!dateInput) return '';

  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return formatDate(dateInput);

    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');

    const formattedDate = `${day}-${month}-${year}`;
    const formattedTime = `${hours}:${minutes}`;

    return timeFirst
      ? `${formattedTime} • ${formattedDate}`
      : `${formattedDate} ${formattedTime}`;
  } catch (err) {
    return formatDate(dateInput);
  }
};

/**
 * Format date with Vietnamese weekday: 'Thứ Hai, DD-MM-YYYY'
 */
export const formatDateWithWeekday = (dateInput) => {
  if (!dateInput) return '';

  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return formatDate(dateInput);

    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const weekday = weekdays[d.getDay()];
    return `${weekday}, ${formatDate(d)}`;
  } catch (err) {
    return formatDate(dateInput);
  }
};
