"use client";

import Modal, { ModalBody, ModalHeader } from "@/components/dashboard/Modal";
import CreateInterviewCard from "@/components/dashboard/interview/createInterviewCard";
import InterviewCard from "@/components/dashboard/interview/interviewCard";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { useInterviews } from "@/contexts/interviews.context";
import { ClientService } from "@/services/clients.service";
import { InterviewService } from "@/services/interviews.service";
import { ResponseService } from "@/services/responses.service";
import { useOrganization } from "@clerk/nextjs";
import { Gem, Plus } from "lucide-react";
import Image from "next/image";
import React, { useState, useEffect } from "react";

function Interviews() {
  const { interviews, interviewsLoading } = useInterviews();
  const { organization } = useOrganization();
  const [loading, setLoading] = useState<boolean>(false);
  const [currentPlan, setCurrentPlan] = useState<string>("");
  const [allowedResponsesCount, setAllowedResponsesCount] = useState<number>(10);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  function InterviewsLoader() {
    return (
      <>
        <div className="h-60 w-full animate-pulse rounded-2xl bg-surface-elevated" />
        <div className="h-60 w-full animate-pulse rounded-2xl bg-surface-elevated" />
        <div className="h-60 w-full animate-pulse rounded-2xl bg-surface-elevated" />
      </>
    );
  }

  useEffect(() => {
    const fetchOrganizationData = async () => {
      try {
        if (organization?.id) {
          const data = await ClientService.getOrganizationById(organization.id);
          if (data?.plan) {
            setCurrentPlan(data.plan);
            if (data.plan === "free_trial_over") {
              setIsModalOpen(true);
            }
          }
          if (data?.allowed_responses_count) {
            setAllowedResponsesCount(data.allowed_responses_count);
          }
        }
      } catch (error) {
        console.error("Error fetching organization data:", error);
      }
    };

    fetchOrganizationData();
  }, [organization]);

  useEffect(() => {
    const fetchResponsesCount = async () => {
      if (!organization || currentPlan !== "free") {
        return;
      }

      setLoading(true);
      try {
        const totalResponses = await ResponseService.getResponseCountByOrganizationId(
          organization.id,
        );
        const hasExceededLimit = totalResponses >= allowedResponsesCount;
        if (hasExceededLimit) {
          setCurrentPlan("free_trial_over");
          await InterviewService.deactivateInterviewsByOrgId(organization.id);
          await ClientService.updateOrganization({ plan: "free_trial_over" }, organization.id);
        }
      } catch (error) {
        console.error("Error fetching responses:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchResponsesCount();
  }, [organization, currentPlan, allowedResponsesCount]);

  return (
    <main className="p-8 pt-0 ml-12 mr-auto rounded-md">
      <div className="flex flex-col items-left">
        <h2 className="mr-2 text-2xl font-semibold tracking-tight mt-8">My Interviews</h2>
        <h3 className="text-sm tracking-tight text-muted-foreground font-medium">
          Start getting responses now!
        </h3>
        <div className="relative grid grid-cols-3 gap-4 mt-5 w-full max-w-[1056px]">
          {currentPlan === "free_trial_over" ? (
            <Card className="flex bg-surface-elevated items-center border-dashed border-border-strong border-2 transition-transform duration-medium ease-out-expo hover:scale-105 h-60 w-full rounded-2xl overflow-hidden">
              <CardContent className="flex items-center flex-col mx-auto">
                <div className="flex flex-col justify-center items-center w-full overflow-hidden">
                  <Plus size={90} strokeWidth={0.5} className="text-muted-foreground" />
                </div>
                <CardTitle className="p-0 text-md text-center text-foreground">
                  You cannot create any more interviews unless you upgrade
                </CardTitle>
              </CardContent>
            </Card>
          ) : (
            <CreateInterviewCard />
          )}
          {interviewsLoading || loading ? (
            <InterviewsLoader />
          ) : (
            <>
              {isModalOpen && (
                <Modal
                  open={isModalOpen}
                  onClose={() => setIsModalOpen(false)}
                  className="w-[36rem]"
                >
                  <ModalHeader
                    eyebrow="Plan Limit Reached"
                    title="Upgrade to Pro"
                    subtitle="You have reached your limit for the free trial. Please upgrade to Pro to continue using our features."
                    pill={{ tone: "warning", label: "Trial over" }}
                  />
                  <ModalBody>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex justify-center items-center">
                        <Image
                          src={"/premium-plan-icon.png"}
                          alt="Graphic"
                          width={240}
                          height={240}
                        />
                      </div>
                      <div className="grid grid-rows-2 gap-3">
                        <div className="p-4 border border-border-subtle bg-surface-elevated rounded-xl">
                          <h4 className="text-sm font-semibold text-foreground">Free Plan</h4>
                          <ul className="list-disc pl-5 mt-2 text-xs text-muted-foreground space-y-1">
                            <li>10 Responses</li>
                            <li>Basic Support</li>
                            <li>Limited Features</li>
                          </ul>
                        </div>
                        <div className="p-4 border border-primary/30 bg-accent rounded-xl">
                          <h4 className="text-sm font-semibold text-primary">Pro Plan</h4>
                          <ul className="list-disc pl-5 mt-2 text-xs text-foreground space-y-1">
                            <li>Flexible Pay-Per-Response</li>
                            <li>Priority Support</li>
                            <li>All Features</li>
                          </ul>
                        </div>
                      </div>
                    </div>
                    <p className="mt-5 text-sm text-center text-secondary">
                      Contact <span className="font-mono text-foreground">founders@folo-up.co</span>{" "}
                      to upgrade your plan.
                    </p>
                  </ModalBody>
                </Modal>
              )}
              {interviews.map((item) => (
                <InterviewCard
                  id={item.id}
                  interviewerId={item.interviewer_id}
                  key={item.id}
                  name={item.name}
                  url={item.url ?? ""}
                  readableSlug={item.readable_slug}
                />
              ))}
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default Interviews;
