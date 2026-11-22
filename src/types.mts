export type Consumer<StepInput, FinalResult> = {
    // Returns true if the consumer should stop providing values
    step: (input: StepInput) => boolean;
    collect: () => FinalResult;
};

export type ConsumerFactory<StepInput, FinalResult> = () => Consumer<
    StepInput,
    FinalResult
>;

export type Transformation<In, Out> = <Final>(
    next: ConsumerFactory<Out, Final>,
) => ConsumerFactory<In, Final>;
