const PRO_GRACE_DAYS = 14;

/**
 * A Pro user whose proUntil is before this date has used up the grace period
 * that gives late renewal payments time to go through.
 */
export function proGraceCutoff(): Date {
  return new Date(Date.now() - PRO_GRACE_DAYS * 24 * 60 * 60 * 1000);
}
