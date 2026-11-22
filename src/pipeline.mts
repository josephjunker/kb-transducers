import type { Transformation } from "./types.mts";

export class Pipeline<In, Out> {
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
