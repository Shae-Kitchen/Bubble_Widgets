/**
 * Validate and clamp timer minutes within acceptable range
 * @param {string|number} inputValue - Input value to validate
 * @param {number} min - Minimum allowed minutes (default: 1)
 * @param {number} max - Maximum allowed minutes (default: 60)
 * @returns {object} { isValid: boolean, value: number, error: string }
 */
export function validateTimerMinutes(inputValue, min = 1, max = 60) {
  const trimmed = String(inputValue).trim();

  // Check if input is empty
  if (trimmed === "") {
    return {
      isValid: false,
      value: null,
      error: "Please enter a number",
    };
  }

  // Check if input is a valid number
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return {
      isValid: false,
      value: null,
      error: "Please enter a valid number",
    };
  }

  // Check if negative
  if (parsed < 0) {
    return {
      isValid: false,
      value: null,
      error: "Please enter a positive number",
    };
  }

  // Check if it's an integer
  if (!Number.isInteger(parsed)) {
    return {
      isValid: false,
      value: null,
      error: "Please enter a whole number",
    };
  }

  // Clamp within range
  const clamped = Math.min(max, Math.max(min, parsed));
  const wasClamped = clamped !== parsed;

  return {
    isValid: true,
    value: clamped,
    error: "",
    wasClamped,
    originalValue: parsed,
  };
}

/**
 * Validate numeric input with custom constraints
 * @param {string|number} inputValue - Input to validate
 * @param {object} options - Validation options
 * @param {number} options.min - Minimum value (default: -Infinity)
 * @param {number} options.max - Maximum value (default: Infinity)
 * @param {boolean} options.isInteger - Must be whole number (default: false)
 * @param {boolean} options.allowNegative - Allow negative numbers (default: false)
 * @returns {object} { isValid: boolean, value: number, error: string }
 */
export function validateNumericInput(inputValue, options = {}) {
  const {
    min = -Infinity,
    max = Infinity,
    isInteger = false,
    allowNegative = false,
  } = options;

  const trimmed = String(inputValue).trim();

  if (trimmed === "") {
    return {
      isValid: false,
      value: null,
      error: "Please enter a number",
    };
  }

  const parsed = Number(trimmed);

  if (!Number.isFinite(parsed)) {
    return {
      isValid: false,
      value: null,
      error: "Please enter a valid number",
    };
  }

  if (!allowNegative && parsed < 0) {
    return {
      isValid: false,
      value: null,
      error: "Please enter a positive number",
    };
  }

  if (isInteger && !Number.isInteger(parsed)) {
    return {
      isValid: false,
      value: null,
      error: "Please enter a whole number",
    };
  }

  if (parsed < min || parsed > max) {
    return {
      isValid: false,
      value: null,
      error: `Please enter a number between ${min} and ${max}`,
    };
  }

  return {
    isValid: true,
    value: parsed,
    error: "",
  };
}
