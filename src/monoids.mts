/**
 * Signature for monoids, used by the `mConcat` consumer.
 *
 * A monoid must follow the following laws:
 *
 * Left identity:
 * For all x, `concat(empty(), x)` must equal x.
 *
 * Right identity:
 * For all x, `concat(x, empty())` must equal x.
 *
 * Associativity:
 * For all x, y, z,
 * `concat(x, concat(y, z))`
 * must equal
 * `concat(concat(x, y), z)`.
 */
export type Monoid<T> = {
    empty: () => T;
    concat: (left: T, right: T) => T;
};

/**
 * Add all numbers in a sequence.
 */
export const sum: Monoid<number> = {
    empty: () => 0,
    concat: (left, right) => left + right,
};

/**
 * Multiply all numbers in a sequence.
 */
export const product: Monoid<number> = {
    empty: () => 1,
    concat: (left, right) => left * right,
};

/**
 * Check whether every boolean in a sequence is true.
 */
export const allTrue: Monoid<boolean> = {
    empty: () => true,
    concat: (left, right) => left && right,
};

/**
 * Check whether any boolean in a sequence is true.
 */
export const anyTrue: Monoid<boolean> = {
    empty: () => false,
    concat: (left, right) => left || right,
};

/**
 * Find the largest number in a sequence.
 */
export const max: Monoid<number> = {
    empty: () => -Infinity,
    concat: (left, right) => Math.max(left, right),
};

/**
 * Find the smallest number in a sequence.
 */
export const min: Monoid<number> = {
    empty: () => Infinity,
    concat: (left, right) => Math.min(left, right),
};
