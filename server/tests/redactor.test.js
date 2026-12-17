import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isObviousPlaceholder,
  redactEvidence,
  shouldSuppressSecretFinding,
} from '../src/utils/redactor.js';

describe('redactor', () => {
  it('redacts AWS access key IDs while keeping short non-sensitive prefix', () => {
    // Constructed synthetic test token (not a real credential)
    const fakeKey = 'AKIA' + '9X8W7V6U5T4S3R2Q';
    const output = redactEvidence(`const awsKey = "${fakeKey}";`);
    assert.equal(output.includes(fakeKey), false);
    assert.match(output, /AKIA\*\*\*\[REDACTED\]/);
  });

  it('redacts PEM private key blocks', () => {
    const samplePem =
      '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEAtestmaterial\n-----END RSA PRIVATE KEY-----';
    const output = redactEvidence(samplePem);
    assert.equal(output.includes('MIIEowIBAAKCAQEAtestmaterial'), false);
    assert.match(output, /\[REDACTED_PRIVATE_KEY_MATERIAL\]/);
  });

  it('redacts hardcoded API keys, GitHub tokens, and password literals', () => {
    const fakeGh = 'ghp_' + 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6';
    const line1 = redactEvidence(`const token = "${fakeGh}";`);
    assert.equal(line1.includes(fakeGh), false);
    assert.match(line1, /ghp_\*\*\*\[REDACTED\]/);

    const line2 = redactEvidence('const dbPassword = "SuperRealPassword!99";');
    assert.equal(line2.includes('SuperRealPassword!99'), false);
    assert.match(line2, /\[REDACTED\]/);
  });

  it('redacts inline credentials inside database connection URIs', () => {
    const uri = 'mongodb+srv://adminUser:mySecretPass123@cluster0.example.mongodb.net/app';
    const output = redactEvidence(uri);
    assert.equal(output.includes('mySecretPass123'), false);
    assert.match(output, /mongodb\+srv:\/\/adminUser:\[REDACTED\]@cluster0/);
  });

  it('detects obvious placeholders and suppresses noisy secret matches', () => {
    assert.equal(isObviousPlaceholder('YOUR_API_KEY_HERE'), true);
    assert.equal(isObviousPlaceholder('changeme'), true);
    assert.equal(isObviousPlaceholder('<INSERT_TOKEN>'), true);
    assert.equal(isObviousPlaceholder('x9K2mP7qL4vR8tW1'), false);

    assert.equal(
      shouldSuppressSecretFinding('vibeshield.secrets.hardcoded-password-token', 'password = "YOUR_PASSWORD_HERE"'),
      true
    );
    assert.equal(
      shouldSuppressSecretFinding('vibeshield.secrets.aws-access-key', 'AKIAIOSFODNN7EXAMPLE'),
      true
    );
    assert.equal(
      shouldSuppressSecretFinding('vibeshield.secrets.hardcoded-password-token', 'password = "Str0ngProdValue!42"'),
      false
    );
  });

  it('truncates long evidence excerpts to protect storage and prompt sizes', () => {
    const longLine = 'a'.repeat(500);
    const output = redactEvidence(longLine);
    assert.equal(output.length <= 240, true);
    assert.equal(output.endsWith('...'), true);
  });
});
