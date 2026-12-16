"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { Button } from "@/components/ui/button";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      reference={error.digest}
      action={
        <Button variant="secondary" onClick={() => reset()}>
          Tentar novamente
        </Button>
      }
    />
  );
}
