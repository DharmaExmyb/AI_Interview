import { ModalBody, ModalFooter, ModalHeader } from "@/components/dashboard/Modal";
import QuestionCard from "@/components/dashboard/interview/create-popup/questionCard";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useInterviews } from "@/contexts/interviews.context";
import type { InterviewBase, Question } from "@/types/interview";
import { useClerk, useOrganization } from "@clerk/nextjs";
import axios from "axios";
import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";

interface Props {
  interviewData: InterviewBase;
  setProceed: (proceed: boolean) => void;
  setOpen: (open: boolean) => void;
}

function QuestionsPopup({ interviewData, setProceed, setOpen }: Props) {
  const { user } = useClerk();
  const { organization } = useOrganization();
  const [isClicked, setIsClicked] = useState(false);

  const [questions, setQuestions] = useState<Question[]>(interviewData.questions);
  const [description, setDescription] = useState<string>(interviewData.description.trim());
  const { fetchInterviews } = useInterviews();

  const endOfListRef = useRef<HTMLDivElement>(null);
  const prevQuestionLengthRef = useRef(questions.length);

  const handleInputChange = (id: string, newQuestion: Question) => {
    setQuestions(
      questions.map((question) =>
        question.id === id ? { ...question, ...newQuestion } : question,
      ),
    );
  };

  const handleDeleteQuestion = (id: string) => {
    if (questions.length === 1) {
      setQuestions(
        questions.map((question) => ({
          ...question,
          question: "",
          follow_up_count: 1,
        })),
      );

      return;
    }
    setQuestions(questions.filter((question) => question.id !== id));
  };

  const handleAddQuestion = () => {
    if (questions.length < interviewData.question_count) {
      setQuestions([...questions, { id: uuidv4(), question: "", follow_up_count: 1 }]);
    }
  };

  const onSave = async () => {
    try {
      interviewData.user_id = user?.id || "";
      interviewData.organization_id = organization?.id || "";

      interviewData.questions = questions;
      interviewData.description = description;

      const sanitizedInterviewData = {
        ...interviewData,
        interviewer_id: interviewData.interviewer_id.toString(),
        response_count: interviewData.response_count.toString(),
        logo_url: organization?.imageUrl || "",
      };

      await axios.post("/api/create-interview", {
        organizationName: organization?.name,
        interviewData: sanitizedInterviewData,
      });
      setIsClicked(false);
      fetchInterviews();
      setOpen(false);
    } catch (error) {
      console.error("Error creating interview:", error);
    }
  };

  useEffect(() => {
    if (questions.length > prevQuestionLengthRef.current) {
      endOfListRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevQuestionLengthRef.current = questions.length;
  }, [questions.length]);

  const totalSlots = interviewData.question_count;
  const filled = questions.filter((q) => q.question.trim() !== "").length;
  const isValid =
    !isClicked &&
    questions.length >= totalSlots &&
    description.trim() !== "" &&
    !questions.some((q) => q.question.trim() === "");

  return (
    <div className="w-[40rem]">
      <ModalHeader
        eyebrow="Interview Setup"
        title="Review questions"
        subtitle="Tune the AI-generated questions and write the candidate-facing description."
        pill={{ tone: "primary", label: "Step 2 of 2" }}
        trailing={
          <button
            type="button"
            onClick={() => setProceed(false)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border-subtle bg-surface-elevated text-xs text-secondary hover:text-foreground hover:border-border-strong transition-colors duration-base ease-out-expo"
          >
            <ArrowLeft size={12} />
            Back
          </button>
        }
      />
      <ModalBody>
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            <span>Questions</span>
            <span className="font-mono normal-case tracking-normal tabular-nums">
              <span className={filled === totalSlots ? "text-success" : "text-foreground"}>
                {filled}
              </span>
              <span className="text-muted-foreground"> / {totalSlots} ready</span>
            </span>
          </div>

          <ScrollArea className="max-h-[22rem] -mx-1 px-1">
            <div className="flex flex-col gap-3">
              {questions.map((question, index) => (
                <QuestionCard
                  key={question.id}
                  questionNumber={index + 1}
                  questionData={question}
                  onDelete={handleDeleteQuestion}
                  onQuestionChange={handleInputChange}
                />
              ))}
              <div ref={endOfListRef} />
            </div>
          </ScrollArea>

          {questions.length < totalSlots && (
            <button
              type="button"
              className="self-center inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-dashed border-border-strong text-secondary hover:text-foreground hover:border-primary hover:bg-accent transition-all duration-base ease-out-expo"
              onClick={handleAddQuestion}
            >
              <Plus size={14} strokeWidth={2.2} className="text-primary" />
              <span className="text-xs font-medium">Add question</span>
              <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                {questions.length + 1} / {totalSlots}
              </span>
            </button>
          )}

          <div>
            <div className="flex items-baseline justify-between gap-3 mb-1.5">
              <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Candidate description
                <span className="ml-1 text-primary normal-case tracking-normal">*</span>
              </span>
              <span className="text-[10px] text-muted-foreground">Visible to interviewees</span>
            </div>
            <textarea
              value={description}
              className="h-fit py-2.5 border border-border bg-surface text-foreground placeholder:text-muted-foreground rounded-lg px-3.5 w-full text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-popover transition-shadow duration-base ease-out-expo"
              placeholder="Briefly describe the role, what to expect, and any prep guidance."
              rows={3}
              onChange={(e) => {
                setDescription(e.target.value);
              }}
              onBlur={(e) => {
                setDescription(e.target.value.trim());
              }}
            />
          </div>
        </div>
      </ModalBody>
      <ModalFooter
        meta={
          <span>
            Step <span className="text-foreground">2</span> of 2 ·{" "}
            {isValid ? (
              <span className="text-success">all set</span>
            ) : (
              <span>complete every question + description</span>
            )}
          </span>
        }
      >
        <Button variant="ghost" size="sm" onClick={() => setProceed(false)}>
          Back
        </Button>
        <Button
          size="sm"
          disabled={!isValid}
          onClick={() => {
            setIsClicked(true);
            onSave();
          }}
        >
          Save & publish
        </Button>
      </ModalFooter>
    </div>
  );
}

export default QuestionsPopup;
