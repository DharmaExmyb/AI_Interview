"use client";

import Call from "@/components/call";
import LoaderWithText from "@/components/loaders/loader-with-text/loaderWithText";
import { useInterviews } from "@/contexts/interviews.context";
import type { Interview } from "@/types/interview";
import Image from "next/image";
import { use, useEffect, useState } from "react";

type Props = {
  params: Promise<{
    interviewId: string;
  }>;
};

type PopupProps = {
  title: string;
  description: string;
  image: string;
};

function PoweredByPramaan() {
  return (
    <div className="flex flex-row justify-center align-middle mt-3">
      <div className="text-center text-sm font-medium text-muted-foreground">
        Powered by{" "}
        <span className="font-semibold text-foreground" style={{ letterSpacing: "-0.02em" }}>
          Pramaan
        </span>
      </div>
    </div>
  );
}

function PopupLoader() {
  return (
    <div className="bg-card rounded-xl absolute -translate-x-1/2 -translate-y-1/2 top-1/2 left-1/2 md:w-[80%] w-[90%]">
      <div className="h-[88vh] justify-center items-center rounded-xl border border-border-subtle font-bold transition-all md:block">
        <div className="relative flex flex-col items-center justify-center h-full">
          <LoaderWithText />
        </div>
      </div>
      <PoweredByPramaan />
    </div>
  );
}

function PopUpMessage({ title, description, image }: PopupProps) {
  return (
    <div className="bg-card rounded-xl absolute -translate-x-1/2 -translate-y-1/2 top-1/2 left-1/2 md:w-[80%] w-[90%]">
      <div className="h-[88vh] content-center rounded-xl border border-border-subtle font-bold transition-all md:block">
        <div className="flex flex-col items-center justify-center my-auto">
          <Image src={image} alt="Graphic" width={200} height={200} className="mb-4" />
          <h1 className="text-md font-medium mb-2 text-foreground">{title}</h1>
          <p className="text-secondary">{description}</p>
        </div>
      </div>
      <PoweredByPramaan />
    </div>
  );
}

function InterviewInterface({ params }: Props) {
  const resolvedParams = use(params);
  const [interview, setInterview] = useState<Interview>();
  const [isActive, setIsActive] = useState(true);
  const { getInterviewById } = useInterviews();
  const [interviewNotFound, setInterviewNotFound] = useState(false);
  useEffect(() => {
    if (interview) {
      setIsActive(interview?.is_active === true);
    }
  }, [interview]);

  useEffect(() => {
    const fetchinterview = async () => {
      try {
        const response = await getInterviewById(resolvedParams.interviewId);
        if (response) {
          setInterview(response);
          document.title = response.name;
        } else {
          setInterviewNotFound(true);
        }
      } catch (error) {
        console.error(error);
        setInterviewNotFound(true);
      }
    };

    fetchinterview();
  }, [getInterviewById, resolvedParams.interviewId]);

  return (
    <div>
      <div className="hidden md:block p-8 mx-auto form-container">
        {!interview ? (
          interviewNotFound ? (
            <PopUpMessage
              title="Invalid URL"
              description="The interview link you're trying to access is invalid. Please check the URL and try again."
              image="/invalid-url.png"
            />
          ) : (
            <PopupLoader />
          )
        ) : !isActive ? (
          <PopUpMessage
            title="Interview Is Unavailable"
            description="We are not currently accepting responses. Please contact the sender for more information."
            image="/closed.png"
          />
        ) : (
          <Call interview={interview} />
        )}
      </div>
      <div className="md:hidden flex flex-col items-center md:h-[0px] justify-center my-auto">
        <div className="mt-48 px-3">
          <p className="text-center my-5 text-md font-semibold text-foreground">
            {interview?.name}
          </p>
          <p className="text-center text-muted-foreground my-5">
            Please use a PC to respond to the interview. Apologies for any inconvenience caused.{" "}
          </p>
        </div>
        <div className="text-center text-sm font-medium text-muted-foreground my-5">
          Powered by{" "}
          <span className="font-semibold text-foreground" style={{ letterSpacing: "-0.02em" }}>
            Pramaan
          </span>
        </div>
      </div>
    </div>
  );
}

export default InterviewInterface;
