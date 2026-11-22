/**
 * Format timestamp into smart relative/calendar date string:
 * - Same calendar day: "Today"
 * - Previous calendar day: "Yesterday"
 * - Older: "Jul 1, 2026", "Dec 25, 2027", etc.
 */
export function formatSmartDate(timestamp: number | Date | string): string {
  const d = new Date(timestamp);
  if (isNaN(d.getTime())) return '';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const dStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  if (dStart === todayStart) {
    return 'Today';
  }
  if (dStart === yesterdayStart) {
    return 'Yesterday';
  }

  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return `${monthNames[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}
