import { CardTitle } from "@/components/ui/card";

interface QuestionCardProps {
  questionNumber: number;
  question: string;
  answer: string;
}

function QuestionAnswerCard({ questionNumber, question, answer }: QuestionCardProps) {
  return (
    <>
      <div className="mb-2 bg-surface-elevated border border-border-subtle rounded-2xl py-3">
        <div className="flex flex-row items-center">
          <CardTitle className="text-lg min-w-[42px] bg-accent text-primary rounded-full p-1 mx-3 tabular-nums">
            <p className="my-auto text-center">{questionNumber}</p>
          </CardTitle>
          <div className="flex flex-col p-1">
            <p className="font-medium text-foreground">{question}</p>
            <p className="text-secondary">{answer}</p>
          </div>
        </div>
      </div>
    </>
  );
}
export default QuestionAnswerCard;
