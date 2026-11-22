import { suite } from "uvu";
import * as assert from "uvu/assert";
import { map, take } from "./basic-combinators.mts";
import { fork } from "./concurrent-combinators.mts";
import { consumeArray } from "./consumers.mts";
import { collectArray } from "./collectors.mts";
import { Pipeline } from "./pipeline.mts";

const test_fork = suite("fork");

test_fork("Pipelines should be reusable", () => {
    const input = ["a", "bb", "ccc", "dddd"];

    const pipeline = fork(
        (x: string) => x.length % 2 === 0,
        map((x: string) => x.length),
        map((x: string) => x.length * 2),
    );

    // We need to ensure that using the same pipeline in multiple
    // passes doesn't leak state between them.
    const firstResult = consumeArray(pipeline, collectArray, input);
    const secondResult = consumeArray(pipeline, collectArray, input);

    assert.equal(firstResult, [2, 2, 6, 4]);
    assert.equal(secondResult, [2, 2, 6, 4]);
});

test_fork("Early termination on one side", () => {
    const pipeline = fork(
        (x: string) => x.length % 2 === 0,
        Pipeline.start(take<string>(2))
            .into(map((x) => x.toLocaleUpperCase()))
            .end(),
        map((x: string) => x.toLocaleLowerCase()),
    );

    const arr = ["a", "bb", "ccc", "dddd", "eeeee", "ffffff", "ggggggg"];
    const result = consumeArray(pipeline, collectArray, arr);
    // We've dropped "ffffff" but continued on to process "ggggggg", so we know
    // that termination is not leaking between branches.
    assert.equal(result, ["a", "BB", "ccc", "DDDD", "eeeee", "ggggggg"]);
});

test_fork("Early termination on both sides", () => {
    const pipeline = fork(
        (x: string) => x.length % 2 === 0,
        Pipeline.start(take<string>(3))
            .into(map((x) => x.toLocaleUpperCase()))
            .end(),
        Pipeline.start(take<string>(1))
            .into(map((x) => x.toLocaleLowerCase()))
            .end(),
    );

    const arr = [
        "a",
        "bb",
        "ccc",
        "dddd",
        "eeeee",
        "ffffff",
        "ggggggg",
        "hhhhhhhh",
    ];
    const result = consumeArray(pipeline, collectArray, arr);
    assert.equal(result, ["a", "BB", "DDDD", "FFFFFF"]);
});

test_fork.run();
