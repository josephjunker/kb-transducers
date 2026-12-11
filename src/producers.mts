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
        let index = 0;

        return (setDone) => {
            if (index >= arr.length) return setDone();

            const value = arr[index]!;

            index++;

            return value;
        };
    };
}

export function fromIterable<A>(iter: Iterable<A>): Producer<A> {
    return () => {
        const iterator = iter[Symbol.iterator]();

        return (setDone) => {
            const result = iterator.next();

            if (!result.done) return result.value;
            return setDone();
        };
    };
}

export function range(start: number, endInclusive: number): Producer<number> {
    return () => {
        if (start < endInclusive) {
            let i = start - 1;

            return (setDone) => {
                if (i === endInclusive) return setDone();
                i++;
                return i;
            };
        } else {
            let i = start + 1;

            return (setDone) => {
                if (i === endInclusive) return setDone();
                i--;
                return i;
            };
        }
    };
}

export function forever<T>(value: T): Producer<T> {
    return () => (setDone) => value;
}

export function foreverFrom<T>(fn: () => T): Producer<T> {
    return () => fn;
}

export function cycle<A>(items: Array<A>): Producer<A> {
    if (items.length === 0) throw new Error("Cannot cycle an empty array");
    return () => {
        let i = 0;
        return (setDone) => {
            const value = items[i]!;
            i++;
            if (i === items.length) i = 0;

            return value;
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

        return (isDone) => {
            fn(seed, end, next);
            if (finished) return isDone();
            return output;
        };
    };
}
