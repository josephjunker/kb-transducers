import type { Transformation, ConsumerFactory } from "./types.mts";

export function map<A, B>(fn: (a: A) => B): Transformation<A, B> {
    return function <Final>(
        next: ConsumerFactory<B, Final>,
    ): ConsumerFactory<A, Final> {
        return () => {
            const k = next();

            return {
                step: (input: A) => k.step(fn(input)),
                collect: () => k.collect(),
            };
        };
    };
}

export function filter<T>(fn: (t: T) => boolean) {
    return function <Final>(
        next: ConsumerFactory<T, Final>,
    ): ConsumerFactory<T, Final> {
        return () => {
            const k = next();

            return {
                step: (input: T) => (fn(input) ? k.step(input) : false),
                collect: () => k.collect(),
            };
        };
    };
}

export function take<A>(count: number): Transformation<A, A> {
    if (count < 0) throw new Error("count must be >= 0");

    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
        return () => {
            const k = next();

            let taken = 0;

            return {
                step: (a: A) => {
                    taken++;
                    if (taken > count) {
                        return true;
                    }
                    return k.step(a);
                },
                collect: () => k.collect(),
            };
        };
    };
}
