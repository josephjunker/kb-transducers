export type Monoid<T> = {
    empty: () => T;
    concat: (left: T, right: T) => T;
};

export const sum: Monoid<number> = {
    empty: () => 0,
    concat: (left, right) => left + right,
};

export const product: Monoid<number> = {
    empty: () => 1,
    concat: (left, right) => left * right,
};

export const allTrue: Monoid<boolean> = {
    empty: () => true,
    concat: (left, right) => left && right,
};

export const anyTrue: Monoid<boolean> = {
    empty: () => false,
    concat: (left, right) => left || right,
};

export const max: Monoid<number> = {
    empty: () => -Infinity,
    concat: (left, right) => Math.max(left, right),
};

export const min: Monoid<number> = {
    empty: () => Infinity,
    concat: (left, right) => Math.min(left, right),
};
