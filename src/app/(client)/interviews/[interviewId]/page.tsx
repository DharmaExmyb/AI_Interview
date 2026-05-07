"use client";

import CallInfo from "@/components/call/callInfo";
import Modal, { ModalPill, SidePanel } from "@/components/dashboard/Modal";
import EditInterview from "@/components/dashboard/interview/editInterview";
import SharePopup from "@/components/dashboard/interview/sharePopup";
import SummaryInfo from "@/components/dashboard/interview/summaryInfo";
import LoaderWithText from "@/components/loaders/loader-with-text/loaderWithText";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useInterviews } from "@/contexts/interviews.context";
import { CandidateStatus } from "@/lib/enum";
import { cn } from "@/lib/utils";
import { ClientService } from "@/services/clients.service";
import { InterviewService } from "@/services/interviews.service";
import { ResponseService } from "@/services/responses.service";
import type { Interview } from "@/types/interview";
import type { Response } from "@/types/response";
import { useOrganization } from "@clerk/nextjs";
import {
  ArrowUpRight,
  Eye,
  Filter,
  MessageSquare,
  Palette,
  Search,
  Settings,
  Share2,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useState, useEffect, use, useMemo } from "react";
import { ChromePicker } from "react-color";
import { toast } from "sonner";

interface Props {
  params: Promise<{
    interviewId: string;
  }>;
  searchParams: Promise<{
    call: string;
    edit: boolean;
  }>;
}

const base_url = process.env.NEXT_PUBLIC_LIVE_URL;

const STATUS_TONE: Record<string, "neutral" | "success" | "warning" | "danger"> = {
  [CandidateStatus.NO_STATUS]: "neutral",
  [CandidateStatus.NOT_SELECTED]: "danger",
  [CandidateStatus.POTENTIAL]: "warning",
  [CandidateStatus.SELECTED]: "success",
};

const STATUS_LABEL: Record<string, string> = {
  [CandidateStatus.NO_STATUS]: "No status",
  [CandidateStatus.NOT_SELECTED]: "Not selected",
  [CandidateStatus.POTENTIAL]: "Potential",
  [CandidateStatus.SELECTED]: "Selected",
};

const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatTime(d: Date) {
  let h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, "0");
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;

  return `${h}:${m} ${period}`;
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function dayLabel(d: Date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (isSameDay(d, today)) {
    return { day: "Today", date: d.getDate().toString().padStart(2, "0") };
  }
  if (isSameDay(d, yesterday)) {
    return { day: "Yest.", date: d.getDate().toString().padStart(2, "0") };
  }

  return { day: DAYS_SHORT[d.getDay()], date: d.getDate().toString().padStart(2, "0") };
}

function groupByDay(responses: Response[]) {
  const groups = new Map<string, { date: Date; responses: Response[] }>();
  for (const r of responses) {
    if (!r.created_at) {
      continue;
    }
    const d = new Date(r.created_at);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (!groups.has(key)) {
      groups.set(key, { date: d, responses: [] });
    }
    groups.get(key)?.responses.push(r);
  }

  return Array.from(groups.values()).sort((a, b) => b.date.getTime() - a.date.getTime());
}

function ResponseRow({
  response,
  onClick,
}: {
  response: Response;
  onClick: () => void;
}) {
  const tone = STATUS_TONE[response.candidate_status] ?? "neutral";
  const label = STATUS_LABEL[response.candidate_status] ?? "No status";
  const created = response.created_at ? new Date(response.created_at) : null;
  const time = created ? formatTime(created) : "—";
  const score = response.analytics?.overallScore;
  const initial = response.name?.[0]?.toUpperCase() ?? "?";
  const isAnonymous = !response.email && !response.name;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full grid grid-cols-[100px_1fr_140px_120px_88px] items-center gap-4 px-4 py-3 rounded-xl border border-border-subtle bg-surface hover:border-border-strong hover:bg-surface-elevated transition-all duration-base ease-out-expo text-left"
    >
      <div className="flex flex-col">
        <span className="font-mono text-sm font-medium text-foreground tabular-nums leading-tight">
          {time}
        </span>
        <span className="text-[10px] text-muted-foreground mt-0.5">
          {response.duration ? `${Math.round(response.duration / 60)}m` : "in progress"}
        </span>
      </div>

      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-full bg-accent text-primary flex items-center justify-center text-xs font-semibold shrink-0">
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-foreground truncate">
            {response.name || (isAnonymous ? "Anonymous" : "Unnamed")}
          </div>
          <div className="text-xs text-muted-foreground truncate flex items-center gap-2">
            {response.email && (
              <>
                <span className="truncate">{response.email}</span>
                <span className="text-border">·</span>
              </>
            )}
            <span className="font-mono shrink-0">#{String(response.id).slice(-4)}</span>
          </div>
        </div>
      </div>

      <ModalPill tone={tone}>{label}</ModalPill>

      <div className="flex items-center gap-2">
        {score !== undefined && score !== null ? (
          <div className="flex items-baseline gap-1">
            <span className="font-mono text-base font-semibold text-foreground tabular-nums">
              {score}
            </span>
            <span className="text-[11px] text-muted-foreground">/100</span>
          </div>
        ) : response.is_analysed ? (
          <span className="text-xs text-muted-foreground">No score</span>
        ) : (
          <div className="inline-flex items-center gap-1.5 text-xs text-warning">
            <span className="w-1 h-1 rounded-full bg-warning animate-live-pulse" />
            Analyzing
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2">
        {!response.is_viewed && (
          <span
            aria-label="Unread"
            className="w-1.5 h-1.5 rounded-full bg-primary animate-live-pulse shrink-0"
          />
        )}
        <span className="inline-flex items-center gap-1 text-xs font-medium text-secondary group-hover:text-foreground transition-colors duration-base ease-out-expo">
          View
          <ArrowUpRight
            size={12}
            className="transition-transform duration-base ease-out-expo group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </span>
      </div>
    </button>
  );
}

function InterviewHome({ params, searchParams }: Props) {
  const resolvedParams = use(params);
  const resolvedSearchParams = use(searchParams);
  const [interview, setInterview] = useState<Interview>();
  const [responses, setResponses] = useState<Response[]>();
  const { getInterviewById } = useInterviews();
  const [isSharePopupOpen, setIsSharePopupOpen] = useState(false);
  const router = useRouter();
  const [isActive, setIsActive] = useState<boolean>(true);
  const [currentPlan, setCurrentPlan] = useState<string>("");
  const [isGeneratingInsights, setIsGeneratingInsights] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [showColorPicker, setShowColorPicker] = useState<boolean>(false);
  const [themeColor, setThemeColor] = useState<string>("#5E6AD2");
  const [iconColor, seticonColor] = useState<string>("#5E6AD2");
  const { organization } = useOrganization();
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [secondaryPanel, setSecondaryPanel] = useState<"summary" | "settings" | null>(
    resolvedSearchParams.edit ? "settings" : null,
  );

  const seeInterviewPreviewPage = () => {
    const protocol = base_url?.includes("localhost") ? "http" : "https";
    if (interview?.url) {
      const url = interview?.readable_slug
        ? `${protocol}://${base_url}/call/${interview?.readable_slug}`
        : interview.url.startsWith("http")
          ? interview.url
          : `https://${interview.url}`;
      window.open(url, "_blank");
    } else {
      console.error("Interview URL is null or undefined.");
    }
  };

  useEffect(() => {
    const fetchInterview = async () => {
      try {
        const response = await getInterviewById(resolvedParams.interviewId);
        setInterview(response);
        setIsActive(response.is_active);
        setThemeColor(response.theme_color ?? "#5E6AD2");
        seticonColor(response.theme_color ?? "#5E6AD2");
        setLoading(true);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    if (!interview || !isGeneratingInsights) {
      fetchInterview();
    }
  }, [getInterviewById, resolvedParams.interviewId, isGeneratingInsights, interview]);

  useEffect(() => {
    const fetchOrganizationData = async () => {
      try {
        if (organization?.id) {
          const data = await ClientService.getOrganizationById(organization.id);
          if (data?.plan) {
            setCurrentPlan(data.plan);
          }
        }
      } catch (error) {
        console.error("Error fetching organization data:", error);
      }
    };

    fetchOrganizationData();
  }, [organization]);

  useEffect(() => {
    const fetchResponses = async () => {
      try {
        const response = await ResponseService.getAllResponses(resolvedParams.interviewId);
        setResponses(response);
        setLoading(true);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchResponses();
  }, [resolvedParams.interviewId]);

  const handleDeleteResponse = (deletedCallId: string) => {
    if (responses) {
      setResponses(responses.filter((response) => response.call_id !== deletedCallId));
      if (resolvedSearchParams.call === deletedCallId) {
        router.push(`/interviews/${resolvedParams.interviewId}`);
      }
    }
  };

  const handleResponseClick = async (response: Response) => {
    try {
      await ResponseService.saveResponse({ is_viewed: true }, response.call_id);
      if (responses) {
        const updatedResponses = responses.map((r) =>
          r.call_id === response.call_id ? { ...r, is_viewed: true } : r,
        );
        setResponses(updatedResponses);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleToggle = async () => {
    try {
      const updatedIsActive = !isActive;
      setIsActive(updatedIsActive);

      await InterviewService.updateInterview(
        { is_active: updatedIsActive },
        resolvedParams.interviewId,
      );

      toast.success("Interview status updated", {
        description: `The interview is now ${updatedIsActive ? "active" : "inactive"}.`,
        position: "bottom-right",
        duration: 3000,
      });
    } catch (error) {
      console.error(error);
      toast.error("Error", {
        description: "Failed to update the interview status.",
        duration: 3000,
      });
    }
  };

  const handleThemeColorChange = async (newColor: string) => {
    try {
      await InterviewService.updateInterview({ theme_color: newColor }, resolvedParams.interviewId);

      toast.success("Theme color updated", {
        position: "bottom-right",
        duration: 3000,
      });
    } catch (error) {
      console.error(error);
      toast.error("Error", {
        description: "Failed to update the theme color.",
        duration: 3000,
      });
    }
  };

  const handleCandidateStatusChange = (callId: string, newStatus: string) => {
    setResponses((prevResponses) => {
      return prevResponses?.map((response) =>
        response.call_id === callId ? { ...response, candidate_status: newStatus } : response,
      );
    });
  };

  const handleColorChange = (color: { hex: string }) => {
    setThemeColor(color.hex);
  };

  const applyColorChange = () => {
    if (themeColor !== iconColor) {
      seticonColor(themeColor);
      handleThemeColorChange(themeColor);
    }
    setShowColorPicker(false);
  };

  const filteredResponses = useMemo(() => {
    if (!responses) {
      return [];
    }
    let list = responses;
    if (filterStatus !== "ALL") {
      list = list.filter((r) => r?.candidate_status === filterStatus);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (r) =>
          r?.name?.toLowerCase().includes(q) ||
          r?.email?.toLowerCase().includes(q) ||
          String(r.id).includes(q),
      );
    }

    return list;
  }, [responses, filterStatus, searchQuery]);

  const grouped = useMemo(() => groupByDay(filteredResponses), [filteredResponses]);

  const totalResponses = responses?.length ?? 0;
  const selectedCallId = resolvedSearchParams.call;

  const closeSidePanel = () => {
    router.push(`/interviews/${resolvedParams.interviewId}`);
  };

  const openSummary = () => {
    if (resolvedSearchParams.call) {
      router.push(`/interviews/${resolvedParams.interviewId}`);
    }
    setSecondaryPanel("summary");
  };

  const openSettings = () => {
    if (resolvedSearchParams.call) {
      router.push(`/interviews/${resolvedParams.interviewId}`);
    }
    setSecondaryPanel("settings");
  };

  const closeSecondary = () => {
    setSecondaryPanel(null);
    if (resolvedSearchParams.edit) {
      router.push(`/interviews/${resolvedParams.interviewId}`);
    }
  };

  return (
    <div className="flex flex-col w-full min-h-full bg-background">
      {loading ? (
        <div className="flex flex-col items-center justify-center h-[80%] w-full">
          <LoaderWithText />
        </div>
      ) : (
        <>
          <header className="sticky top-0 z-20 bg-background/85 backdrop-blur-md border-b border-border-subtle">
            <div className="px-6 pt-5 pb-4 max-w-[1400px] mx-auto">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-2 h-9 rounded-full shrink-0"
                    style={{ backgroundColor: iconColor }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                        Interview
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        #{interview?.id?.slice(-6) ?? "—"}
                      </span>
                    </div>
                    <h1
                      className="text-xl font-semibold text-foreground leading-tight truncate"
                      style={{ letterSpacing: "-0.02em" }}
                    >
                      {interview?.name ?? "Untitled interview"}
                    </h1>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-auto">
                  <button
                    type="button"
                    onClick={openSummary}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border-subtle bg-surface text-xs font-medium text-secondary hover:text-foreground hover:border-border-strong hover:bg-surface-elevated transition-all duration-base ease-out-expo"
                  >
                    <MessageSquare size={13} />
                    Summary
                  </button>
                  <button
                    type="button"
                    onClick={openSettings}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border-subtle bg-surface text-xs font-medium text-secondary hover:text-foreground hover:border-border-strong hover:bg-surface-elevated transition-all duration-base ease-out-expo"
                  >
                    <Settings size={13} />
                    Settings
                  </button>

                  <div className="w-px h-5 bg-border-subtle mx-1" />

                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => setIsSharePopupOpen(true)}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-border-subtle bg-surface text-muted-foreground hover:text-foreground hover:border-border-strong hover:bg-surface-elevated transition-all duration-base ease-out-expo"
                          aria-label="Share"
                        >
                          <Share2 size={14} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        className="bg-popover text-popover-foreground border border-border-subtle"
                      >
                        Share
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>

                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={seeInterviewPreviewPage}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-border-subtle bg-surface text-muted-foreground hover:text-foreground hover:border-border-strong hover:bg-surface-elevated transition-all duration-base ease-out-expo"
                          aria-label="Preview"
                        >
                          <Eye size={14} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        className="bg-popover text-popover-foreground border border-border-subtle"
                      >
                        Preview
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>

                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => setShowColorPicker(true)}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-border-subtle bg-surface text-muted-foreground hover:text-foreground hover:border-border-strong hover:bg-surface-elevated transition-all duration-base ease-out-expo"
                          aria-label="Theme color"
                        >
                          <Palette size={14} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        className="bg-popover text-popover-foreground border border-border-subtle"
                      >
                        Theme color
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>

                  <div className="w-px h-5 bg-border-subtle mx-1" />

                  <div className="inline-flex items-center gap-2 px-2.5 h-9 rounded-md border border-border-subtle bg-surface">
                    <span className="text-xs text-secondary">
                      {currentPlan === "free_trial_over"
                        ? "Inactive"
                        : isActive
                          ? "Active"
                          : "Paused"}
                    </span>
                    {currentPlan !== "free_trial_over" && (
                      <Switch checked={isActive} onCheckedChange={handleToggle} />
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-surface-elevated border border-border-subtle text-[11px] font-mono text-secondary">
                <Users size={11} className="text-primary" />
                <span className="tabular-nums">
                  <span className="text-foreground">{totalResponses}</span> response
                  {totalResponses === 1 ? "" : "s"}
                </span>
              </div>
            </div>
          </header>

          <main className="px-6 py-6 max-w-[1400px] mx-auto w-full">
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative flex-1 min-w-[260px] max-w-md">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                  />
                  <input
                    type="search"
                    placeholder="Search by name, email, or ID"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 rounded-md border border-border-subtle bg-surface text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background transition-shadow duration-base ease-out-expo"
                  />
                </div>
                <Select
                  value={filterStatus}
                  onValueChange={(v: string) => {
                    setFilterStatus(v);
                  }}
                >
                  <SelectTrigger className="w-[180px] h-9 bg-surface border-border-subtle rounded-md">
                    <Filter size={13} className="text-muted-foreground mr-1" />
                    <SelectValue placeholder="Filter status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All statuses</SelectItem>
                    <SelectItem value={CandidateStatus.NO_STATUS}>No status</SelectItem>
                    <SelectItem value={CandidateStatus.SELECTED}>Selected</SelectItem>
                    <SelectItem value={CandidateStatus.POTENTIAL}>Potential</SelectItem>
                    <SelectItem value={CandidateStatus.NOT_SELECTED}>Not selected</SelectItem>
                  </SelectContent>
                </Select>
                <span className="ml-auto text-[11px] font-mono text-muted-foreground tabular-nums">
                  Showing {filteredResponses.length} / {totalResponses}
                </span>
              </div>

              {filteredResponses.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-border-subtle rounded-2xl bg-surface/40">
                  <Users size={28} className="text-muted-foreground mb-3" strokeWidth={1.4} />
                  <p className="text-sm font-medium text-foreground">No responses yet</p>
                  <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                    Share the interview link to start collecting candidate responses.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-7">
                  {grouped.map((group) => {
                    const lbl = dayLabel(group.date);

                    return (
                      <section key={group.date.toISOString()} className="flex gap-5">
                        <div className="shrink-0 w-12 sticky top-32 self-start">
                          <div className="flex flex-col items-center px-1.5 py-2 rounded-lg bg-surface border border-border-subtle">
                            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                              {lbl.day}
                            </span>
                            <span className="font-semibold text-lg text-foreground tabular-nums leading-none mt-0.5">
                              {lbl.date}
                            </span>
                          </div>
                          <div className="mt-2 mx-auto w-px flex-1 bg-border-subtle min-h-[24px]" />
                        </div>
                        <div className="flex-1 flex flex-col gap-2 min-w-0">
                          {group.responses.map((r) => (
                            <ResponseRow
                              key={r.id}
                              response={r}
                              onClick={() => {
                                router.push(
                                  `/interviews/${resolvedParams.interviewId}?call=${r.call_id}`,
                                );
                                handleResponseClick(r);
                              }}
                            />
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          </main>
        </>
      )}

      <SidePanel
        open={secondaryPanel !== null && !selectedCallId}
        onClose={closeSecondary}
        width="min(720px, 96vw)"
      >
        {secondaryPanel === "summary" && responses && (
          <>
            <header className="shrink-0 px-7 pt-7 pb-5 border-b border-border-subtle bg-gradient-to-b from-surface-elevated/40 to-transparent">
              <div className="flex items-center gap-3 mb-3">
                <span className="inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  <span className="w-1 h-1 rounded-full bg-primary" />
                  Aggregate Insights
                </span>
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  {responses.length} response{responses.length === 1 ? "" : "s"}
                </span>
              </div>
              <h2
                className="text-xl font-semibold text-foreground leading-tight"
                style={{ letterSpacing: "-0.02em" }}
              >
                Interview summary
              </h2>
              <p className="mt-1 text-sm text-secondary">
                Sentiment distribution, completion rate, and candidate pipeline.
              </p>
            </header>
            <div className="flex-1 min-h-0 overflow-y-auto">
              <SummaryInfo responses={responses} interview={interview} />
            </div>
          </>
        )}
        {secondaryPanel === "settings" && interview && (
          <>
            <header className="shrink-0 px-7 pt-7 pb-5 border-b border-border-subtle bg-gradient-to-b from-surface-elevated/40 to-transparent">
              <div className="flex items-center gap-3 mb-3">
                <span className="inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  <span className="w-1 h-1 rounded-full bg-primary" />
                  Interview Settings
                </span>
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  #{interview.id?.slice(-6)}
                </span>
              </div>
              <h2
                className="text-xl font-semibold text-foreground leading-tight"
                style={{ letterSpacing: "-0.02em" }}
              >
                Edit interview
              </h2>
              <p className="mt-1 text-sm text-secondary">
                Update objective, persona, questions, and duration.
              </p>
            </header>
            <div className="flex-1 min-h-0 overflow-y-auto">
              <EditInterview interview={interview} />
            </div>
          </>
        )}
      </SidePanel>

      <SidePanel open={Boolean(selectedCallId)} onClose={closeSidePanel} width="min(720px, 96vw)">
        {selectedCallId && (
          <>
            <header className="shrink-0 px-7 pt-7 pb-5 border-b border-border-subtle bg-gradient-to-b from-surface-elevated/40 to-transparent">
              <div className="flex items-center gap-3 mb-3">
                <span className="inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  <span className="w-1 h-1 rounded-full bg-primary" />
                  Response Detail
                </span>
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  #{selectedCallId.slice(-6)}
                </span>
              </div>
              <h2
                className="text-xl font-semibold text-foreground leading-tight"
                style={{ letterSpacing: "-0.02em" }}
              >
                Candidate response
              </h2>
              <p className="mt-1 text-sm text-secondary">
                Recording, transcript, and AI-generated analytics.
              </p>
            </header>
            <div className="flex-1 min-h-0 overflow-y-auto">
              <CallInfo
                call_id={selectedCallId}
                onDeleteResponse={handleDeleteResponse}
                onCandidateStatusChange={handleCandidateStatusChange}
              />
            </div>
          </>
        )}
      </SidePanel>

      <Modal
        open={showColorPicker}
        closeOnOutsideClick={false}
        onClose={applyColorChange}
        className="w-auto"
      >
        <div className="w-[260px] p-5">
          <h3 className="text-sm font-semibold mb-3 text-center text-foreground">
            Choose a theme color
          </h3>
          <ChromePicker
            disableAlpha={true}
            color={themeColor}
            styles={{
              default: {
                picker: { width: "100%" },
              },
            }}
            onChange={handleColorChange}
          />
        </div>
      </Modal>
      {isSharePopupOpen && (
        <SharePopup
          open={isSharePopupOpen}
          shareContent={
            interview?.readable_slug
              ? `${base_url}/call/${interview?.readable_slug}`
              : (interview?.url as string)
          }
          onClose={() => setIsSharePopupOpen(false)}
        />
      )}
    </div>
  );
}

export default InterviewHome;
