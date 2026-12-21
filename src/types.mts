export type Consumer<StepInput, FinalResult> = () => {
    // Returns true if the caller should stop providing values
    step: (input: StepInput) => boolean;
    collect: () => FinalResult;
};

export type Transformation<In, Out> = <Final>(
    next: Consumer<Out, Final>,
) => Consumer<In, Final>;

export type Collector<In, Final> = () => Consumer<In, Final>;

export type Producer<A> = () => <T>(value: (t: A) => T, done: () => T) => T;
