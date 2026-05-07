import Modal, { ModalBody, ModalFooter, ModalHeader } from "@/components/dashboard/Modal";
import InterviewerDetailsModal from "@/components/dashboard/interviewer/interviewerDetailsModal";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useInterviewers } from "@/contexts/interviewers.context";
import type { InterviewBase, Question } from "@/types/interview";
import type { Interviewer } from "@/types/interviewer";
import axios from "axios";
import { ChevronLeft, ChevronRight, Info, Pencil, Sparkles } from "lucide-react";
import Image from "next/image";
import type React from "react";
import { useEffect, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import FileUpload from "../fileUpload";

interface Props {
  open: boolean;
  setLoading: (loading: boolean) => void;
  interviewData: InterviewBase;
  setInterviewData: (interviewData: InterviewBase) => void;
  isUploaded: boolean;
  setIsUploaded: (isUploaded: boolean) => void;
  fileName: string;
  setFileName: (fileName: string) => void;
}

function FieldLabel({
  children,
  required,
  hint,
}: {
  children: React.ReactNode;
  required?: boolean;
  hint?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 mb-1.5">
      <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
        {children}
        {required && <span className="ml-1 text-primary normal-case tracking-normal">*</span>}
      </span>
      {hint && <span className="text-[10px] text-muted-foreground">{hint}</span>}
    </div>
  );
}

function DetailsPopup({
  open,
  setLoading,
  interviewData,
  setInterviewData,
  isUploaded,
  setIsUploaded,
  fileName,
  setFileName,
}: Props) {
  const { interviewers } = useInterviewers();
  const [isClicked, setIsClicked] = useState(false);
  const [openInterviewerDetails, setOpenInterviewerDetails] = useState(false);
  const [interviewerDetails, setInterviewerDetails] = useState<Interviewer>();

  const [name, setName] = useState(interviewData.name);
  const [selectedInterviewer, setSelectedInterviewer] = useState(interviewData.interviewer_id);
  const [objective, setObjective] = useState(interviewData.objective);
  const [isAnonymous, setIsAnonymous] = useState<boolean>(interviewData.is_anonymous);
  const [numQuestions, setNumQuestions] = useState(
    interviewData.question_count === 0 ? "" : String(interviewData.question_count),
  );
  const [duration, setDuration] = useState(interviewData.time_duration);
  const [uploadedDocumentContext, setUploadedDocumentContext] = useState("");

  const slideLeft = (id: string, value: number) => {
    const slider = document.getElementById(`${id}`);
    if (slider) {
      slider.scrollLeft = slider.scrollLeft - value;
    }
  };

  const slideRight = (id: string, value: number) => {
    const slider = document.getElementById(`${id}`);
    if (slider) {
      slider.scrollLeft = slider.scrollLeft + value;
    }
  };

  const onGenrateQuestions = async () => {
    setLoading(true);

    const data = {
      name: name.trim(),
      objective: objective.trim(),
      number: numQuestions,
      context: uploadedDocumentContext,
    };

    const generatedQuestions = (await axios.post("/api/generate-interview-questions", data)) as any;

    const generatedQuestionsResponse = JSON.parse(generatedQuestions?.data?.response);

    const updatedQuestions = generatedQuestionsResponse.questions.map((question: Question) => ({
      id: uuidv4(),
      question: question.question.trim(),
      follow_up_count: 1,
    }));

    const updatedInterviewData = {
      ...interviewData,
      name: name.trim(),
      objective: objective.trim(),
      questions: updatedQuestions,
      interviewer_id: selectedInterviewer,
      question_count: Number(numQuestions),
      time_duration: duration,
      description: generatedQuestionsResponse.description,
      is_anonymous: isAnonymous,
    };
    setInterviewData(updatedInterviewData);
  };

  const onManual = () => {
    setLoading(true);

    const updatedInterviewData = {
      ...interviewData,
      name: name.trim(),
      objective: objective.trim(),
      questions: [{ id: uuidv4(), question: "", follow_up_count: 1 }],
      interviewer_id: selectedInterviewer,
      question_count: Number(numQuestions),
      time_duration: String(duration),
      description: "",
      is_anonymous: isAnonymous,
    };
    setInterviewData(updatedInterviewData);
  };

  useEffect(() => {
    if (!open) {
      setName("");
      setSelectedInterviewer(BigInt(0));
      setObjective("");
      setIsAnonymous(false);
      setNumQuestions("");
      setDuration("");
      setIsClicked(false);
    }
  }, [open]);

  const isValid =
    Boolean(name) &&
    Boolean(objective) &&
    Boolean(numQuestions) &&
    Boolean(duration) &&
    selectedInterviewer !== BigInt(0);

  const inputCls =
    "w-full px-3.5 py-2.5 border border-border bg-surface text-foreground placeholder:text-muted-foreground rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-popover transition-shadow duration-base ease-out-expo";

  const numCls =
    "w-full px-3 py-2 border border-border bg-surface text-foreground rounded-lg font-mono text-sm tabular-nums text-center focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-popover transition-shadow duration-base ease-out-expo";

  return (
    <>
      <div className="w-[40rem]">
        <ModalHeader
          eyebrow="Interview Setup"
          title="Create an interview"
          subtitle="Define the persona, objective, and timing. Then generate questions or write them yourself."
          pill={{ tone: "primary", label: "Step 1 of 2" }}
        />
        <ModalBody>
          <div className="flex flex-col gap-5">
            <div>
              <FieldLabel required>Interview name</FieldLabel>
              <input
                type="text"
                className={inputCls}
                placeholder="e.g. Senior Backend Engineer screen"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={(e) => setName(e.target.value.trim())}
              />
            </div>

            <div>
              <FieldLabel required hint={`${interviewers.length} available`}>
                AI interviewer
              </FieldLabel>
              <div className="relative flex items-center">
                <div
                  id="slider-3"
                  className="h-[7.25rem] py-1 overflow-x-scroll scroll whitespace-nowrap scroll-smooth scrollbar-hide w-full bg-surface-sunken border border-border-subtle rounded-xl px-3"
                >
                  {interviewers.map((item) => (
                    <div
                      className="relative inline-flex flex-col items-center cursor-pointer ml-1 mr-3 shrink-0"
                      key={item.id}
                    >
                      <button
                        type="button"
                        className="absolute -top-1 right-0 z-10 w-5 h-5 rounded-full bg-surface-elevated border border-border-subtle flex items-center justify-center hover:bg-accent transition-colors duration-base ease-out-expo"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInterviewerDetails(item);
                          setOpenInterviewerDetails(true);
                        }}
                        aria-label={`Details for ${item.name}`}
                      >
                        <Info size={11} className="text-primary" strokeWidth={2.4} />
                      </button>
                      <button
                        type="button"
                        className={`w-[68px] h-[68px] overflow-hidden rounded-full transition-all duration-base ease-out-expo ${
                          selectedInterviewer === item.id
                            ? "ring-2 ring-primary ring-offset-2 ring-offset-surface-sunken"
                            : "ring-1 ring-border hover:ring-border-strong"
                        }`}
                        onClick={() => setSelectedInterviewer(item.id)}
                      >
                        <Image
                          src={item.image}
                          alt={`Picture of ${item.name}`}
                          width={68}
                          height={68}
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <span
                        className={`mt-2 text-[11px] truncate max-w-[80px] ${
                          selectedInterviewer === item.id
                            ? "text-foreground font-medium"
                            : "text-muted-foreground"
                        }`}
                      >
                        {item.name}
                      </span>
                    </div>
                  ))}
                </div>
                {interviewers.length > 4 && (
                  <div className="ml-2 flex flex-col gap-1">
                    <button
                      type="button"
                      className="w-7 h-7 rounded-md bg-surface-elevated border border-border-subtle flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-border-strong transition-colors duration-base ease-out-expo"
                      onClick={() => slideLeft("slider-3", 115)}
                      aria-label="Scroll left"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      className="w-7 h-7 rounded-md bg-surface-elevated border border-border-subtle flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-border-strong transition-colors duration-base ease-out-expo"
                      onClick={() => slideRight("slider-3", 115)}
                      aria-label="Scroll right"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div>
              <FieldLabel required>Objective</FieldLabel>
              <Textarea
                value={objective}
                className="h-24 w-full"
                placeholder="e.g. Find best candidates based on their technical skills and previous projects."
                onChange={(e) => setObjective(e.target.value)}
                onBlur={(e) => setObjective(e.target.value.trim())}
              />
            </div>

            <div>
              <FieldLabel hint="PDF · 10MB max">Reference document (optional)</FieldLabel>
              <FileUpload
                isUploaded={isUploaded}
                setIsUploaded={setIsUploaded}
                fileName={fileName}
                setFileName={setFileName}
                setUploadedDocumentContext={setUploadedDocumentContext}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <FieldLabel required>Questions</FieldLabel>
                <input
                  type="number"
                  step="1"
                  max="5"
                  min="1"
                  className={numCls}
                  placeholder="—"
                  value={numQuestions}
                  onChange={(e) => {
                    let value = e.target.value;
                    if (value === "" || (Number.isInteger(Number(value)) && Number(value) > 0)) {
                      if (Number(value) > 5) {
                        value = "5";
                      }
                      setNumQuestions(value);
                    }
                  }}
                />
                <span className="block mt-1 text-[10px] font-mono text-muted-foreground tabular-nums">
                  max 5
                </span>
              </div>
              <div>
                <FieldLabel required>Duration</FieldLabel>
                <input
                  type="number"
                  step="1"
                  max="10"
                  min="1"
                  className={numCls}
                  placeholder="—"
                  value={duration}
                  onChange={(e) => {
                    let value = e.target.value;
                    if (value === "" || (Number.isInteger(Number(value)) && Number(value) > 0)) {
                      if (Number(value) > 10) {
                        value = "10";
                      }
                      setDuration(value);
                    }
                  }}
                />
                <span className="block mt-1 text-[10px] font-mono text-muted-foreground tabular-nums">
                  minutes · max 10
                </span>
              </div>
              <div>
                <FieldLabel>Privacy</FieldLabel>
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-border bg-surface h-[42px]">
                  <span className="text-xs text-foreground">
                    {isAnonymous ? "Anonymous" : "Identified"}
                  </span>
                  <Switch
                    checked={isAnonymous}
                    onCheckedChange={(checked) => setIsAnonymous(checked)}
                  />
                </div>
                <span className="block mt-1 text-[10px] text-muted-foreground">
                  {isAnonymous ? "No PII collected" : "Collects name + email"}
                </span>
              </div>
            </div>
          </div>
        </ModalBody>
        <ModalFooter
          meta={
            <span>
              Step <span className="text-foreground">1</span> of 2 ·{" "}
              {isValid ? (
                <span className="text-success">ready to generate</span>
              ) : (
                <span>fill required fields</span>
              )}
            </span>
          }
        >
          <Button
            variant="ghost"
            size="sm"
            disabled={!isValid || isClicked}
            onClick={() => {
              setIsClicked(true);
              onManual();
            }}
            className="gap-2"
          >
            <Pencil size={14} />
            Write manually
          </Button>
          <Button
            size="sm"
            disabled={!isValid || isClicked}
            onClick={() => {
              setIsClicked(true);
              onGenrateQuestions();
            }}
            className="gap-2"
          >
            <Sparkles size={14} />
            Generate with AI
          </Button>
        </ModalFooter>
      </div>
      <Modal
        open={openInterviewerDetails}
        closeOnOutsideClick={true}
        onClose={() => {
          setOpenInterviewerDetails(false);
        }}
      >
        <InterviewerDetailsModal interviewer={interviewerDetails} />
      </Modal>
    </>
  );
}

export default DetailsPopup;
