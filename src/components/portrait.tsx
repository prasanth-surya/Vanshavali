import { Crown, User } from "lucide-react";
import { PrinceCoronet, PrincessLotus, QueenCrown, type RoleIcon } from "@/components/royal-icons";
import Image from "next/image";
import type { Role } from "@/lib/tree/tree";
import { asset } from "@/lib/base";

// A round portrait, or a role-coloured placeholder when there is none.
// Sizes are fixed so the cards never jump while an image loads.
const icon: Record<Role, RoleIcon> = { emperor: Crown, consort: QueenCrown, prince: PrinceCoronet, princess: PrincessLotus, person: User };
// The placeholder is the card's own pigment: the role's line as the disc,
// its ink for the icon. On a plain page it still reads as that role.
const tone: Record<Role, string> = {
  emperor: "bg-emperor-line text-emperor-ink",
  consort: "bg-consort-line text-consort-ink",
  prince: "bg-prince-line text-prince-ink",
  princess: "bg-princess-line text-princess-ink",
  person: "bg-person-line text-person-ink",
};

export function Portrait({ src, name, role, size, className = "" }: { src?: string; name: string; role: Role; size: number; className?: string }) {
  const Icon = icon[role];
  return (
    <span className={`relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full ring-2 ring-card ${src ? "bg-fg/8" : tone[role]} ${className}`} style={{ width: size, height: size }}>
      {src ? (
        <Image src={asset(src)} alt={`Portrait of ${name}`} width={size} height={size} unoptimized className="size-full object-cover object-top" />
      ) : (
        <Icon aria-hidden="true" style={{ width: size * 0.45, height: size * 0.45 }} />
      )}
    </span>
  );
}
