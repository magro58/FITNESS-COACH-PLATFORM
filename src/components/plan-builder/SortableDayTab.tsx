"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/cn";

export function SortableDayTab({
  id,
  name,
  active,
  onSelect,
}: {
  id: string;
  name: string;
  active: boolean;
  onSelect: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-0.5 rounded-full py-1.5 pl-1.5 pr-3.5 text-sm font-medium transition",
        active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
        isDragging && "opacity-50 shadow-lg"
      )}
    >
      <button
        {...attributes}
        {...listeners}
        type="button"
        className={cn(
          "cursor-grab touch-none rounded p-0.5 active:cursor-grabbing",
          active ? "text-primary-foreground/70" : "text-muted-foreground/60"
        )}
        aria-label="Trascina per riordinare la giornata"
      >
        <GripVertical size={14} />
      </button>
      <button type="button" onClick={onSelect} className="whitespace-nowrap">
        {name}
      </button>
    </div>
  );
}
