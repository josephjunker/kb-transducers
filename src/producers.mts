import {
    Collector,
    ConsumerFactory,
    Producer,
    Transformation,
} from "./types.mts";

export function produce<In, Out, Final>(
    source: Producer<In>,
    transformation: Transformation<In, Out>,
    collector: Collector<Out, Final>,
): Final {
    return source(transformation(collector()));
}

export function range(start: number, endInclusive: number): Producer<number> {
    return function <Final>(next: ConsumerFactory<number, Final>): Final {
        const kNext = next();

        if (start < endInclusive) {
            for (let i = start; i <= endInclusive; i++) {
                const done = kNext.step(i);
                if (done) break;
            }
        } else {
            for (let i = endInclusive; i >= start; i--) {
                const done = kNext.step(i);
                if (done) break;
            }
        }

        return kNext.collect();
    };
}

export function forever<A>(a: A): Producer<A> {
    return function <Final>(next: ConsumerFactory<A, Final>): Final {
        const kNext = next();

        while (true) {
            const done = kNext.step(a);
            if (done) break;
        }

        return kNext.collect();
    };
}

export function foreverFrom<A>(fn: () => A): Producer<A> {
    return function <Final>(next: ConsumerFactory<A, Final>): Final {
        const kNext = next();

        while (true) {
            const done = kNext.step(fn());
            if (done) break;
        }

        return kNext.collect();
    };
}

export function cycle<A>(items: Array<A>): Producer<A> {
    return function <Final>(next: ConsumerFactory<A, Final>): Final {
        const kNext = next();

        if (items.length === 0) return kNext.collect();

        let i = 0;

        while (true) {
            const done = kNext.step(items[i]!);
            if (done) break;

            i++;
            if (i >= items.length) i = 0;
        }

        return kNext.collect();
    };
}

export function unfold<Seed, Output>(
    seed: Seed,
    getNext: (seed: Seed) => { value: Output; newSeed: Seed },
): Producer<Output> {
    return function <Final>(next: ConsumerFactory<Output, Final>): Final {
        const kNext = next();

        let currentSeed = seed;

        while (true) {
            const { value, newSeed } = getNext(currentSeed);
            currentSeed = newSeed;
            const done = kNext.step(value);
            if (done) break;
        }

        return kNext.collect();
    };
}
