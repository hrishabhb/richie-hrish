"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Member } from "@/types/database";

/**
 * Native-friendly member picker. Renders a hidden input named `member_id`
 * so it works inside plain <form action={serverAction}> submissions.
 */
export function MemberSelect({
  members,
  value,
  onValueChange,
  name = "member_id",
}: {
  members: Member[];
  value?: string;
  onValueChange?: (v: string) => void;
  name?: string;
}) {
  return (
    <Select value={value} onValueChange={onValueChange} name={name}>
      <SelectTrigger>
        <SelectValue placeholder="Select member" />
      </SelectTrigger>
      <SelectContent>
        {members.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {m.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
