import type { Transformation } from "./types.mts";

/**
 * Utility for easy composition of transformations.
 * It is sometimes necessary to provide an explicit type to the first
 * transformation in the pipeline.
 *
 * @example
 * ```
 * Pipeline
 *     .start(map((x: number) => x + 1))
 *     .into(filter(x => x % 2 === 0))
 *     .end(),
 * ```
 */
export class Pipeline<In, Out> {
    private readonly transformation: Transformation<In, Out>;

    private constructor(transformation: Transformation<In, Out>) {
        this.transformation = transformation;
    }

    public static start<In, Out>(
        transformation: Transformation<In, Out>,
    ): Pipeline<In, Out> {
        return new Pipeline(transformation);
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
}
