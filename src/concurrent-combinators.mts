import type { Transformation, ConsumerFactory, Consumer } from "./types.mts";

export function fork<In, Out>(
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
                collect: kNext.collect,
            };
        };
    };
}

export function forkZip<In, Left, Right, Out>(
    split: (t: In) => boolean,
    yes: Transformation<In, Left>,
    no: Transformation<In, Right>,
    combine: (left: Left, right: Right) => Out,
): Transformation<In, Out> {
    return function <Final>(
        next: ConsumerFactory<Out, Final>,
    ): ConsumerFactory<In, Final> {
        return () => {
            const kNext = next();

            let isYesDone = false;
            let isNoDone = false;

            const yesBuffer: Array<Left> = [];
            const noBuffer: Array<Right> = [];

            const kYes = yes(() => ({
                step: (left) => {
                    if (noBuffer.length > 0) {
                        const right = noBuffer.shift()!;
                        return kNext.step(combine(left, right));
                    } else {
                        yesBuffer.push(left);
                        return false;
                    }
                },
                collect: kNext.collect,
            }))();

            const kNo = no(() => ({
                step: (right) => {
                    if (yesBuffer.length > 0) {
                        const left = yesBuffer.shift()!;
                        return kNext.step(combine(left, right));
                    } else {
                        noBuffer.push(right);
                        return false;
                    }
                },
                collect: kNext.collect,
            }))();

            return {
                step: (input: In) => {
                    if (isYesDone && isNoDone) return true;

                    if (split(input)) {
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

export function branch<In, Branches extends string, Out>(
    selectBranch: (input: In) => Branches,
    branches: Record<Branches, Transformation<In, Out>>,
): Transformation<In, Out> {
    const branchNames: Array<Branches> = Object.keys(branches) as any;

    if (branchNames.length === 0)
        throw new Error("Must provide at least 1 branch");

    return function <Final>(
        next: ConsumerFactory<Out, Final>,
    ): ConsumerFactory<In, Final> {
        return () => {
            const kNext = next();

            const done: Record<Branches, boolean> = {} as any;
            const k: Record<Branches, Consumer<In, Final>> = {} as any;

            for (const branchName of branchNames) {
                done[branchName] = false;
                k[branchName] = branches[branchName](() => kNext)();
            }

            function allDone() {
                for (let i = 0; i < branchNames.length; i++) {
                    const branchName = branchNames[i]!;

                    if (!done[branchName]) return false;
                }

                return true;
            }

            return {
                step: (input: In) => {
                    const selectedBranch = selectBranch(input);
                    if (done[selectedBranch]) return allDone();
                    done[selectedBranch] = k[selectedBranch].step(input);
                    return allDone();
                },
                collect: kNext.collect,
            };
        };
    };
}
