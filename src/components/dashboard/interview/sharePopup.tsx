import Modal, { ModalBody, ModalFooter, ModalHeader } from "@/components/dashboard/Modal";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, Code2, Copy, Link2 } from "lucide-react";
import React, { useState, useEffect } from "react";
import { toast } from "sonner";

interface SharePopupProps {
  open: boolean;
  onClose: () => void;
  shareContent: string;
}

function SharePopup({ open, onClose, shareContent }: SharePopupProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [url, setUrl] = useState<string>("Loading...");
  const [embedCode, setEmbedCode] = useState<string>("Loading...");
  const [activeTab, setActiveTab] = useState("copy");

  const [embedWidth, setEmbedWidth] = useState(1350);
  const [embedHeight, setEmbedHeight] = useState(735);

  useEffect(() => {
    const interviewURL = shareContent;
    if (interviewURL) {
      setUrl(interviewURL);
      setEmbedCode(
        `<iframe src="${interviewURL}" width="${embedWidth}" height="${embedHeight}"></iframe>`,
      );
    }
  }, [shareContent, embedWidth, embedHeight]);

  const copyLinkToClipboard = () => {
    navigator.clipboard.writeText(url).then(
      () => {
        setCopiedLink(true);
        toast.success("The link to your interview has been copied to your clipboard.", {
          position: "bottom-right",
          duration: 3000,
        });

        setTimeout(() => setCopiedLink(false), 2000);
        setTimeout(() => onClose(), 1000);
      },

      (err) => console.error("Failed to copy", err.message),
    );
  };

  const copyEmbedToClipboard = () => {
    navigator.clipboard.writeText(embedCode).then(
      () => {
        setCopiedEmbed(true);
        toast.success("The embed HTML code for your interview has been copied to your clipboard.", {
          position: "bottom-right",
          duration: 3000,
        });

        setTimeout(() => setCopiedEmbed(false), 2000);
        setTimeout(() => onClose(), 1000);
      },
      (err) => console.error("Failed to copy", err.message),
    );
  };

  if (!open) {
    return null;
  }

  const inputCls =
    "w-full px-3.5 py-2.5 border border-border bg-surface-sunken text-foreground rounded-lg font-mono text-[12px] tabular-nums focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-popover transition-shadow duration-base ease-out-expo";

  const numberInputCls =
    "w-full px-3 py-2 border border-border bg-surface text-foreground rounded-lg font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-popover transition-shadow duration-base ease-out-expo";

  return (
    <Modal open={open} closeOnOutsideClick={false} onClose={onClose}>
      <div className="w-[32rem] flex flex-col">
        <ModalHeader
          eyebrow="Distribution"
          title="Share interview"
          subtitle="Copy a candidate-facing link or embed it in your careers page."
        />
        <ModalBody>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="bg-surface-elevated border border-border-subtle p-1 rounded-lg">
              <TabsTrigger
                value="copy"
                className="data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm rounded-md px-3 py-1.5 text-xs font-medium gap-2"
              >
                <Link2 size={13} />
                Public URL
              </TabsTrigger>
              <TabsTrigger
                value="embed"
                className="data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm rounded-md px-3 py-1.5 text-xs font-medium gap-2"
              >
                <Code2 size={13} />
                Embed
              </TabsTrigger>
            </TabsList>

            <TabsContent value="copy" className="w-full mt-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Candidate Link
                </span>
                <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                  read-only · UTF-8
                </span>
              </div>
              <input type="text" value={url} className={inputCls} readOnly />
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground leading-snug">
                <span className="w-1 h-1 rounded-full bg-success animate-live-pulse" />
                Active · respondents can join immediately
              </div>
            </TabsContent>

            <TabsContent value="embed" className="w-full mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    iFrame Snippet
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                    text/html
                  </span>
                </div>
                <input type="text" value={embedCode} className={inputCls} readOnly />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="width"
                    className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground"
                  >
                    Width <span className="font-mono normal-case tracking-normal">(px)</span>
                  </label>
                  <input
                    id="width"
                    type="number"
                    min="1050"
                    placeholder="1350"
                    value={embedWidth}
                    className={numberInputCls}
                    onChange={(e) => setEmbedWidth(Number(e.target.value))}
                    onBlur={(e) => {
                      const value = Math.max(1050, Number(e.target.value));
                      setEmbedWidth(value);
                    }}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="height"
                    className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground"
                  >
                    Height <span className="font-mono normal-case tracking-normal">(px)</span>
                  </label>
                  <input
                    id="height"
                    type="number"
                    min="700"
                    placeholder="735"
                    value={embedHeight}
                    className={numberInputCls}
                    onChange={(e) => setEmbedHeight(Number(e.target.value))}
                    onBlur={(e) => {
                      const value = Math.max(700, Number(e.target.value));
                      setEmbedHeight(value);
                    }}
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </ModalBody>
        <ModalFooter
          meta={activeTab === "copy" ? "Method · clipboard" : "Method · iframe · clipboard"}
        >
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
          {activeTab === "copy" ? (
            <Button size="sm" className="flex items-center gap-2" onClick={copyLinkToClipboard}>
              {copiedLink ? <Check size={14} /> : <Copy size={14} />}
              {copiedLink ? "Copied" : "Copy URL"}
            </Button>
          ) : (
            <Button size="sm" className="flex items-center gap-2" onClick={copyEmbedToClipboard}>
              {copiedEmbed ? <Check size={14} /> : <Copy size={14} />}
              {copiedEmbed ? "Copied" : "Copy snippet"}
            </Button>
          )}
        </ModalFooter>
      </div>
    </Modal>
  );
}

export default SharePopup;
