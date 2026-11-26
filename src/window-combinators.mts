import type { Transformation, ConsumerFactory } from "./types.mts";

export function slidingWindowMap<A, B>(
    windowSize: number,
    fn: (window: ReadonlyArray<A>) => B,
): Transformation<A, B> {
    return function <Final>(
        next: ConsumerFactory<B, Final>,
    ): ConsumerFactory<A, Final> {
        return () => {
            const k = next();

            let window: Array<A> = [];

            return {
                step: (input: A) => {
                    window.push(input);
                    if (window.length > windowSize) {
                        window.shift();
                        return k.step(fn(window));
                    }
                    return false;
                },
                collect: k.collect,
            };
        };
    };
}

export function slidingWindowMap2<A, B>(
    fn: (a1: A, a2: A) => B,
): Transformation<A, B> {
    return slidingWindowMap(2, ([x, y]) => fn(x!, y!));
}

export function slidingWindowMap3<A, B>(
    fn: (a1: A, a2: A, a3: A) => B,
): Transformation<A, B> {
    return slidingWindowMap(3, ([x, y, z]) => fn(x!, y!, z!));
}

export function slidingWindowMap4<A, B>(
    fn: (a1: A, a2: A, a3: A, a4: A) => B,
): Transformation<A, B> {
    return slidingWindowMap(4, ([x, y, z, a]) => fn(x!, y!, z!, a!));
}

export function slidingWindowFilter<A>(
    windowSize: number,
    fn: (window: ReadonlyArray<A>) => boolean,
): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
        return () => {
            const k = next();

            let window: Array<A> = [];

            return {
                step: (input: A) => {
                    window.push(input);
                    if (window.length > windowSize) {
                        window.shift();
                        return fn(window) ? k.step(input) : false;
                    }
                    return false;
                },
                collect: k.collect,
            };
        };
    };
}

export function slidingWindowFilter2<A>(
    fn: (a1: A, a2: A) => boolean,
): Transformation<A, A> {
    return slidingWindowFilter(2, ([x, y]) => fn(x!, y!));
}

export function slidingWindowFilter3<A>(
    fn: (a1: A, a2: A, a3: A) => boolean,
): Transformation<A, A> {
    return slidingWindowFilter(3, ([x, y, z]) => fn(x!, y!, z!));
}

export function slidingWindowFilter4<A>(
    fn: (a1: A, a2: A, a3: A, a4: A) => boolean,
): Transformation<A, A> {
    return slidingWindowFilter(4, ([x, y, z, a]) => fn(x!, y!, z!, a!));
}
