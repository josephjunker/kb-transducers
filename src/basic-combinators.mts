import type { Transformation, Consumer } from "./types.mts";

/**
 * Map each value with the given function.
 */
export function map<A, B>(fn: (a: A) => B): Transformation<A, B> {
    return function <Final>(next: Consumer<B, Final>): Consumer<A, Final> {
        return () => {
            const k = next();

            return {
                step: (input: A) => k.step(fn(input)),
                collect: k.collect,
            };
        };
    };
}

/**
 * Drop values for which the provided function returns `false`.
 */
export function filter<T>(fn: (t: T) => boolean) {
    return function <Final>(next: Consumer<T, Final>): Consumer<T, Final> {
        return () => {
            const k = next();

            return {
                step: (input: T) => (fn(input) ? k.step(input) : false),
                collect: k.collect,
            };
        };
    };
}

/**
 * Keep the first N values and then drop the rest.
 */
export function take<A>(count: number): Transformation<A, A> {
    if (count < 0) throw new Error("count must be >= 0");

    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const k = next();

            let taken = 0;

            return {
                step: (a: A) => {
                    taken++;
                    if (taken > count) {
                        return true;
                    }
                    const nextIsDone = k.step(a);

                    return nextIsDone || taken === count;
                },
                collect: k.collect,
            };
        };
    };
}

/**
 * Drop the first N values and then keep the rest.
 */
export function drop<A>(count: number): Transformation<A, A> {
    if (count < 0) throw new Error("count must be >= 0");

    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const k = next();

            let dropped = 0;

            return {
                step: (a: A) => {
                    dropped++;
                    if (dropped > count) {
                        return k.step(a);
                    } else {
                        return false;
                    }
                },
                collect: k.collect,
            };
        };
    };
}

/**
 * Take values as long as a predicate returns `true`, then drop the rest
 * once it becomes `false`.
 */
export function takeWhile<A>(
    predicate: (a: A) => boolean,
): Transformation<A, A> {
    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const k = next();

            let stillTaking = true;

            return {
                step: (a: A) => {
                    stillTaking = stillTaking && predicate(a);
                    if (stillTaking) return k.step(a);
                    return true;
                },
                collect: k.collect,
            };
        };
    };
}

/**
 * Drop values as long as a predicate returns `true`, then keep the rest
 * once it becomes `false`.
 */
export function dropWhile<A>(
    predicate: (a: A) => boolean,
): Transformation<A, A> {
    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const k = next();

            let stillDropping = true;

            return {
                step: (a: A) => {
                    stillDropping = stillDropping && predicate(a);
                    if (stillDropping) return false;
                    return k.step(a);
                },
                collect: k.collect,
            };
        };
    };
}

/**
 * Given a sequence of arrays, produce a sequence of their elements in order.
 */
export function concat<A>(): Transformation<Array<A>, A> {
    return function <Final>(
        next: Consumer<A, Final>,
    ): Consumer<Array<A>, Final> {
        return () => {
            const k = next();

            return {
                step: (arr: Array<A>) => {
                    for (let i = 0; i < arr.length; i++) {
                        const isDone = k.step(arr[i]!);
                        if (isDone) return true;
                    }

                    return false;
                },
                collect: k.collect,
            };
        };
    };
}

/**
 * Break a sequence of values into a sequence of arrays of length N. If N does not
 * evenly divide the number of elements in the sequence, the last array will have a
 * length less than N.
 *
 * @example
 * ```
 * transformArray([1, 2, 3, 4, 5], partitionLax(2))
 * // produces [[1, 2], [3, 4], [5]]
 * ```
 */
export function partitionLax<A>(size: number): Transformation<A, Array<A>> {
    if (size <= 0) throw new Error("Minimum partition size is 1");

    return function <Final>(
        next: Consumer<Array<A>, Final>,
    ): Consumer<A, Final> {
        return () => {
            const k = next();

            let currentPartition: Array<A> = [];
            let isDone = false;

            return {
                step: (a: A) => {
                    currentPartition.push(a);
                    if (currentPartition.length === size) {
                        isDone = k.step(currentPartition);
                        currentPartition = [];
                        return isDone;
                    }
                    return false;
                },
                collect: () => {
                    if (currentPartition.length > 0 && !isDone) {
                        k.step(currentPartition);
                    }

                    return k.collect();
                },
            };
        };
    };
}

/**
 * Break a sequence of values into a sequence of arrays of length N. If N does not
 * evenly divide the number of elements in the sequence, the remainder will be dropped.
 *
 * @example
 * ```
 * transformArray([1, 2, 3, 4, 5], partitionStrict(2))
 * // produces [[1, 2], [3, 4]]
 * ```
 */
export function partitionStrict<A>(size: number): Transformation<A, Array<A>> {
    if (size <= 0) throw new Error("Minimum partition size is 1");

    return function <Final>(
        next: Consumer<Array<A>, Final>,
    ): Consumer<A, Final> {
        return () => {
            const k = next();

            let currentPartition: Array<A> = [];
            let isDone = false;

            return {
                step: (a: A) => {
                    currentPartition.push(a);
                    if (currentPartition.length === size) {
                        isDone = k.step(currentPartition);
                        currentPartition = [];
                        return isDone;
                    }
                    return false;
                },
                collect: k.collect,
            };
        };
    };
}

/**
 * Given a transformation, partition a sequence into arrays whose elements all return
 * the same value for the transformation. The transformation's results will be compared
 * with `===`, so `B` should be a primitive type.
 *
 * @example
 * ```
 * transformArray(
 *     [1, 3, 2, 5, 7, 6, 8],
 *     partitionBy((x: number) => x % 2 === 0));
 * // returns [[1, 3], [2], [5, 7], [6, 8]]
 * ```
 */
export function partitionBy<A, B>(
    fn: (a: A) => B,
): Transformation<A, Array<A>> {
    return function <Final>(
        next: Consumer<Array<A>, Final>,
    ): Consumer<A, Final> {
        return () => {
            const k = next();

            let currentPartition: Array<A> = [];
            let lastResult: B;

            let isDone = false;

            return {
                step: (a: A) => {
                    const separatorResult = fn(a);

                    if (currentPartition.length === 0) {
                        currentPartition.push(a);
                        lastResult = separatorResult;
                        return false;
                    }

                    if (separatorResult !== lastResult) {
                        isDone = k.step(currentPartition);
                        lastResult = separatorResult;
                        currentPartition = [a];
                    } else {
                        currentPartition.push(a);
                    }

                    return isDone;
                },
                collect: () => {
                    if (currentPartition.length > 0 && !isDone) {
                        k.step(currentPartition);
                    }

                    return k.collect();
                },
            };
        };
    };
}

/**
 * Keep the first item from the sequence and drop the rest.
 */
export function first<A>(): Transformation<A, A> {
    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const k = next();

            return {
                step: (a) => {
                    k.step(a);
                    return true;
                },
                collect: k.collect,
            };
        };
    };
}

/**
 * Leave the sequence unchanged.
 */
export function identity<A>(): Transformation<A, A> {
    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            return next();
        };
    };
}

/**
 * Replace the sequence with a constant value. Usually one would rather use
 * the `forever` producer.
 */
export function constant<A, B>(value: B): Transformation<A, B> {
    return function <Final>(next: Consumer<B, Final>): Consumer<A, Final> {
        return () => {
            const kNext = next();

            return {
                step: (a) => kNext.step(value),
                collect: kNext.collect,
            };
        };
    };
}

/**
 * Remove duplicates from a sequence. Values are returned in the order in which
 * they are received. `===` is used for equality, so `A` should be a primitive type.
 * Use `uniqueBy` for object types. Holds values in a buffer for the duration of the
 * transformation.
 *
 * @example
 * ```
 * transformArray([1, 2, 1, 3, 2, 2, 4], unique());
 * // returns [1, 2, 3, 4]
 * ```
 */
export function unique<A>(): Transformation<A, A> {
    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const kNext = next();

            const cache = new Set();

            return {
                step: (a) => {
                    if (cache.has(a)) {
                        return false;
                    } else {
                        cache.add(a);
                        return kNext.step(a);
                    }
                },
                collect: kNext.collect,
            };
        };
    };
}

/**
 * Given a mapping function, remove values from a sequence whose mapped values are equal
 * to previously encountered values. Values are returned in the order in which they
 * are received. `===` is used for equality, so `B` should be a primitive type.
 * Holds values in a buffer for the duration of the transformation.
 *
 * This is mostly useful if you want to perform a uniqueness operation on object types.
 *
 * @example
 * ```
 * transformArray(
 * [
 *     { species: "dog" },
 *     { species: "cat" },
 *     { species: "dog" },
 *     { species: "crow" },
 *     { species: "cat" },
 *     { species: "cat" },
 * ], uniqueBy(x => x.species));
 *
 * // returns [
 * //    { species: "dog" },
 * //    { species: "cat" },
 * //    { species: "crow" },
 * // ]
 * ```
 */
export function uniqueBy<A, B>(indexFn: (a: A) => B): Transformation<A, A> {
    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const kNext = next();

            const cache = new Set<B>();

            return {
                step: (a) => {
                    const index = indexFn(a);

                    if (cache.has(index)) {
                        return false;
                    } else {
                        cache.add(index);
                        return kNext.step(a);
                    }
                },
                collect: kNext.collect,
            };
        };
    };
}

/**
 * Remove sequential duplicates from a sequence. Non-sequential duplicates are not
 * affected. `===` is used for equality comparison so `A` should be a primitive type.
 * Use `dedupeBy` for object types.
 */
export function dedupe<A>(): Transformation<A, A> {
    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const kNext = next();

            let isFirstItem = true;
            let last: A;

            return {
                step: (a) => {
                    if (isFirstItem) {
                        isFirstItem = false;
                        last = a;
                        return kNext.step(a);
                    }

                    if (last === a) {
                        return false;
                    } else {
                        last = a;
                        return kNext.step(a);
                    }
                },
                collect: kNext.collect,
            };
        };
    };
}

/**
 * Given a mapping function, remove sequential values whose mapped values are equal.
 * Non-sequential duplicates are not affected. `===` is used for equality comparison,
 * so `B` should be a primitive type.
 */
export function dedupeBy<A, B>(indexFn: (a: A) => B): Transformation<A, A> {
    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const kNext = next();

            let isFirstItem = true;
            let last: B;

            return {
                step: (a) => {
                    if (isFirstItem) {
                        isFirstItem = false;
                        last = indexFn(a);
                        return kNext.step(a);
                    }

                    const current = indexFn(a);

                    if (last === current) {
                        return false;
                    } else {
                        last = current;
                        return kNext.step(a);
                    }
                },
                collect: kNext.collect,
            };
        };
    };
}

/**
 * Duplicate each value of a sequence N times.
 *
 * @example
 * ```
 * transformArray([1, 2, 3], duplicate(2));
 * // returns [1, 1, 2, 2, 3, 3]
 * ```
 */
export function duplicate<A>(repeats: number): Transformation<A, A> {
    if (repeats < 1) throw new Error("Repeats must be at least 1");

    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const kNext = next();

            return {
                step: (a) => {
                    for (let i = 0; i < repeats; i++) {
                        const done = kNext.step(a);
                        if (done) return true;
                    }

                    return false;
                },
                collect: kNext.collect,
            };
        };
    };
}

/**
 * Insert a value between each element in a sequence.
 *
 * @example
 * ```
 * transformArray([1, 2, 3, 4], intersperse(0));
 * // returns [1, 0, 2, 0, 3, 0, 4]
 * ```
 */
export function intersperse<A>(value: A): Transformation<A, A> {
    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const kNext = next();

            let isFirst = true;

            return {
                step: (a) => {
                    if (isFirst) {
                        isFirst = false;
                        return kNext.step(a);
                    } else {
                        let isDone = kNext.step(value);
                        if (isDone) return true;
                        return kNext.step(a);
                    }
                },
                collect: kNext.collect,
            };
        };
    };
}
