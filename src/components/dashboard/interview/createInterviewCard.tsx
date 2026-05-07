"use client";

import Modal from "@/components/dashboard/Modal";
import CreateInterviewModal from "@/components/dashboard/interview/createInterviewModal";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Plus } from "lucide-react";
import React, { useState } from "react";

function CreateInterviewCard() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Card
        className="flex items-center border-dashed border-border-strong border-2 cursor-pointer transition-all duration-medium ease-out-expo hover:scale-[1.02] hover:border-primary hover:bg-accent h-60 w-full rounded-2xl shrink-0 overflow-hidden"
        onClick={() => {
          setOpen(true);
        }}
      >
        <CardContent className="flex items-center flex-col mx-auto">
          <div className="flex flex-col justify-center items-center w-full overflow-hidden">
            <Plus size={90} strokeWidth={0.5} className="text-muted-foreground" />
          </div>
          <CardTitle className="p-0 text-md text-center text-foreground">
            Create an Interview
          </CardTitle>
        </CardContent>
      </Card>
      <Modal
        open={open}
        closeOnOutsideClick={false}
        onClose={() => {
          setOpen(false);
        }}
        className="w-[40rem]"
      >
        <CreateInterviewModal open={open} setOpen={setOpen} />
      </Modal>
    </>
  );
}

export default CreateInterviewCard;
