import MiniLoader from "@/components/loaders/mini-loader/miniLoader";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { InterviewerService } from "@/services/interviewers.service";
import { ResponseService } from "@/services/responses.service";
import axios from "axios";
import { ArrowUpRight, Copy, CopyCheck } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface Props {
  name: string | null;
  interviewerId: bigint;
  id: string;
  url: string;
  readableSlug: string;
}

const base_url = process.env.NEXT_PUBLIC_LIVE_URL;

function Pill({
  children,
  tone = "default",
  pulse = false,
}: {
  children: React.ReactNode;
  tone?: "default" | "success" | "muted";
  pulse?: boolean;
}) {
  const toneCls =
    tone === "success"
      ? "border-success/30 text-success bg-success-subtle"
      : tone === "muted"
        ? "border-border-subtle text-muted-foreground"
        : "border-primary/30 text-primary";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap",
        toneCls,
      )}
    >
      {pulse && <span className="w-1 h-1 rounded-full bg-current animate-live-pulse" />}
      {children}
    </span>
  );
}

function InterviewCard({ name, interviewerId, id, url, readableSlug }: Props) {
  const [copied, setCopied] = useState(false);
  const [responseCount, setResponseCount] = useState<number | null>(null);
  const [isFetching, setIsFetching] = useState(false);
  const [interviewer, setInterviewer] = useState<{ name: string; image: string } | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: <explanation>
  useEffect(() => {
    const fetchInterviewer = async () => {
      const data = await InterviewerService.getInterviewer(interviewerId);
      if (data) {
        setInterviewer({ name: data.name ?? "", image: data.image ?? "" });
      }
    };
    fetchInterviewer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: <explanation>
  useEffect(() => {
    const fetchResponses = async () => {
      try {
        const responses = await ResponseService.getAllResponses(id);
        setResponseCount(responses.length);
        if (responses.length > 0) {
          setIsFetching(true);
          for (const response of responses) {
            if (!response.is_analysed) {
              try {
                const result = await axios.post("/api/get-call", {
                  id: response.call_id,
                });

                if (result.status !== 200) {
                  throw new Error(`HTTP error! status: ${result.status}`);
                }
              } catch (error) {
                console.error(
                  `Failed to call api/get-call for response id ${response.call_id}:`,
                  error,
                );
              }
            }
          }
          setIsFetching(false);
        }
      } catch (error) {
        console.error(error);
      }
    };

    fetchResponses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyToClipboard = () => {
    navigator.clipboard
      .writeText(readableSlug ? `${base_url}/call/${readableSlug}` : (url as string))
      .then(
        () => {
          setCopied(true);
          toast.success("The link to your interview has been copied to your clipboard.", {
            position: "bottom-right",
            duration: 3000,
          });
          setTimeout(() => {
            setCopied(false);
          }, 2000);
        },
        (err) => {
          console.log("failed to copy", err.mesage);
        },
      );
  };

  const handleJumpToInterview = (event: React.MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    const interviewUrl = readableSlug ? `/call/${readableSlug}` : `/call/${url}`;
    window.open(interviewUrl, "_blank");
  };

  const slug = readableSlug || id.slice(0, 8);
  const hasResponses = responseCount !== null && responseCount > 0;

  return (
    <a
      href={`/interviews/${id}`}
      style={{
        pointerEvents: isFetching ? "none" : "auto",
        cursor: isFetching ? "default" : "pointer",
      }}
    >
      <Card
        className={cn(
          "group relative w-full h-60 rounded-2xl shrink-0 overflow-hidden",
          "transition-all duration-medium ease-out-expo",
          "hover:border-border-strong hover:-translate-y-0.5 hover:shadow-lg",
        )}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background:
              "linear-gradient(90deg, transparent 5%, rgba(94, 106, 210, 0.7) 50%, transparent 95%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-60 group-hover:opacity-100 transition-opacity duration-medium ease-out-expo"
          style={{
            background:
              "radial-gradient(ellipse 80% 100% at 50% 0%, rgba(94, 106, 210, 0.10), transparent 70%)",
          }}
        />

        <CardContent
          className={cn("relative p-4 h-full flex flex-col", isFetching && "opacity-60")}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="relative w-6 h-6 rounded-full overflow-hidden bg-surface-elevated border border-border-subtle shrink-0">
                {interviewer?.image && (
                  <Image
                    src={interviewer.image}
                    alt={interviewer.name || "Interviewer"}
                    fill
                    sizes="24px"
                    className="object-cover"
                  />
                )}
              </div>
              <span className="text-[11px] font-medium text-secondary truncate">
                {interviewer?.name || "AI host"}
              </span>
            </div>
            <div className="flex gap-1 -mr-0.5 shrink-0">
              <button
                type="button"
                onClick={handleJumpToInterview}
                aria-label="Open interview in new tab"
                className="w-6 h-6 inline-flex items-center justify-center rounded-md border border-border-subtle text-muted-foreground bg-surface-elevated/40 hover:text-foreground hover:border-border-strong hover:bg-surface-elevated transition-all duration-base ease-out-expo"
              >
                <ArrowUpRight size={12} strokeWidth={2.2} />
              </button>
              <button
                type="button"
                aria-label={copied ? "Copied" : "Copy interview link"}
                onClick={(event) => {
                  event.stopPropagation();
                  event.preventDefault();
                  copyToClipboard();
                }}
                className={cn(
                  "w-6 h-6 inline-flex items-center justify-center rounded-md border transition-all duration-base ease-out-expo",
                  copied
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border-subtle text-muted-foreground bg-surface-elevated/40 hover:text-foreground hover:border-border-strong hover:bg-surface-elevated",
                )}
              >
                {copied ? (
                  <CopyCheck size={12} strokeWidth={2.2} />
                ) : (
                  <Copy size={12} strokeWidth={2.2} />
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-1 min-w-0">
            <h3
              className="text-base font-semibold text-foreground leading-tight line-clamp-2"
              style={{ letterSpacing: "-0.02em" }}
            >
              {name || "Untitled interview"}
            </h3>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
              {isFetching ? (
                <>
                  <span className="w-1 h-1 rounded-full bg-primary animate-live-pulse" />
                  <span>Syncing</span>
                  <MiniLoader />
                </>
              ) : (
                <span>
                  <span className="font-mono text-foreground">
                    {responseCount?.toString() ?? "—"}
                  </span>
                  <span className="text-muted-foreground">
                    {" "}
                    response{responseCount === 1 ? "" : "s"}
                  </span>
                </span>
              )}
            </div>
          </div>

          <div className="mt-auto flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              <Pill>Voice</Pill>
              <Pill>AI host</Pill>
              {hasResponses ? (
                <Pill tone="success" pulse>
                  Live
                </Pill>
              ) : (
                <Pill tone="muted">Open</Pill>
              )}
            </div>
            <div className="pt-3 border-t border-border-subtle">
              <span className="block text-[9px] font-mono uppercase tracking-[0.2em] text-muted-foreground truncate">
                Interview · /{slug}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </a>
  );
}

export default InterviewCard;
