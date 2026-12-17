import { collectArray } from "./collectors.mts";
import type { Transformation, Producer } from "./types.mts";
import { transform } from "./consumers.mts";

export function produceArray<In, Out>(
    source: Producer<In>,
    transformation: Transformation<In, Out>,
): Array<Out> {
    return transform(source, transformation, collectArray());
}

export function fromArray<A>(arr: Array<A>): Producer<A> {
    return () => {
        let index = -1;

        return (value, done) => {
            index++;
            if (index >= arr.length) return done();
            return value(arr[index]!);
        };
    };
}

export function fromIterable<A>(iter: Iterable<A>): Producer<A> {
    return () => {
        const iterator = iter[Symbol.iterator]();

        return (value, done) => {
            const result = iterator.next();

            if (!result.done) return value(result.value);
            return done();
        };
    };
}

export function range(start: number, endInclusive: number): Producer<number> {
    return () => {
        if (start < endInclusive) {
            let i = start - 1;

            return (value, done) => {
                if (i === endInclusive) return done();
                i++;
                return value(i);
            };
        } else {
            let i = start + 1;

            return (value, done) => {
                if (i === endInclusive) return done();
                i--;
                return value(i);
            };
        }
    };
}

export function forever<T>(item: T): Producer<T> {
    return () => (value, done) => value(item);
}

export function foreverFrom<T>(fn: () => T): Producer<T> {
    return () => (value, done) => value(fn());
}

export function cycle<A>(items: Array<A>): Producer<A> {
    if (items.length === 0) throw new Error("Cannot cycle an empty array");
    return () => {
        let i = 0;
        return (value, done) => {
            const current = items[i]!;
            i++;
            if (i === items.length) i = 0;

            return value(current);
        };
    };
}

export function unfold<Seed, Output>(
    init: Seed,
    fn: <T>(
        seed: Seed,
        end: () => T,
        next: (seed: Seed, output: Output) => T,
    ) => T,
): Producer<Output> {
    return () => {
        let seed = init;
        let output: Output;
        let finished = false;

        const end = () => {
            finished = true;
            return undefined;
        };

        const next = (newSeed: Seed, newOutput: Output) => {
            seed = newSeed;
            output = newOutput;
        };

        return (value, done) => {
            fn(seed, end, next);
            if (finished) return done();
            return value(output);
        };
    };
}
