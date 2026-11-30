import { decryptPassword, encryptPassword } from './password-crypto';

describe('password-crypto', () => {
  it('has the layout the AMRIT backend expects: 64 hex salt + 32 hex iv + base64 ciphertext', () => {
    const out = encryptPassword('Doctor@123');
    expect(out).toMatch(/^[0-9a-f]{64}[0-9a-f]{32}[A-Za-z0-9+/=]+$/);
  });

  it('round-trips', () => {
    expect(decryptPassword(encryptPassword('Doctor@123'))).toBe('Doctor@123');
  });

  it('never sends the same ciphertext twice (random salt + iv)', () => {
    expect(encryptPassword('same')).not.toBe(encryptPassword('same'));
  });

  it('does not contain the plain password', () => {
    expect(encryptPassword('Doctor@123')).not.toContain('Doctor@123');
  });
});
