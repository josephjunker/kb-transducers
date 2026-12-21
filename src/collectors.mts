import type { Monoid } from "./monoids.mts";
import type { Consumer } from "./types.mts";

/**
 * Collect the results of a transformation to an array.
 */
export function toArray<T>(): Consumer<T, Array<T>> {
    return () => {
        const result: Array<T> = [];

        return {
            step: (input: T) => {
                result.push(input);
                return false;
            },
            collect: () => result,
        };
    };
}

/**
 * Perform a reduce to collapse the results of a transformation into
 * a single value.
 */
export function reduce<T, Result>(
    accumulator: Result,
    fn: (acc: Result, t: T) => Result,
): Consumer<T, Result> {
    return () => {
        let result = accumulator;

        return {
            step: (input: T) => {
                result = fn(result, input);
                return false;
            },
            collect: () => result,
        };
    };
}

/**
 * Combine the results of a transformation into a single value
 * using a monoid.
 */
export function mConcat<T>(monoid: Monoid<T>): Consumer<T, T> {
    return () => {
        let result = monoid.empty();
        return {
            step: (input: T) => {
                result = monoid.concat(result, input);
                return false;
            },
            collect: () => result,
        };
    };
}

/**
 * Combine the results of a transformation which produces strings into
 * a single string, using `Array.prototype.join()`.
 */
export function joinStrings(joiner?: string): Consumer<string, string> {
    return () => {
        let strings: Array<String> = [];

        return {
            step: (input: string) => {
                strings.push(input);
                return false;
            },
            collect: () => strings.join(joiner),
        };
    };
}

/**
 * Pipe the results of a transformation out into a side-effecting function.
 */
export function sink<T>(fn: (t: T) => void): Consumer<T, undefined> {
    return () => ({
        step: (input: T) => {
            fn(input);
            return false;
        },
        collect: () => undefined,
    });
}
