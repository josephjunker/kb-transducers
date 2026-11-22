import type { Transformation, ConsumerFactory } from "./types.mts";

export function forkJoin<In, Out>(
    fn: (t: In) => boolean,
    yes: Transformation<In, Out>,
    no: Transformation<In, Out>,
): Transformation<In, Out> {
    return function <Final>(
        next: ConsumerFactory<Out, Final>,
    ): ConsumerFactory<In, Final> {
        return () => {
            const kNext = next();

            let isYesDone = false;
            let isNoDone = false;

            const kYes = yes(() => kNext)();
            const kNo = no(() => kNext)();

            return {
                step: (input: In) => {
                    if (isYesDone && isNoDone) return true;
                    if (fn(input)) {
                        if (!isYesDone) {
                            isYesDone = kYes.step(input);
                        }
                        return isYesDone && isNoDone;
                    } else {
                        if (!isNoDone) {
                            isNoDone = kNo.step(input);
                        }
                        return isYesDone && isNoDone;
                    }
                },
                collect: () => kNext.collect(),
            };
        };
    };
}
