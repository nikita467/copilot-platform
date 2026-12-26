"use client";

import { PlayIcon } from "lucide-react";
import { useRouter } from "next/navigation";

import { START_TOUR_ID } from "@/components/shared/tour/use-tour-focus";
import { Button } from "@/components/ui/button";
import messages from "@/messages/ru.json";
import { TOUR_START_HREF } from "@/modules/tour/steps";

export function StartTourButton() {
  const router = useRouter();
  return (
    <Button
      id={START_TOUR_ID}
      type="button"
      onClick={() => router.push(TOUR_START_HREF, { scroll: false })}
    >
      <PlayIcon aria-hidden data-icon="inline-start" />
      {messages.Tour.start}
    </Button>
  );
}
