import { describe, expect, it } from 'vitest';
import { applicationScopeWhere, canActOnApplication, canViewApplication } from '../src/lib/rbac.js';

const admin = { id: 'admin-1', role: 'ADMIN' as const, jurisdiction: 'Uttar Pradesh (State)' };
const supervisor = { id: 'sup-1', role: 'SUPERVISOR' as const, jurisdiction: 'Lucknow Sadar Tehsil' };
const officer = { id: 'off-1', role: 'OFFICER' as const, jurisdiction: 'Lucknow Sadar Tehsil' };

describe('applicationScopeWhere', () => {
  it('gives Admin an unrestricted scope', () => {
    expect(applicationScopeWhere(admin)).toEqual({});
  });

  it('scopes Supervisor to their jurisdiction', () => {
    expect(applicationScopeWhere(supervisor)).toEqual({ jurisdiction: 'Lucknow Sadar Tehsil' });
  });

  it('scopes Officer to applications assigned to them only', () => {
    expect(applicationScopeWhere(officer)).toEqual({ assignedOfficerId: 'off-1' });
  });
});

describe('canViewApplication', () => {
  const appInLucknow = { jurisdiction: 'Lucknow Sadar Tehsil', assignedOfficerId: 'off-1' };
  const appInVaranasi = { jurisdiction: 'Varanasi Sadar Tehsil', assignedOfficerId: 'off-2' };

  it('lets Admin view any application', () => {
    expect(canViewApplication(admin, appInVaranasi)).toBe(true);
  });

  it('lets Supervisor view applications only in their own jurisdiction', () => {
    expect(canViewApplication(supervisor, appInLucknow)).toBe(true);
    expect(canViewApplication(supervisor, appInVaranasi)).toBe(false);
  });

  it('lets Officer view only applications assigned to them', () => {
    expect(canViewApplication(officer, appInLucknow)).toBe(true);
    expect(canViewApplication(officer, appInVaranasi)).toBe(false);
  });
});

describe('canActOnApplication', () => {
  it('lets Admin act on any application', () => {
    expect(canActOnApplication(admin, { assignedOfficerId: 'someone-else' })).toBe(true);
  });

  it('lets the assigned Officer act, but not another officer', () => {
    expect(canActOnApplication(officer, { assignedOfficerId: 'off-1' })).toBe(true);
    expect(canActOnApplication(officer, { assignedOfficerId: 'off-2' })).toBe(false);
  });

  it('never lets Supervisor act - they are read-only by design', () => {
    expect(canActOnApplication(supervisor, { assignedOfficerId: 'off-1' })).toBe(false);
  });
});
