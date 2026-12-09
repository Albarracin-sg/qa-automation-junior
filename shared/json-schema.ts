import Ajv from 'ajv';
import addFormats from 'ajv-formats';

/**
 * Thin JSON Schema validator shared by the HTTP contract suite and the event
 * contract suite.
 *
 * Using a real validator (instead of checking a couple of fields by hand) is
 * what turns a smoke test into a contract test: the day a provider changes a
 * type or drops a field, the suite fails with the exact JSON path.
 */
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

export interface ValidationResult {
  valid: boolean;
  errors: string;
}

export function validateSchema(schema: object, payload: unknown): ValidationResult {
  const validate = ajv.compile(schema);
  const valid = validate(payload) as boolean;
  return {
    valid,
    errors: valid ? '' : ajv.errorsText(validate.errors, { separator: '\n' }),
  };
}
