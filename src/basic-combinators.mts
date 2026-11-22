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

export function concatArrays<A>(): Transformation<Array<A>, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<Array<A>, Final> {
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
                collect: () => k.collect(),
            };
        };
    };
}

export function arrayPartitions<A>(size: number): Transformation<A, Array<A>> {
    if (size <= 0) throw new Error("Minimum partition size is 1");

    return function <Final>(
        next: ConsumerFactory<Array<A>, Final>,
    ): ConsumerFactory<A, Final> {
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

export function arrayPartitionsBy<A, B>(
    fn: (a: A) => B,
): Transformation<A, Array<A>> {
    return function <Final>(
        next: ConsumerFactory<Array<A>, Final>,
    ): ConsumerFactory<A, Final> {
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
