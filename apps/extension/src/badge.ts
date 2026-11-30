/** Toolbar badge: urgent (P4+) unacked pages; blank when none. "9+" keeps it within the badge's 4 characters. */
export function badgeText(urgent: number): string {
  return urgent <= 0 ? '' : urgent > 9 ? '9+' : String(urgent);
}

export function badgeColor(hasP5: boolean): string {
  return hasP5 ? '#000000' : '#555555';
}
