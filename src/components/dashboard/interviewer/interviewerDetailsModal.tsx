import { ModalBody, ModalHeader, ModalPill } from "@/components/dashboard/Modal";
import type { Interviewer } from "@/types/interviewer";
import Image from "next/image";
import ReactAudioPlayer from "react-audio-player";

interface Props {
  interviewer: Interviewer | undefined;
}

type SignalKey = "empathy" | "rapport" | "exploration" | "speed";

const SIGNALS: { key: SignalKey; label: string; description: string }[] = [
  { key: "empathy", label: "Empathy", description: "Warmth in tone" },
  { key: "rapport", label: "Rapport", description: "Conversational flow" },
  { key: "exploration", label: "Exploration", description: "Probe depth" },
  { key: "speed", label: "Speed", description: "Pacing" },
];

function SignalBar({
  value,
  label,
  description,
}: { value: number; label: string; description: string }) {
  const pct = Math.max(0, Math.min(100, value * 100));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-xs font-medium text-foreground">{label}</span>
          <span className="text-[10px] text-muted-foreground">{description}</span>
        </div>
        <span className="font-mono text-xs text-foreground tabular-nums">
          {value.toFixed(1)}
          <span className="text-muted-foreground">/1.0</span>
        </span>
      </div>
      <div className="relative h-1 w-full bg-surface-elevated rounded-full overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 bg-primary rounded-full transition-[width] duration-medium ease-out-expo"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function InterviewerDetailsModal({ interviewer }: Props) {
  if (!interviewer) {
    return null;
  }

  const signals = {
    empathy: (interviewer?.empathy || 10) / 10,
    rapport: (interviewer?.rapport || 10) / 10,
    exploration: (interviewer?.exploration || 10) / 10,
    speed: (interviewer?.speed || 10) / 10,
  };

  return (
    <div className="w-[40rem]">
      <ModalHeader
        eyebrow="AI Interviewer"
        title={interviewer.name}
        subtitle={interviewer.description}
        pill={{ tone: "success", label: "Ready", pulse: true }}
      />
      <ModalBody>
        <div className="flex flex-row gap-6">
          <div className="shrink-0">
            <div className="relative w-44 h-52 rounded-xl overflow-hidden bg-surface-sunken border border-border-subtle">
              <Image
                src={interviewer.image}
                alt={`Avatar of ${interviewer.name}`}
                fill
                sizes="176px"
                className="object-cover object-center"
              />
              <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-canvas/80 to-transparent">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-mono text-foreground tabular-nums">
                    #{String(interviewer.id).padStart(3, "0")}
                  </span>
                  <span className="font-medium uppercase tracking-wider text-muted-foreground">
                    Avatar
                  </span>
                </div>
              </div>
            </div>
            {interviewer?.audio && (
              <div className="mt-3">
                <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground mb-1.5">
                  Voice sample
                </div>
                <ReactAudioPlayer src={`/audio/${interviewer.audio}`} controls />
              </div>
            )}
          </div>

          <div className="flex-1 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Signal weights
              </span>
              <ModalPill tone="primary">Tunable</ModalPill>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-5 p-5 rounded-xl bg-surface-sunken border border-border-subtle">
              {SIGNALS.map((s) => (
                <SignalBar
                  key={s.key}
                  value={signals[s.key]}
                  label={s.label}
                  description={s.description}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 mt-1">
              <div className="flex flex-col p-3 rounded-lg bg-surface-elevated border border-border-subtle">
                <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Model
                </span>
                <span className="font-mono text-xs text-foreground mt-1 truncate">gpt-4o</span>
              </div>
              <div className="flex flex-col p-3 rounded-lg bg-surface-elevated border border-border-subtle">
                <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Voice
                </span>
                <span className="font-mono text-xs text-foreground mt-1 truncate">Retell · v2</span>
              </div>
              <div className="flex flex-col p-3 rounded-lg bg-surface-elevated border border-border-subtle">
                <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Status
                </span>
                <span className="font-mono text-xs text-success mt-1">online</span>
              </div>
            </div>
          </div>
        </div>
      </ModalBody>
    </div>
  );
}

export default InterviewerDetailsModal;
