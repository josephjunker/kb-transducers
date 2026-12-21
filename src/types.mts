/**
 * A stateful process which receives values.
 */
export type Consumer<StepInput, FinalResult> = () => {
    // Returns true if the caller should stop providing values
    step: (input: StepInput) => boolean;
    collect: () => FinalResult;
};

/**
 * A transformation which can be applied to sequences of values.
 */
export type Transformation<In, Out> = <Final>(
    next: Consumer<Out, Final>,
) => Consumer<In, Final>;

/**
 * The final consumer of a transformation pipeline.
 */
export type Collector<In, Final> = () => Consumer<In, Final>;

/**
 * The source of values which go into a transformation pipeline.
 */
export type Producer<A> = () => <T>(value: (t: A) => T, done: () => T) => T;
