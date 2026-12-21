import { suite } from "uvu";
import * as assert from "uvu/assert";
import { transformArray } from "./sugar.mts";
import { slidingWindowMap } from "./window-combinators.mts";
import { Pipeline } from "./pipeline.mts";
import { take } from "./basic-combinators.mts";

const test_slidingWindowMap = suite("slidingWindowMap");

test_slidingWindowMap("works", () => {
    let i = 0;

    const result = transformArray(
        [1, 2, 3, 4, 5, 6, 7, 8, 9],
        slidingWindowMap(5, (window) => {
            switch (i) {
                case 0:
                    assert.equal(window, [1, 2, 3, 4, 5]);
                    break;
                case 1:
                    assert.equal(window, [2, 3, 4, 5, 6]);
                    break;
                case 2:
                    assert.equal(window, [3, 4, 5, 6, 7]);
                    break;
                case 3:
                    assert.equal(window, [4, 5, 6, 7, 8]);
                    break;
                case 4:
                    assert.equal(window, [5, 6, 7, 8, 9]);
                    break;
                default:
                    throw new Error("bad");
            }

            i++;
            return window[0]! + window[1]!;
        }),
    );

    assert.equal(result, [3, 5, 7, 9, 11]);
});

test_slidingWindowMap("works with take", () => {
    const result = transformArray(
        [1, 2, 3, 4, 5, 6, 7, 8, 9],
        Pipeline.start(
            slidingWindowMap(2, (window: ReadonlyArray<number>) => window[0]),
        )
            .into(take(3))
            .end(),
    );

    assert.equal(result, [1, 2, 3]);
});

test_slidingWindowMap("works with take, again", () => {
    const result = transformArray(
        [1, 2, 3, 4, 5, 6, 7, 8, 9],
        Pipeline.start(take<number>(5))
            .into(slidingWindowMap(3, (window) => window[0]))
            .end(),
    );

    assert.equal(result, [1, 2, 3]);
});

test_slidingWindowMap.run();
