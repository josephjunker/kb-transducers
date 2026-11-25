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
                collect: kNext.collect,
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

export function branchZip<
    In,
    Branches extends string,
    BranchMappings extends Record<Branches, unknown>,
    Out,
>(
    selectBranch: (input: In) => Branches,
    branches: {
        [K in keyof BranchMappings]: Transformation<In, BranchMappings[K]>;
    },
    combine: (entry: BranchMappings) => Out,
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
            const buffers: {
                [K in keyof BranchMappings]: Array<BranchMappings[K]>;
            } = {} as any;
            const consumers: Record<Branches, Consumer<In, Final>> = {} as any;

            for (const branchName of branchNames) {
                done[branchName] = false;
                buffers[branchName] = [];

                consumers[branchName] = branches[branchName](() => ({
                    step: (input) => {
                        buffers[branchName].push(input);
                        const chunk = getChunk();
                        if (!chunk) return false;
                        return kNext.step(combine(chunk));
                    },
                    collect: kNext.collect,
                }))();
            }

            function allDone() {
                for (let i = 0; i < branchNames.length; i++) {
                    const branchName = branchNames[i]!;

                    if (!done[branchName]) return false;
                }

                return true;
            }

            function getChunk(): BranchMappings | undefined {
                const result = {} as BranchMappings;

                for (let i = 0; i < branchNames.length; i++) {
                    const branchName: Branches = branchNames[i]!;
                    if (buffers[branchName].length === 0) return undefined;
                }

                for (let i = 0; i < branchNames.length; i++) {
                    const branchName: Branches = branchNames[i]!;
                    result[branchName] = buffers[branchName].shift()!;
                }

                return result;
            }

            return {
                step: (input: In) => {
                    const selectedBranch = selectBranch(input);
                    if (done[selectedBranch]) return allDone();
                    done[selectedBranch] =
                        consumers[selectedBranch].step(input);
                    return allDone();
                },
                collect: kNext.collect,
            };
        };
    };
}
// Up next: tap

export function tap<A>(
    selector: (a: A) => boolean,
    transform: Transformation<A, A>,
): Transformation<A, A> {
    return function <Final>(
        next: ConsumerFactory<A, Final>,
    ): ConsumerFactory<A, Final> {
        return () => {
            const kNext = next();

            let isBranchDone = false;

            const kBranched = transform(() => kNext)();

            return {
                step: (input) => {
                    if (selector(input)) {
                        if (isBranchDone) return false;
                        isBranchDone = kBranched.step(input);
                        return false;
                    } else {
                        return kNext.step(input);
                    }
                },
                collect: kNext.collect,
            };
        };
    };
}

export function tee<T>(
    selector: (t: T) => boolean,
    observer: (t: T) => void,
): Transformation<T, T> {
    return function <Final>(
        next: ConsumerFactory<T, Final>,
    ): ConsumerFactory<T, Final> {
        return () => {
            const kNext = next();

            return {
                step: (t: T) => {
                    if (selector(t)) observer(t);
                    return kNext.step(t);
                },
                collect: kNext.collect,
            };
        };
    };
}
