import test from 'node:test';
import assert from 'node:assert/strict';
import { findRealRoots, parsePolynomial } from './polynomial.js';

test('parses products, implicit multiplication, powers, and equations', () => {
  assert.deepEqual(parsePolynomial('(x - 2)^3'), [-8, 12, -6, 1]);
  assert.deepEqual(parsePolynomial('2x(x + 1) - 4 = 0'), [-4, 2, 2]);
  assert.deepEqual(parsePolynomial('x^6 + 2x^3 + 1'), [1, 0, 0, 2, 0, 0, 1]);
  assert.equal(parsePolynomial('x^512').length, 513);
});

test('solves arbitrary-degree real roots, including repeated roots', () => {
  assert.deepEqual(findRealRoots(parsePolynomial('(x - 2)^5')), [2]);
  const roots = findRealRoots(parsePolynomial('x^4 - 5x^2 + 4'));
  assert.equal(roots.length, 4);
  roots.forEach((root, index) => assert.ok(Math.abs(root - [-2, -1, 1, 2][index]) < 1e-6));
});

test('rejects non-polynomial division and malformed powers', () => {
  assert.throws(() => parsePolynomial('1 / x'), /Division must be/);
  assert.throws(() => parsePolynomial('x^1.5'), /whole numbers/);
});
