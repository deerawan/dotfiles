import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyDiscount } from '../src/discount.js';

test('applies 10% off', () => assert.equal(applyDiscount(200, 10), 180));
test('rejects percent above 100', () => assert.throws(() => applyDiscount(100, 150), RangeError));
