"use client";

import { Card, CardContent } from "@/components/ui/card";
import { InterviewerService } from "@/services/interviewers.service";
import axios from "axios";
import { Loader2, Plus } from "lucide-react";
import { useState } from "react";

function CreateInterviewerButton() {
  const [isLoading, setIsLoading] = useState(false);

  const createInterviewers = async () => {
    setIsLoading(true);
    const response = await axios.get("/api/create-interviewer", {});
    console.log(response);
    setIsLoading(false);
    InterviewerService.getAllInterviewers();
  };

  return (
    <>
      <Card
        className="p-0 inline-block cursor-pointer border-dashed border-border-strong transition-all duration-medium ease-out-expo hover:scale-105 hover:border-primary hover:bg-accent h-40 w-36 ml-1 mr-3 rounded-xl shrink-0 overflow-hidden"
        onClick={() => createInterviewers()}
      >
        <CardContent className="p-0">
          {isLoading ? (
            <div className="w-full h-20 overflow-hidden flex justify-center items-center">
              <Loader2 size={40} className="animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="w-full h-20 overflow-hidden flex justify-center items-center">
              <Plus size={40} className="text-muted-foreground" />
            </div>
          )}
          <p className="my-3 mx-auto text-xs text-wrap w-fit text-center text-secondary">
            Create two Default Interviewers
          </p>
        </CardContent>
      </Card>
    </>
  );
}

export default CreateInterviewerButton;
