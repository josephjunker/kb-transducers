import { type Consumer, type Transformation } from "./types.mts";

export function accumulatorMap<A, B, Acc>(
    fn: <T>(acc: Acc, input: A, k: (output: B, acc: Acc) => T) => T,
    acc: Acc,
): Transformation<A, B> {
    return function <Final>(next: Consumer<B, Final>): Consumer<A, Final> {
        return () => {
            const k = next();

            let currentAcc = acc;
            let currentResult: B;

            function accept(output: B, acc: Acc) {
                currentAcc = acc;
                currentResult = output;
            }

            return {
                step: (input: A) => {
                    fn(currentAcc, input, accept);
                    return k.step(currentResult);
                },
                collect: k.collect,
            };
        };
    };
}

export function accumulatorFilter<A, Acc>(
    fn: <T>(acc: Acc, input: A, k: (keep: boolean, acc: Acc) => T) => T,
    acc: Acc,
): Transformation<A, A> {
    return function <Final>(next: Consumer<A, Final>): Consumer<A, Final> {
        return () => {
            const k = next();

            let currentAcc = acc;
            let currentKeep: boolean;

            function accept(keep: boolean, acc: Acc) {
                currentAcc = acc;
                currentKeep = keep;
            }

            return {
                step: (input: A) => {
                    fn(currentAcc, input, accept);
                    if (currentKeep) return k.step(input);
                    return false;
                },
                collect: k.collect,
            };
        };
    };
}
