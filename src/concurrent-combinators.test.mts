import { suite } from "uvu";
import * as assert from "uvu/assert";
import {
    filter,
    identity,
    map,
    partitionLax,
    take,
} from "./basic-combinators.mts";
import {
    branchJoin,
    branchZip,
    forkJoin,
    forkZip,
    tap,
    tee,
} from "./concurrent-combinators.mts";
import { transformArray } from "./sugar.mts";
import { Pipeline } from "./pipeline.mts";
import { transform } from "./transform.mts";
import { cycle, forever } from "./producers.mts";
import { toArray } from "./collectors.mts";

const test_forkJoin = suite("fork");

test_forkJoin("Pipelines should be reusable", () => {
    const input = ["a", "bb", "ccc", "dddd"];

    const pipeline = forkJoin((x: string) => x.length % 2 === 0, {
        truePath: map((x: string) => x.length),
        falsePath: map((x: string) => x.length * 2),
    });

    // We need to ensure that using the same pipeline in multiple
    // passes doesn't leak state between them.
    const firstResult = transformArray(input, pipeline);
    const secondResult = transformArray(input, pipeline);

    assert.equal(firstResult, [2, 2, 6, 4]);
    assert.equal(secondResult, [2, 2, 6, 4]);
});

test_forkJoin("Early termination on one side", () => {
    const pipeline = forkJoin((x: string) => x.length % 2 === 0, {
        truePath: Pipeline.start(take<string>(2))
            .into(map((x) => x.toLocaleUpperCase()))
            .end(),
        falsePath: map((x: string) => x.toLocaleLowerCase()),
    });

    const arr = ["a", "bb", "ccc", "dddd", "eeeee", "ffffff", "ggggggg"];
    const result = transformArray(arr, pipeline);
    // We've dropped "ffffff" but continued on to process "ggggggg", so we know
    // that termination is not leaking between branches.
    assert.equal(result, ["a", "BB", "ccc", "DDDD", "eeeee", "ggggggg"]);
});

test_forkJoin("Early termination on both sides", () => {
    const pipeline = forkJoin((x: string) => x.length % 2 === 0, {
        truePath: Pipeline.start(take<string>(3))
            .into(map((x) => x.toLocaleUpperCase()))
            .end(),
        falsePath: Pipeline.start(take<string>(1))
            .into(map((x) => x.toLocaleLowerCase()))
            .end(),
    });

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
    const result = transformArray(arr, pipeline);
    assert.equal(result, ["a", "BB", "DDDD", "FFFFFF"]);
});

test_forkJoin("Works with partitionLax", () => {
    const pipeline = forkJoin((x: string) => x.length % 2 !== 0, {
        truePath: partitionLax(2),
        falsePath: partitionLax(3),
    });

    const arr = [
        "a",
        "bb",
        "ccc",
        "dddd",
        "eeeee",
        "ffffff",
        "ggggggg",
        "hhhhhhhh",
        "iiiiiiiii",
    ];
    const result = transformArray(arr, pipeline);

    assert.equal(result, [
        ["a", "ccc"],
        ["bb", "dddd", "ffffff"],
        ["eeeee", "ggggggg"],
        ["hhhhhhhh"],
        ["iiiiiiiii"],
    ]);
});

test_forkJoin("Works with partitionLax and take", () => {
    const pipeline = forkJoin((x: string) => x.length % 2 !== 0, {
        truePath: Pipeline.start(partitionLax(2)).into(take(2)).end(),
        falsePath: partitionLax(3),
    });

    const arr = [
        "a",
        "bb",
        "ccc",
        "dddd",
        "eeeee",
        "ffffff",
        "ggggggg",
        "hhhhhhhh",
        "iiiiiiiii",
    ];
    const result = transformArray(arr, pipeline);

    assert.equal(result, [
        ["a", "ccc"],
        ["bb", "dddd", "ffffff"],
        ["eeeee", "ggggggg"],
        ["hhhhhhhh"],
    ]);
});

test_forkJoin("Works with partitionLax and take, again", () => {
    const pipeline = forkJoin((x: string) => x.length % 2 !== 0, {
        truePath: Pipeline.start(take(3)).into(partitionLax(2)).end(),
        falsePath: partitionLax(3),
    });

    const arr = [
        "a",
        "bb",
        "ccc",
        "dddd",
        "eeeee",
        "ffffff",
        "ggggggg",
        "hhhhhhhh",
        "iiiiiiiii",
    ];
    const result = transformArray(arr, pipeline);

    assert.equal(result, [
        ["a", "ccc"],
        ["eeeee"],
        ["bb", "dddd", "ffffff"],
        ["hhhhhhhh"],
    ]);
});

test_forkJoin("forwards termination", () => {
    const result = transform(
        forever(0),
        Pipeline.start(
            forkJoin(() => true, {
                truePath: identity(),
                falsePath: identity(),
            }),
        )
            .into(take(5))
            .end(),
        toArray(),
    );

    assert.equal(result, [0, 0, 0, 0, 0]);
});

test_forkJoin.run();

const test_forkZip = suite("forkZip");

test_forkZip("buffers, without take", () => {
    const input = [1, 3, 2, 4, 6, 5, 7];

    const pipeline = forkZip(
        (x: number) => x % 2 === 0,
        {
            truePath: map((x) => String(x)),
            falsePath: map((x) => x + 10),
        },
        (left, right) => [left, right],
    );

    const result = transformArray(input, pipeline);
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
        {
            truePath: map((x) => String(x)),
            falsePath: Pipeline.start(map((x: number) => x + 10))
                .into(take(2))
                .end(),
        },
        (left, right) => [left, right],
    );

    const result = transformArray(input, pipeline);
    assert.equal(result, [
        ["2", 11],
        ["4", 13],
    ]);
});

test_forkZip("works with partitionLax", () => {
    const input = [1, 3, 2, 4, 6, 5, 7, 8, 9];

    const pipeline = forkZip(
        (x: number) => x % 2 === 0,
        {
            truePath: map((x) => String(x)),
            falsePath: partitionLax(2),
        },
        (left, right) => [left, right],
    );

    const result = transformArray(input, pipeline);
    assert.equal(result, [
        ["2", [1, 3]],
        ["4", [5, 7]],
        ["6", [9]],
    ]);
});

test_forkZip("works with partitionLax and take", () => {
    const input = [1, 2, 3, 4, 5, 6];

    const pipeline = forkZip(
        (x: number) => x % 2 === 0,
        {
            truePath: take(2),
            falsePath: partitionLax(2),
        },
        (left, right) => [left, right],
    );

    const result = transformArray(input, pipeline);
    assert.equal(result, [
        [2, [1, 3]],
        [4, [5]],
    ]);
});

test_forkZip("forwards termination", () => {
    const result = transform(
        cycle([0, 1]),
        Pipeline.start(
            forkZip(
                (x: number) => x % 2 === 0,
                {
                    truePath: identity(),
                    falsePath: identity(),
                },
                (x, y) => [x, y],
            ),
        )
            .into(take(3))
            .end(),
        toArray(),
    );

    assert.equal(result, [
        [0, 1],
        [0, 1],
        [0, 1],
    ]);
});

test_forkZip.run();

const test_branchJoin = suite("branch");

test_branchJoin("basic functionality", () => {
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

    const pipeline = branchJoin(selectBranch, {
        zero: take(0),
        one: map((x) => x + 10),
        two: filter((x) => x < 7),
        three: Pipeline.start(map((x: number) => x * 10))
            .into(take(2))
            .end(),
    });

    const result = transformArray(input, pipeline);
    assert.equal(result, [11, 2, 30, 15, 6, 70, 19, 23]);
});

test_branchJoin("works with partitionLax", () => {
    type ModuloThree = "zero" | "one" | "two";
    function selectBranch(i: number): ModuloThree {
        switch (i % 3) {
            case 0:
                return "zero";
            case 1:
                return "one";
            case 2:
                return "two";
            default:
                throw new Error("TILT: math is broken");
        }
    }

    const pipeline = branchJoin(selectBranch, {
        zero: Pipeline.start(take(2))
            .into(map((x) => [x]))
            .end(),
        one: partitionLax(2),
        two: partitionLax(3),
    });

    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

    const result = transformArray(input, pipeline);
    assert.equal(result, [[3], [1, 4], [6], [2, 5, 8], [7, 10], [11], [13]]);
});

test_branchJoin("forwards termination", () => {
    type ModuloThree = "zero" | "one" | "two";
    function selectBranch(i: number): ModuloThree {
        switch (i % 3) {
            case 0:
                return "zero";
            case 1:
                return "one";
            case 2:
                return "two";
            default:
                throw new Error("TILT: math is broken");
        }
    }

    const result = transform(
        forever(0),
        Pipeline.start(
            branchJoin(selectBranch, {
                zero: identity(),
                one: identity(),
                two: identity(),
            }),
        )
            .into(take(5))
            .end(),
        toArray(),
    );
    assert.equal(result, [0, 0, 0, 0, 0]);
});

test_branchJoin.run();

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
    const result = transformArray(input, pipeline);

    const expected = [
        [false, 1, 20, "3"],
        [true, 5, 60, "7"],
    ];

    assert.equal(result, expected);
});

test_branchZip("works with partitionLax", () => {
    type ModuloThree = "zero" | "one" | "two";
    function selectBranch(i: number): ModuloThree {
        switch (i % 3) {
            case 0:
                return "zero";
            case 1:
                return "one";
            case 2:
                return "two";
            default:
                throw new Error("TILT: math is broken");
        }
    }

    const pipeline = branchZip(
        selectBranch,
        {
            zero: take(2),
            one: partitionLax(2),
            two: partitionLax(3),
        },
        ({ zero, one, two }) => [zero, one, two] as const,
    );

    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const result = transformArray(input, pipeline);

    const expected = [
        [3, [1, 4], [2, 5, 8]],
        [6, [7, 10], [11]],
    ];

    assert.equal(result, expected);
});

test_branchZip("forwards termination", () => {
    type ModuloThree = "zero" | "one" | "two";
    function selectBranch(i: number): ModuloThree {
        switch (i % 3) {
            case 0:
                return "zero";
            case 1:
                return "one";
            case 2:
                return "two";
            default:
                throw new Error("TILT: math is broken");
        }
    }

    const result = transform(
        cycle([0, 1, 2]),
        Pipeline.start(
            branchZip(
                selectBranch,
                {
                    zero: identity(),
                    one: identity(),
                    two: identity(),
                },
                ({ zero, one, two }) => [zero, one, two],
            ),
        )
            .into(take(3))
            .end(),
        toArray(),
    );
    assert.equal(result, [
        [0, 1, 2],
        [0, 1, 2],
        [0, 1, 2],
    ]);
});

test_branchZip.run();

const test_tap = suite("tap");

test_tap("basic functionality", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const result = transformArray(
        input,
        tap(
            (x) => x % 2 === 1,
            map((x) => x * 2),
        ),
    );

    assert.equal(result, [2, 2, 6, 4, 10, 6, 14, 8]);
});

test_tap("works with take", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const result = transformArray(
        input,
        tap(
            (x) => x % 2 === 1,
            Pipeline.start(map((x: number) => x * 2))
                .into(take(3))
                .end(),
        ),
    );

    assert.equal(result, [2, 2, 6, 4, 10, 6, 8]);
});

test_tap("forwards termination", () => {
    const result = transform(
        forever(0),
        Pipeline.start(tap(() => true, identity()))
            .into(take(3))
            .end(),
        toArray(),
    );

    assert.equal(result, [0, 0, 0]);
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
        input,
        Pipeline.start(map((x: number) => x + 1))
            .into(tee((x) => x % 2 === 0, evenSink))
            .into(map((x) => x * 2))
            .into(tee((x) => x <= 8, smallSink))
            .into(take(5))
            .end(),
    );

    assert.equal(result, [4, 6, 8, 10, 12]);
    assert.equal(evens, [2, 4, 6]);
    assert.equal(smalls, [4, 6, 8]);
});

test_tee.run();
