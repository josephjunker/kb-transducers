type List<T> = Cons<T> | Nil;

type Cons<T> = {
    tag: "Cons";
    head: T;
    tail: List<T>;
};

type Nil = {
    tag: "Nil";
};

function cons<T>(head: T, tail: List<T>): List<T> {
    return {
        tag: "Cons",
        head,
        tail,
    };
}

function nil(): Nil {
    return { tag: "Nil" };
}

function reverse<T>(list: List<T>): List<T> {
    let result: List<T> = nil();
    let current = list;

    while (current.tag === "Cons") {
        result = cons(current.head, result);
        current = current.tail;
    }

    return result;
}

// ----------------------------
type Consumer<StepInput, FinalResult> = {
    // Returns true if the consumer should stop providing values
    step: (input: StepInput) => boolean;
    collect: () => FinalResult;
};

type ConsumerFactory<StepInput, FinalResult> = () => Consumer<
    StepInput,
    FinalResult
>;

type Transformation<In, Out> = <Final>(
    next: ConsumerFactory<Out, Final>,
) => ConsumerFactory<In, Final>;

// -----------------------------

class Pipeline<In, Out> {
    private readonly transformation: Transformation<In, Out>;

    private constructor(transformation: Transformation<In, Out>) {
        this.transformation = transformation;
    }

    public into<NewOut>(
        transformation: Transformation<Out, NewOut>,
    ): Pipeline<In, NewOut> {
        return new Pipeline((consumerFactory) =>
            this.transformation(transformation(consumerFactory)),
        );
    }

    public end(): Transformation<In, Out> {
        return this.transformation;
    }

    public static start<In, Out>(
        transformation: Transformation<In, Out>,
    ): Pipeline<In, Out> {
        return new Pipeline(transformation);
    }
}

// -----------------------------

function map<A, B>(fn: (a: A) => B): Transformation<A, B> {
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

function filter<T>(fn: (t: T) => boolean) {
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

function collectList<T>(): ConsumerFactory<T, List<T>> {
    let result: List<T> = nil();

    return () => ({
        step: (input: T) => {
            result = cons(input, result);
            return false;
        },
        collect: () => reverse(result),
    });
}

function collectArray<T>(): ConsumerFactory<T, Array<T>> {
    const result: Array<T> = [];

    return () => ({
        step: (input: T) => {
            result.push(input);
            return false;
        },
        collect: () => result,
    });
}

function forkJoin<In, Out>(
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

function consumeList<In, Out, Final>(
    transformation: Transformation<In, Out>,
    collector: () => ConsumerFactory<Out, Final>,
): (list: List<In>) => Final {
    const k = transformation(collector())();

    return (list: List<In>) => {
        let current = list;
        while (current.tag === "Cons") {
            const result = k.step(current.head);

            if (result) {
                return k.collect();
            }

            current = current.tail;
        }

        return k.collect();
    };
}

function consumeArray<In, Out, Final>(
    transformation: Transformation<In, Out>,
    collector: () => ConsumerFactory<Out, Final>,
): (arr: Array<In>) => Final {
    const k = transformation(collector())();

    return (arr: Array<In>) => {
        if (arr.length === 0) return k.collect();

        for (const item of arr) {
            const result = k.step(item);

            if (result) {
                return k.collect();
            }
        }

        return k.collect();
    };
}

// -----------------------

// Example: Running a pipeline twice does not leak state

const fullPipeline_1 = forkJoin(
    (x: string) => x.length % 2 === 0,
    map((x: string) => x.length),
    map((x: string) => (x || "_").charCodeAt(0)),
);

const list_1 = cons("a", cons("bb", cons("ccc", cons("dddd", nil()))));

const fullResult_1_1 = consumeList(fullPipeline_1, collectList)(list_1);
const fullResult_1_2 = consumeList(fullPipeline_1, collectList)(list_1);
console.dir(fullResult_1_1, { depth: null });
console.dir(fullResult_1_2, { depth: null });

// Example of when fork/join would be hard to do without.
// The `take` would require a reduce which accumulates state followed
// by a filter if we couldn't split the filter out for separate processing.
//
// Worth noting in the blog post: If we took the reduce approach we'd basically be re-implementing
// "take" via a reduce. Using forkJoin lets us reuse this functionality by composition.
const fullPipeline_2 = forkJoin(
    (x: string) => x.length % 2 === 0,
    Pipeline.start(take<string>(2))
        .into(map((x) => x.toLocaleUpperCase()))
        .end(),
    map((x: string) => x.toLocaleLowerCase()),
);

const arr_2 = ["a", "bb", "ccc", "dddd", "eeeee", "ffffff", "ggggggg"];
const result_2 = consumeArray(fullPipeline_2, collectArray)(arr_2);
console.dir(result_2);

// Example: both forked paths terminating early

const fullPipeline_3 = forkJoin(
    (x: string) => x.length % 2 === 0,
    Pipeline.start(take<string>(2))
        .into(map((x) => x.toLocaleUpperCase()))
        .end(),
    Pipeline.start(take<string>(5))
        .into(map((x: string) => x.toLocaleLowerCase()))
        .end(),
);

const arr_3 = [
    "a",
    "bb",
    "ccc",
    "dddd",
    "eeeee",
    "ffffff",
    "ggggggg",
    "hhhhhhhh",
    "iiiiiiiii",
    "jjjjjjjjjj",
    "kkkkkkkkkkk",
    "llllllllllll",
];
const result_3 = consumeArray(fullPipeline_3, collectArray)(arr_3);
console.dir(result_3);