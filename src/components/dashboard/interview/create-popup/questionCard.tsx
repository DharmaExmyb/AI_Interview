import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { Question } from "@/types/interview";
import { Trash2 } from "lucide-react";

interface QuestionCardProps {
  questionNumber: number;
  questionData: Question;
  onQuestionChange: (id: string, question: Question) => void;
  onDelete: (id: string) => void;
}

const DEPTH_LEVELS: { value: 1 | 2 | 3; label: string; tooltip: string }[] = [
  { value: 1, label: "Low", tooltip: "Brief follow-up" },
  { value: 2, label: "Medium", tooltip: "Moderate follow-up" },
  { value: 3, label: "High", tooltip: "In-depth follow-up" },
];

const QuestionCard = ({
  questionNumber,
  questionData,
  onQuestionChange,
  onDelete,
}: QuestionCardProps) => {
  return (
    <div className="bg-surface-elevated border border-border-subtle rounded-xl overflow-hidden hover:border-border-strong transition-colors duration-base ease-out-expo">
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-border-subtle bg-surface-sunken/40">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-accent text-primary text-xs font-mono font-semibold tabular-nums">
            {String(questionNumber).padStart(2, "0")}
          </span>
          <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Question
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mr-1">
            Depth
          </span>
          <div className="inline-flex items-center bg-surface-sunken border border-border-subtle rounded-md p-0.5">
            {DEPTH_LEVELS.map((d) => {
              const active = questionData?.follow_up_count === d.value;

              return (
                <TooltipProvider key={d.value}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className={cn(
                          "px-2 py-0.5 rounded text-[11px] font-medium transition-all duration-base ease-out-expo",
                          active
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                        onClick={() =>
                          onQuestionChange(questionData.id, {
                            ...questionData,
                            follow_up_count: d.value,
                          })
                        }
                      >
                        {d.label}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="bg-popover text-popover-foreground border border-border-subtle">
                      <p className="text-xs">{d.tooltip}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              );
            })}
          </div>
          <button
            type="button"
            className="ml-1 p-1.5 rounded-md text-muted-foreground hover:text-danger hover:bg-danger-subtle transition-colors duration-base ease-out-expo"
            aria-label="Delete question"
            onClick={() => onDelete(questionData.id)}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </header>
      <div className="p-4">
        <textarea
          value={questionData?.question}
          className="w-full bg-transparent text-foreground placeholder:text-muted-foreground text-sm leading-relaxed resize-none focus:outline-none"
          placeholder="e.g. Can you tell me about a challenging project you've worked on?"
          rows={3}
          onChange={(e) =>
            onQuestionChange(questionData.id, {
              ...questionData,
              question: e.target.value,
            })
          }
          onBlur={(e) =>
            onQuestionChange(questionData.id, {
              ...questionData,
              question: e.target.value.trim(),
            })
          }
        />
      </div>
    </div>
  );
};

export default QuestionCard;
