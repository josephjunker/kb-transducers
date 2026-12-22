import { identity } from "./basic-combinators.mts";
import type { Transformation, Consumer } from "./types.mts";

/**
 * Use a predicate to split the incoming sequence into two sequences,
 * and then apply separate transformations to each sub-sequence. Values
 * are re-combined into a final sequence in the order in which they were
 * received.
 */
export function forkJoin<In, Out>(
    fn: (t: In) => boolean,
    branches: {
        truePath: Transformation<In, Out>;
        falsePath: Transformation<In, Out>;
    },
): Transformation<In, Out> {
    const yes = branches.truePath;
    const no = branches.falsePath;

    return function <Final>(next: Consumer<Out, Final>): Consumer<In, Final> {
        return () => {
            const kNext = next();

            let isYesDone = false;
            let isNoDone = false;

            let downstreamTerminated = false;

            const kYes = yes(() => ({
                step: (out) => {
                    const isDone = kNext.step(out);
                    if (isDone) downstreamTerminated = true;
                    return isDone;
                },
                collect: () => void undefined,
            }))();

            const kNo = no(() => ({
                step: (out) => {
                    const isDone = kNext.step(out);
                    if (isDone) downstreamTerminated = true;
                    return isDone;
                },
                collect: () => void undefined,
            }))();

            let yesCollected = false;
            let noCollected = false;

            let sawYesLast = true;

            return {
                step: (input: In) => {
                    if (fn(input)) {
                        if (!isYesDone) {
                            sawYesLast = true;
                            isYesDone = kYes.step(input);

                            if (isYesDone) {
                                yesCollected = true;
                                kYes.collect();
                            }
                        }
                        return downstreamTerminated || (isYesDone && isNoDone);
                    } else {
                        if (!isNoDone) {
                            sawYesLast = false;
                            isNoDone = kNo.step(input);

                            if (isNoDone) {
                                noCollected = true;
                                kNo.collect();
                            }
                        }
                        return downstreamTerminated || (isYesDone && isNoDone);
                    }
                },
                collect: () => {
                    if (sawYesLast) {
                        if (!noCollected) kNo.collect();
                        if (!yesCollected) kYes.collect();
                    } else {
                        if (!yesCollected) kYes.collect();
                        if (!noCollected) kNo.collect();
                    }
                    return kNext.collect();
                },
            };
        };
    };
}

/**
 * Use a predicate to split the incoming sequence into two sequences,
 * and then apply separate transformations to each sub-sequence. Values
 * are re-combined into a final sequence by zipping pairs of transformed
 * values together in the order in which they were received.
 */
export function forkZip<In, Left, Right, Out>(
    split: (t: In) => boolean,
    branches: {
        truePath: Transformation<In, Left>;
        falsePath: Transformation<In, Right>;
    },
    combine: (left: Left, right: Right) => Out,
): Transformation<In, Out> {
    return function <Final>(next: Consumer<Out, Final>): Consumer<In, Final> {
        const yes = branches.truePath;
        const no = branches.falsePath;
        return () => {
            const kNext = next();

            let isYesDone = false;
            let isNoDone = false;
            let downstreamTerminated = false;

            const yesBuffer: Array<Left> = [];
            const noBuffer: Array<Right> = [];

            const kYes = yes(() => ({
                step: (left) => {
                    if (noBuffer.length > 0) {
                        const right = noBuffer.shift()!;
                        const isDone = kNext.step(combine(left, right));
                        if (isDone) downstreamTerminated = true;
                        return isDone;
                    } else {
                        yesBuffer.push(left);
                        return false;
                    }
                },
                collect: () => void undefined,
            }))();

            const kNo = no(() => ({
                step: (right) => {
                    if (yesBuffer.length > 0) {
                        const left = yesBuffer.shift()!;
                        const isDone = kNext.step(combine(left, right));
                        if (isDone) downstreamTerminated = true;
                        return isDone;
                    } else {
                        noBuffer.push(right);
                        return false;
                    }
                },
                collect: () => void undefined,
            }))();

            let yesCollected = false;
            let noCollected = false;

            let sawYesLast = true;

            return {
                step: (input: In) => {
                    if (isYesDone && isNoDone) return true;

                    if (split(input)) {
                        if (!isYesDone) {
                            sawYesLast = true;

                            isYesDone = kYes.step(input);
                            if (isYesDone) {
                                kYes.collect();
                                yesCollected = true;
                            }
                        }
                        return downstreamTerminated || (isYesDone && isNoDone);
                    } else {
                        if (!isNoDone) {
                            sawYesLast = false;

                            isNoDone = kNo.step(input);
                            if (isNoDone) {
                                kNo.collect();
                                noCollected = true;
                            }
                        }
                        return downstreamTerminated || (isYesDone && isNoDone);
                    }
                },
                collect: () => {
                    if (sawYesLast) {
                        if (!noCollected) kNo.collect();
                        if (!yesCollected) kYes.collect();
                    } else {
                        if (!yesCollected) kYes.collect();
                        if (!noCollected) kNo.collect();
                    }
                    return kNext.collect();
                },
            };
        };
    };
}

/**
 * Use a categorization function to split the incoming sequence into multiple
 * sequences, and then apply separate transformations to each sub-sequence.
 * Values are re-combined into a final sequence in the order in which they were
 * received.
 *
 * @example
 * ```
 * type ModuloFour = "zero" | "one" | "two" | "three";
 * function selectBranch(i: number): ModuloFour {
 *     switch (i % 4) {
 *         case 0:
 *             return "zero";
 *         case 1:
 *             return "one";
 *         case 2:
 *             return "two";
 *         case 3:
 *             return "three";
 *         default:
 *             throw new Error("TILT: math is broken");
 *     }
 * }
 *
 *  const pipeline = branchJoin(selectBranch, {
 *    zero: take(0),
 *    one: map((x) => x + 10),
 *    two: filter((x) => x < 7),
 *    three: Pipeline.start(map((x: number) => x * 10))
 *        .into(take(2))
 *        .end(),
 * });
 * ```
 */
export function branchJoin<In, Branches extends string, Out>(
    selectBranch: (input: In) => Branches,
    branches: Record<Branches, Transformation<In, Out>>,
): Transformation<In, Out> {
    const branchNames: Array<Branches> = Object.keys(branches) as any;

    if (branchNames.length === 0)
        throw new Error("Must provide at least 1 branch");

    return function <Final>(next: Consumer<Out, Final>): Consumer<In, Final> {
        return () => {
            const kNext = next();

            const done: Map<Branches, boolean> = new Map();
            const recency: Map<Branches, number> = new Map();
            const calledCollect: Record<Branches, boolean> = {} as any;
            const k: Map<
                Branches,
                {
                    step: (x: In) => boolean;
                    collect: () => undefined;
                }
            > = new Map();
            let downstreamTerminated = false;

            for (const branchName of branchNames) {
                done.set(branchName, false);
                k.set(
                    branchName,
                    branches[branchName](() => ({
                        step: (out) => {
                            const isDone = kNext.step(out);
                            if (isDone) downstreamTerminated = true;
                            return isDone;
                        },
                        collect: () => void undefined,
                    }))(),
                );
                recency.set(branchName, 0);
                calledCollect[branchName] = false;
            }

            function allDone() {
                for (let i = 0; i < branchNames.length; i++) {
                    const branchName = branchNames[i]!;

                    if (!done.get(branchName)) return false;
                }

                return true;
            }

            let recencyCounter = 0;

            return {
                step: (input: In) => {
                    recencyCounter++;
                    const selectedBranch = selectBranch(input);
                    if (done.get(selectedBranch)) return allDone();
                    recency.set(selectedBranch, recencyCounter);

                    const branchIsDone = k.get(selectedBranch)!.step(input);
                    done.set(selectedBranch, branchIsDone);

                    if (branchIsDone) k.get(selectedBranch)!.collect();

                    return downstreamTerminated || allDone();
                },
                collect: () => {
                    for (const [branchName, isDone] of done.entries()) {
                        if (isDone) recency.delete(branchName);
                    }

                    const branchesByLeastRecency = [...recency].sort(
                        ([_, left], [__, right]) => left - right,
                    );

                    for (let i = 0; i < branchesByLeastRecency.length; i++) {
                        const branchToTrigger = branchesByLeastRecency[i]![0];
                        k.get(branchToTrigger)!.collect();
                    }

                    return kNext.collect();
                },
            };
        };
    };
}

/**
 * Use a categorization function to split the incoming sequence into multiple
 * sequences, and then apply separate transformations to each sub-sequence.
 * Values are re-combined into a final sequence by zipping them together.
 *
 * @example
 * ```
 * type ModuloFour = "zero" | "one" | "two" | "three";
 * function selectBranch(i: number): ModuloFour {
 *    switch (i % 4) {
 *        case 0:
 *            return "zero";
 *        case 1:
 *            return "one";
 *        case 2:
 *            return "two";
 *        case 3:
 *            return "three";
 *        default:
 *            throw new Error("TILT: math is broken");
 *    }
 * }
 *
 * const pipeline = branchZip(
 *    selectBranch,
 *    {
 *        zero: Pipeline.start(take<number>(2))
 *            .into(map((x) => x > 5))
 *            .end(),
 *        one: identity(),
 *        two: Pipeline.start(map((x: number) => x * 10))
 *            .into(take(3))
 *            .end(),
 *        three: map((x) => String(x)),
 *    },
 *    ({ zero, one, two, three }) => [zero, one, two, three] as const
 * );
 * ```
 */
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

    return function <Final>(next: Consumer<Out, Final>): Consumer<In, Final> {
        return () => {
            const kNext = next();

            const done: Map<Branches, boolean> = new Map();
            const buffers: {
                [K in keyof BranchMappings]: Array<BranchMappings[K]>;
            } = {} as any;
            const consumers: Record<
                Branches,
                {
                    step: (x: In) => boolean;
                    collect: () => undefined;
                }
            > = {} as any;
            const recency: Map<Branches, number> = new Map();
            const calledCollect: Record<Branches, boolean> = {} as any;
            let downstreamTerminated = false;

            for (const branchName of branchNames) {
                done.set(branchName, false);
                buffers[branchName] = [];

                consumers[branchName] = branches[branchName](() => ({
                    step: (input) => {
                        buffers[branchName].push(input);
                        const chunk = getChunk();
                        if (!chunk) return false;
                        const isDone = kNext.step(combine(chunk));
                        if (isDone) downstreamTerminated = true;
                        return isDone;
                    },
                    collect: () => void undefined,
                }))();

                recency.set(branchName, 0);
                calledCollect[branchName] = false;
            }

            function allDone() {
                if (downstreamTerminated) return true;

                for (let i = 0; i < branchNames.length; i++) {
                    const branchName = branchNames[i]!;

                    if (!done.get(branchName)) return false;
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

            let i = 0;

            return {
                step: (input: In) => {
                    i++;
                    const selectedBranch = selectBranch(input);
                    if (done.get(selectedBranch)) return allDone();

                    recency.set(selectedBranch, i);

                    const isDone = consumers[selectedBranch].step(input);
                    if (isDone) {
                        done.set(selectedBranch, isDone);
                        consumers[selectedBranch].collect();
                        calledCollect[selectedBranch] = true;
                    }

                    return allDone();
                },
                collect: () => {
                    for (const [branchName, isDone] of done.entries()) {
                        if (isDone) recency.delete(branchName);
                    }

                    const branchesByLeastRecency = [...recency].sort(
                        ([_, left], [__, right]) => left - right,
                    );

                    for (let i = 0; i < branchesByLeastRecency.length; i++) {
                        const branchToTrigger = branchesByLeastRecency[i]![0];
                        consumers[branchToTrigger].collect();
                    }

                    return kNext.collect();
                },
            };
        };
    };
}

/**
 * Given a predicate, apply a transformation to the sequence of values for
 * which the predicate returns `true`, leaving values for which it returns
 * `false` unchanged. Transformed values are re-inserted in the order in
 * which they arrived.
 *
 * @example
 *
 * ```
 * transformArray(
 *     [1, 2, 3, 4],
 *     tap(
 *         (x) => x % 2 === 1,
 *         map((x) => x * 2),
 *     ),
 * );
 *
 * // result is [2, 2, 6, 4]
 * ```
 */
export function tap<A>(
    selector: (a: A) => boolean,
    transform: Transformation<A, A>,
): Transformation<A, A> {
    return forkJoin(selector, {
        truePath: transform,
        falsePath: identity(),
    });
}

/**
 * Given a predicate function, pass values for which the predicate returns `true`
 * into a side-effecting function. The sequence of values remains unchanged.
 */
export function tee<T>(
    selector: (t: T) => boolean,
    observer: (t: T) => void,
): Transformation<T, T> {
    return function <Final>(next: Consumer<T, Final>): Consumer<T, Final> {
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
