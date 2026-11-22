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
