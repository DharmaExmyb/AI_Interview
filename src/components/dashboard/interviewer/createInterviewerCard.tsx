import Modal, {
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalPill,
} from "@/components/dashboard/Modal";
import { avatars } from "@/components/dashboard/interviewer/avatars";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { useInterviewers } from "@/contexts/interviewers.context";
import { useClerk } from "@clerk/nextjs";
import { Image as LucideImage, Plus } from "lucide-react";
import Image from "next/image";
/* eslint-disable react-hooks/rules-of-hooks */
import React, { useEffect, useState } from "react";

type SignalKey = "empathy" | "rapport" | "exploration" | "speed";

const SIGNALS: { key: SignalKey; label: string; description: string }[] = [
  { key: "empathy", label: "Empathy", description: "Warmth in tone" },
  { key: "rapport", label: "Rapport", description: "Conversational flow" },
  { key: "exploration", label: "Exploration", description: "Probe depth" },
  { key: "speed", label: "Speed", description: "Pacing" },
];

const createInterviewerCard = () => {
  const [open, setOpen] = useState(false);
  const [gallery, setGallery] = useState(false);
  const [name, setName] = useState("");
  const [empathy, setEmpathy] = useState(0.4);
  const [rapport, setRapport] = useState(0.7);
  const [exploration, setExploration] = useState(0.2);
  const [speed, setSpeed] = useState(0.9);
  const [image, setImage] = useState("");
  const { createInterviewer } = useInterviewers();
  const { user } = useClerk();
  const [isClicked, setIsClicked] = useState(false);

  useEffect(() => {
    if (!open) {
      setName("");
      setEmpathy(0.4);
      setRapport(0.7);
      setExploration(0.2);
      setSpeed(0.9);
      setImage("");
    }
  }, [open]);

  const onSave = async () => {
    await createInterviewer({
      name: name,
      empathy: empathy * 10,
      rapport: rapport * 10,
      exploration: exploration * 10,
      speed: speed * 10,
      user_id: user?.id,
      image: image,
    });
    setIsClicked(false);
    setOpen(false);
  };

  const signalValues: Record<SignalKey, number> = { empathy, rapport, exploration, speed };
  const signalSetters: Record<SignalKey, (v: number) => void> = {
    empathy: setEmpathy,
    rapport: setRapport,
    exploration: setExploration,
    speed: setSpeed,
  };

  return (
    <>
      <button
        type="button"
        className="cursor-pointer bg-primary rounded-full text-primary-foreground transition-colors duration-base ease-out-expo hover:bg-primary/90 p-1.5"
        onClick={() => setOpen(true)}
        aria-label="Create interviewer"
      >
        <Plus size={20} strokeWidth={2.2} />
      </button>

      <Modal
        open={open}
        closeOnOutsideClick={true}
        onClose={() => {
          setOpen(false);
        }}
      >
        <div className="w-[38rem]">
          <ModalHeader
            eyebrow="New AI Interviewer"
            title="Configure interviewer profile"
            subtitle="Pick an avatar, name the persona, and tune their conversational signal weights."
            pill={
              name && image
                ? { tone: "success", label: "Ready" }
                : { tone: "warning", label: "Draft" }
            }
          />
          <ModalBody>
            <div className="flex flex-row gap-6">
              <div className="shrink-0 flex flex-col gap-3">
                <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Avatar
                </span>
                <button
                  type="button"
                  className="relative flex flex-col items-center justify-center overflow-hidden border border-border bg-surface-sunken rounded-xl h-52 w-44 hover:border-primary transition-all duration-base ease-out-expo group"
                  onClick={() => setGallery(true)}
                >
                  {image ? (
                    <>
                      <Image
                        src={image}
                        alt="Picture of the interviewer"
                        width={200}
                        height={40}
                        className="w-full h-full object-cover object-center"
                      />
                      <div className="absolute inset-x-0 bottom-0 px-3 py-2 bg-gradient-to-t from-canvas/85 to-transparent flex items-center justify-between">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-foreground">
                          Replace
                        </span>
                        <span className="text-[10px] font-mono text-muted-foreground">
                          {avatars.length} options
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <LucideImage className="text-muted-foreground" size={64} strokeWidth={0.7} />
                      <span className="text-xs font-medium text-foreground">Choose avatar</span>
                      <span className="text-[10px] text-muted-foreground">
                        {avatars.length} available
                      </span>
                    </div>
                  )}
                </button>
              </div>

              <div className="flex-1 flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="interviewer-name"
                    className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground"
                  >
                    Persona name
                  </label>
                  <input
                    id="interviewer-name"
                    type="text"
                    className="px-3.5 py-2.5 border border-border bg-surface text-foreground placeholder:text-muted-foreground rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-popover transition-shadow duration-base ease-out-expo"
                    placeholder="e.g. Empathetic Bob"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                      Signal weights
                    </span>
                    <ModalPill tone="primary">Tunable</ModalPill>
                  </div>
                  <div className="flex flex-col gap-4 p-4 rounded-xl bg-surface-sunken border border-border-subtle">
                    {SIGNALS.map((s) => {
                      const value = signalValues[s.key];
                      const setter = signalSetters[s.key];

                      return (
                        <div key={s.key} className="flex flex-col gap-1.5">
                          <div className="flex items-baseline justify-between">
                            <div className="flex flex-col">
                              <span className="text-xs font-medium text-foreground">{s.label}</span>
                              <span className="text-[10px] text-muted-foreground">
                                {s.description}
                              </span>
                            </div>
                            <span className="font-mono text-xs text-foreground tabular-nums">
                              {value.toFixed(1)}
                            </span>
                          </div>
                          <Slider
                            value={[value]}
                            max={1}
                            step={0.1}
                            onValueChange={(v) => setter(v[0])}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </ModalBody>
          <ModalFooter
            meta={
              <span>
                Step <span className="text-foreground">1</span> · Configuration
                {name && image && <span className="ml-2 text-success">· valid</span>}
              </span>
            }
          >
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!(name && image) || isClicked}
              onClick={() => {
                setIsClicked(true);
                onSave();
              }}
            >
              Save interviewer
            </Button>
          </ModalFooter>
        </div>
      </Modal>

      <Modal
        open={gallery}
        closeOnOutsideClick={true}
        onClose={() => {
          setGallery(false);
        }}
      >
        <div className="w-[24rem]">
          <ModalHeader
            eyebrow="Avatar Library"
            title="Select an avatar"
            subtitle={`${avatars.length} curated portraits.`}
          />
          <ModalBody>
            <ScrollArea className="h-96">
              <div className="grid grid-cols-2 gap-3">
                {avatars.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className="relative aspect-[4/5] flex flex-col items-center justify-center border border-border bg-surface-sunken rounded-xl overflow-hidden cursor-pointer transition-all duration-base ease-out-expo hover:border-primary hover:scale-[1.03]"
                    onClick={() => {
                      setImage(item.img);
                      setGallery(false);
                    }}
                  >
                    <Image
                      alt={`Avatar option ${item.id}`}
                      fill
                      sizes="160px"
                      src={item.img}
                      className="object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-canvas/80 to-transparent">
                      <span className="font-mono text-[10px] text-foreground tabular-nums">
                        #{String(item.id).padStart(3, "0")}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </ModalBody>
        </div>
      </Modal>
    </>
  );
};

export default createInterviewerCard;
