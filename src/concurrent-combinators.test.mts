import { suite } from "uvu";
import * as assert from "uvu/assert";
import { filter, identity, map, take } from "./basic-combinators.mts";
import {
    branch,
    branchZip,
    fork,
    forkZip,
    tap,
    tee,
} from "./concurrent-combinators.mts";
import { consumeArray, transformArray } from "./consumers.mts";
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

const test_forkZip = suite("forkZip");

test_forkZip("buffers, without take", () => {
    const input = [1, 3, 2, 4, 6, 5, 7];

    const pipeline = forkZip(
        (x: number) => x % 2 === 0,
        map((x) => String(x)),
        map((x) => x + 10),
        (left, right) => [left, right],
    );

    const result = transformArray(pipeline, input);
    assert.equal(result, [
        ["2", 11],
        ["4", 13],
        ["6", 15],
    ]);
});

test_forkZip("buffers, with take", () => {
    const input = [1, 3, 5, 2, 4, 6, 7];

    const pipeline = forkZip(
        (x: number) => x % 2 === 0,
        map((x) => String(x)),
        Pipeline.start(map((x: number) => x + 10))
            .into(take(2))
            .end(),
        (left, right) => [left, right],
    );

    const result = transformArray(pipeline, input);
    assert.equal(result, [
        ["2", 11],
        ["4", 13],
    ]);
});

test_forkZip.run();

const test_branch = suite("branch");

test_branch("basic functionality", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

    type ModuloFour = "zero" | "one" | "two" | "three";
    function selectBranch(i: number): ModuloFour {
        switch (i % 4) {
            case 0:
                return "zero";
            case 1:
                return "one";
            case 2:
                return "two";
            case 3:
                return "three";
            default:
                throw new Error("TILT: math is broken");
        }
    }

    const pipeline = branch(selectBranch, {
        zero: take(0),
        one: map((x) => x + 10),
        two: filter((x) => x < 7),
        three: Pipeline.start(map((x: number) => x * 10))
            .into(take(2))
            .end(),
    });

    const result = transformArray(pipeline, input);
    assert.equal(result, [11, 2, 30, 15, 6, 70, 19, 23]);
});

test_branch.run();

const test_branchZip = suite("branchZip");

test_branchZip("basic functionality", () => {
    type ModuloFour = "zero" | "one" | "two" | "three";
    function selectBranch(i: number): ModuloFour {
        switch (i % 4) {
            case 0:
                return "zero";
            case 1:
                return "one";
            case 2:
                return "two";
            case 3:
                return "three";
            default:
                throw new Error("TILT: math is broken");
        }
    }

    const pipeline = branchZip(
        selectBranch,
        {
            zero: Pipeline.start(take<number>(2))
                .into(map((x) => x > 5))
                .end(),
            one: identity(),
            two: Pipeline.start(map((x: number) => x * 10))
                .into(take(3))
                .end(),
            three: map((x) => String(x)),
        },
        ({ zero, one, two, three }) => [zero, one, two, three] as const,
    );

    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
    const result = transformArray(pipeline, input);

    const expected = [
        [false, 1, 20, "3"],
        [true, 5, 60, "7"],
    ];

    assert.equal(result, expected);
});

test_branchZip.run();

const test_tap = suite("tap");

test_tap("basic functionality", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const result = transformArray(
        tap(
            (x) => x % 2 === 1,
            map((x) => x * 2),
        ),
        input,
    );

    assert.equal(result, [2, 2, 6, 4, 10, 6, 14, 8]);
});

test_tap("works with take", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const result = transformArray(
        tap(
            (x) => x % 2 === 1,
            Pipeline.start(map((x: number) => x * 2))
                .into(take(3))
                .end(),
        ),
        input,
    );

    assert.equal(result, [2, 2, 6, 4, 10, 6, 8]);
});

test_tap.run();

const test_tee = suite("tee");

test_tee("works with take", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];

    const evens: Array<number> = [];
    const evenSink = (x: number) => evens.push(x);

    const smalls: Array<number> = [];
    const smallSink = (x: number) => smalls.push(x);

    const result = transformArray(
        Pipeline.start(map((x: number) => x + 1))
            .into(tee((x) => x % 2 === 0, evenSink))
            .into(map((x) => x * 2))
            .into(tee((x) => x <= 8, smallSink))
            .into(take(5))
            .end(),
        input,
    );

    assert.equal(result, [4, 6, 8, 10, 12]);
    assert.equal(evens, [2, 4, 6, 8]);
    assert.equal(smalls, [4, 6, 8]);
});

test_tap.run();
