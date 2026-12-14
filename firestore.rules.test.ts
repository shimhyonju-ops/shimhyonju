/**
 * Security Rules Specification Verification Matrix (Dirty Dozen)
 * Documents expected PERMISSION_DENIED vs ALLOW assertions for firestore.rules.
 */
export interface RuleTestCase {
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: RuleTestCase[] = [
  { name: 'Unauthenticated user read PII', collection: '/users/u1', operation: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user read PII', collection: '/users/u2', operation: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Self-assign admin role on create', collection: '/users/u1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow ghost field on user update', collection: '/users/u1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Spoofed admin email without email_verified', collection: '/books/b1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Create order for another userId', collection: '/orders/o1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Create order bypassing Pending status', collection: '/orders/o1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Customer modifies order totalAmount', collection: '/orders/o1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Customer modifies book price', collection: '/books/b1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Unscoped list query on orders', collection: '/orders', operation: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized document ID poisoning', collection: '/books/' + 'a'.repeat(200), operation: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Forged historical createdAt timestamp', collection: '/orders/o1', operation: 'create', expected: 'PERMISSION_DENIED' },
];
