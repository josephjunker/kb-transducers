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

export function drop<A>(count: number): Transformation<A, A> {
    if (count < 0) throw new Error("count must be >= 0");

    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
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
                collect: () => k.collect(),
            };
        };
    };
}

export function takeWhile<A>(
    predicate: (a: A) => boolean,
): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
        return () => {
            const k = next();

            let stillTaking = true;

            return {
                step: (a: A) => {
                    stillTaking = stillTaking && predicate(a);
                    if (stillTaking) return k.step(a);
                    return true;
                },
                collect: () => k.collect(),
            };
        };
    };
}

export function dropWhile<A>(
    predicate: (a: A) => boolean,
): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
        return () => {
            const k = next();

            let stillDropping = true;

            return {
                step: (a: A) => {
                    stillDropping = stillDropping && predicate(a);
                    if (stillDropping) return false;
                    return k.step(a);
                },
                collect: () => k.collect(),
            };
        };
    };
}

export function concat<A>(): Transformation<Array<A>, A> {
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

export function partitionLax<A>(size: number): Transformation<A, Array<A>> {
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

export function partitionStrict<A>(size: number): Transformation<A, Array<A>> {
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
                collect: k.collect,
            };
        };
    };
}

export function partitionBy<A, B>(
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

export function first<A>(): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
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

export function identity<A>(): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
        return () => {
            return next();
        };
    };
}

export function constant<A, B>(value: B): Transformation<A, B> {
    return function <Final>(
        next: ConsumerFactory<B, Final>,
    ): ConsumerFactory<A, Final> {
        return () => {
            const kNext = next();

            return {
                step: (a) => kNext.step(value),
                collect: kNext.collect,
            };
        };
    };
}

export function unique<A>(): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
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

export function uniqueBy<A, B>(indexFn: (a: A) => B): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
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

export function dedupe<A>(): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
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

export function dedupeBy<A, B>(indexFn: (a: A) => B): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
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

export function duplicate<A>(repeats: number): Transformation<A, A> {
    if (repeats < 1) throw new Error("Repeats must be at least 1");

    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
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

export function intersperse<A>(value: A): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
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
