import { describe, expect, it } from 'vitest';
import { extractErrorMessage, workflowErrorTranslationKey } from './api';

function fakeAxiosError(status: number, data?: unknown) {
  return {
    isAxiosError: true,
    response: { status, data },
  };
}

describe('workflowErrorTranslationKey', () => {
  it('returns null for a non-axios error', () => {
    expect(workflowErrorTranslationKey(new Error('boom'))).toBeNull();
  });

  it('maps a 403 to the no-permission key', () => {
    expect(workflowErrorTranslationKey(fakeAxiosError(403))).toBe('workflow.noPermission');
  });

  it('maps a 409 with a missingOrUnverified detail to the checklist-incomplete key', () => {
    const err = fakeAxiosError(409, { details: { missingOrUnverified: ['AADHAAR'] } });
    expect(workflowErrorTranslationKey(err)).toBe('workflow.checklistIncomplete');
  });

  it('maps any other 409 to the already-decided key', () => {
    expect(workflowErrorTranslationKey(fakeAxiosError(409, {}))).toBe('workflow.alreadyDecided');
  });

  it('returns null for an unrelated status so the raw message is used instead', () => {
    expect(workflowErrorTranslationKey(fakeAxiosError(500))).toBeNull();
    expect(workflowErrorTranslationKey(fakeAxiosError(400))).toBeNull();
  });
});

describe('extractErrorMessage', () => {
  it('returns the backend message when it is a string', () => {
    const err = fakeAxiosError(400, { message: 'Phone must be a 10-digit number' });
    expect(extractErrorMessage(err, 'fallback')).toBe('Phone must be a 10-digit number');
  });

  it('extracts the first field error when the backend message is a Zod field-error object', () => {
    const err = fakeAxiosError(400, { message: { phone: ['Phone must be a 10-digit number'] } });
    expect(extractErrorMessage(err, 'fallback')).toBe('Phone must be a 10-digit number');
  });

  it('falls back to the provided default for an unrecognized shape', () => {
    expect(extractErrorMessage(new Error('network down'), 'fallback')).toBe('fallback');
    expect(extractErrorMessage(fakeAxiosError(500, {}), 'fallback')).toBe('fallback');
  });
});
