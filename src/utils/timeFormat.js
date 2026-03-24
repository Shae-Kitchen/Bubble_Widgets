/**
 * Format seconds into HH:MM:SS, MM:SS, or MM formats
 * @param {number} totalSeconds - Total seconds to format
 * @param {string} format - Format type: "hh:mm:ss" (default), "mm:ss", "mm"
 * @returns {string} Formatted time string
 */
export function formatTime(totalSeconds, format = "hh:mm:ss") {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const h = String(hours).padStart(2, "0");
  const m = String(minutes).padStart(2, "0");
  const s = String(seconds).padStart(2, "0");

  switch (format.toLowerCase()) {
    case "hh:mm:ss":
      return `${h}:${m}:${s}`;
    case "mm:ss":
      return `${m}:${s}`;
    case "mm":
      return m;
    default:
      return `${h}:${m}:${s}`;
  }
}

/**
 * Get hours from total seconds
 * @param {number} totalSeconds - Total seconds
 * @returns {number} Hours
 */
export function getHours(totalSeconds) {
  return Math.floor(totalSeconds / 3600);
}

/**
 * Get minutes from total seconds
 * @param {number} totalSeconds - Total seconds
 * @returns {number} Minutes (0-59)
 */
export function getMinutes(totalSeconds) {
  return Math.floor((totalSeconds % 3600) / 60);
}

/**
 * Get seconds from total seconds
 * @param {number} totalSeconds - Total seconds
 * @returns {number} Seconds (0-59)
 */
export function getSeconds(totalSeconds) {
  return totalSeconds % 60;
}

/**
 * Format minutes into human-readable time estimate string
 * @param {number} minutes - Total minutes
 * @returns {string} Formatted time estimate (e.g., "1h 30m", "45m")
 */
export function formatTimeEstimate(minutes) {
  const mins = Number(minutes);
  if (!Number.isFinite(mins) || mins < 0) return "0m";

  if (mins < 60) {
    return `${mins}m`;
  }

  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;

  if (remainingMins > 0) {
    return `${hours}h ${remainingMins}m`;
  }

  return `${hours}h`;
}
