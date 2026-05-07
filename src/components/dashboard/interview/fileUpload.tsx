"use client";

import { parsePdf } from "@/actions/parse-pdf";
import { Inbox } from "lucide-react";
import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";

type Props = {
  isUploaded: boolean;
  setIsUploaded: (isUploaded: boolean) => void;
  fileName: string;
  setFileName: (fileName: string) => void;
  setUploadedDocumentContext: (context: string) => void;
};

function FileUpload({
  isUploaded,
  setIsUploaded,
  fileName,
  setFileName,
  setUploadedDocumentContext,
}: Props) {
  const [uploading, setUploading] = useState(false);

  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { getRootProps, getInputProps } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    onDrop: async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      setFileName(file.name);
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Please upload a file smaller than 10MB.", {
          position: "bottom-right",
          duration: 3000,
        });

        return;
      }

      try {
        setUploading(true);
        const formData = new FormData();
        formData.append("file", file);

        const result = await parsePdf(formData);
        if (!result.success) {
          throw new Error(result.error);
        }
        const fullText = result.text || "";
        setUploadedDocumentContext(fullText);
        setIsUploaded(true);
      } catch (error) {
        console.log(error);
        toast.error("Error reading PDF", {
          description: "Please try again.",
          duration: 3000,
        });
      } finally {
        setUploading(false);
      }
    },
  });

  return (
    <div className="p-2 bg-card rounded-xl w-full h-24">
      {!isUploaded ? (
        <div
          {...getRootProps({
            className:
              "border-dashed border-2 border-border rounded-xl cursor-pointer bg-surface-sunken py-4 flex justify-center items-center flex-col hover:border-primary transition-colors duration-base ease-out-expo",
          })}
        >
          <input {...getInputProps()} />
          <>
            <Inbox className="w-8 h-8 text-info" />
            <p className="mt-2 text-sm text-muted-foreground">Drop PDF Here</p>
          </>
        </div>
      ) : (
        <div className="text-left">
          <p className="mt-2 text-sm text-foreground">File uploaded successfully. {fileName}</p>
          <p className="mt-2 text-xs text-secondary">
            Do you want to{" "}
            <button
              type="button"
              className="underline text-foreground cursor-pointer font-semibold"
              onClick={() => setIsUploaded(false)}
            >
              Reupload?
            </button>
          </p>
        </div>
      )}
    </div>
  );
}

export default FileUpload;
