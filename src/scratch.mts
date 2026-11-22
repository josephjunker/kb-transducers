import type { Consumer, ConsumerFactory, Transformation } from "./types.mts";

import { cons, nil, collectList, consumeList } from "./linked-lists.test.mts";
import { collectArray } from "./collectors.mts";
import { consumeArray } from "./consumers.mts";
import { Pipeline } from "./pipeline.mts";
import { map, take } from "./basic-combinators.mts";
import { forkJoin } from "./concurrent-combinators.mts";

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
