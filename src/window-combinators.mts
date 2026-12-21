import type { Transformation, Consumer } from "./types.mts";

/**
 * Slide a window over the input, mapping each value based on itself and
 * the window preceding it. The window array must not be modified by the
 * mapping function.
 */
export function slidingWindowMap<A, B>(
    windowSize: number,
    fn: (window: ReadonlyArray<A>) => B,
): Transformation<A, B> {
    return function <Final>(next: Consumer<B, Final>): Consumer<A, Final> {
        return () => {
            const k = next();

            let window: Array<A> = [];

            return {
                step: (input: A) => {
                    window.push(input);
                    if (window.length >= windowSize) {
                        const done = k.step(fn(window));
                        window.shift();
                        return done;
                    }
                    return false;
                },
                collect: k.collect,
            };
        };
    };
}

/**
 * Slide a window over the input, mapping each value based on itself and
 * the item preceding it.
 */
export function slidingWindowMap2<A, B>(
    fn: (a1: A, a2: A) => B,
): Transformation<A, B> {
    return slidingWindowMap(2, ([x, y]) => fn(x!, y!));
}

/**
 * Slide a window over the input, mapping each value based on itself and
 * the two items preceding it.
 */
export function slidingWindowMap3<A, B>(
    fn: (a1: A, a2: A, a3: A) => B,
): Transformation<A, B> {
    return slidingWindowMap(3, ([x, y, z]) => fn(x!, y!, z!));
}

/**
 * Slide a window over the input, mapping each value based on itself and
 * the three items preceding it.
 */
export function slidingWindowMap4<A, B>(
    fn: (a1: A, a2: A, a3: A, a4: A) => B,
): Transformation<A, B> {
    return slidingWindowMap(4, ([x, y, z, a]) => fn(x!, y!, z!, a!));
}
