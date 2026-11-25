import type { Monoid } from "./monoids.mts";
import type { ConsumerFactory } from "./types.mts";

export function collectArray<T>(): ConsumerFactory<T, Array<T>> {
    const result: Array<T> = [];

    return () => ({
        step: (input: T) => {
            result.push(input);
            return false;
        },
        collect: () => result,
    });
}

export function reduce<T, Result>(
    accumulator: Result,
    fn: (acc: Result, t: T) => Result,
): () => ConsumerFactory<T, Result> {
    return () => {
        let result = accumulator;

        return () => ({
            step: (input: T) => {
                result = fn(result, input);
                return false;
            },
            collect: () => result,
        });
    };
}

export function mConcat<T>(monoid: Monoid<T>): () => ConsumerFactory<T, T> {
    return () => {
        let result = monoid.empty();

        return () => ({
            step: (input: T) => {
                result = monoid.concat(result, input);
                return false;
            },
            collect: () => result,
        });
    };
}

export function joinStrings(
    joiner?: string,
): () => ConsumerFactory<string, string> {
    return () => {
        let strings: Array<String> = [];

        return () => ({
            step: (input: string) => {
                strings.push(input);
                return false;
            },
            collect: () => strings.join(joiner),
        });
    };
}

export function sink<T>(
    fn: (t: T) => undefined,
): () => ConsumerFactory<T, undefined> {
    return () => {
        return () => ({
            step: (input: T) => {
                fn(input);
                return false;
            },
            collect: () => undefined,
        });
    };
}
