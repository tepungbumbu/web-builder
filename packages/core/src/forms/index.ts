/**
 * @file Form builder engine (spec 7.4): field validation rules, form-level
 * validation, submission config, and spam protection (honeypot). Validation is
 * pure and shared by the editor preview and any server-side check.
 */

/** Validation rules for a single field. */
export interface FieldValidation {
  required?: boolean;
  /** Built-in format check. */
  type?: 'text' | 'email' | 'number' | 'tel' | 'url';
  minLength?: number;
  maxLength?: number;
  /** Numeric bounds (for `type: 'number'`). */
  min?: number;
  max?: number;
  /** Regex source string. */
  pattern?: string;
}

/** A form field definition. */
export interface FormField {
  name: string;
  label: string;
  validation?: FieldValidation;
}

/** How a form's submission is handled. */
export interface SubmissionConfig {
  method: 'email' | 'webhook' | 'api';
  /** Destination (email address, webhook URL, or API path). */
  target: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/\S+$/;
const TEL_RE = /^[+\d][\d\s()-]{5,}$/;

/**
 * Validate a single field value against its rules.
 *
 * @returns `null` if valid, otherwise a human-readable error message.
 */
export function validateField(value: string, rules: FieldValidation = {}): string | null {
  const trimmed = value.trim();
  if (rules.required && trimmed === '') return 'This field is required';
  // Empty optional fields skip the remaining checks.
  if (trimmed === '' && !rules.required) return null;

  if (rules.minLength !== undefined && trimmed.length < rules.minLength) {
    return `Must be at least ${String(rules.minLength)} characters`;
  }
  if (rules.maxLength !== undefined && trimmed.length > rules.maxLength) {
    return `Must be at most ${String(rules.maxLength)} characters`;
  }
  switch (rules.type) {
    case 'email':
      if (!EMAIL_RE.test(trimmed)) return 'Enter a valid email address';
      break;
    case 'url':
      if (!URL_RE.test(trimmed)) return 'Enter a valid URL';
      break;
    case 'tel':
      if (!TEL_RE.test(trimmed)) return 'Enter a valid phone number';
      break;
    case 'number': {
      const n = Number(trimmed);
      if (Number.isNaN(n)) return 'Enter a number';
      if (rules.min !== undefined && n < rules.min) return `Must be ≥ ${String(rules.min)}`;
      if (rules.max !== undefined && n > rules.max) return `Must be ≤ ${String(rules.max)}`;
      break;
    }
    default:
      break;
  }
  if (rules.pattern) {
    let re: RegExp;
    try {
      re = new RegExp(rules.pattern);
    } catch {
      return null; // A malformed pattern never blocks submission.
    }
    if (!re.test(trimmed)) return 'Invalid format';
  }
  return null;
}

/** The result of validating a whole form. */
export interface FormValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/**
 * Validate a form's values against its fields, with honeypot spam protection.
 *
 * @param fields - Field definitions.
 * @param values - Submitted values, keyed by field name.
 * @param honeypotField - Optional hidden field name; if filled, the submission
 *   is rejected as spam.
 */
export function validateForm(
  fields: FormField[],
  values: Record<string, string>,
  honeypotField?: string,
): FormValidationResult {
  // Honeypot: real users never fill the hidden field; bots do.
  if (honeypotField && (values[honeypotField] ?? '').trim() !== '') {
    return { valid: false, errors: { [honeypotField]: 'Spam detected' } };
  }
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const error = validateField(values[field.name] ?? '', field.validation);
    if (error) errors[field.name] = error;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
