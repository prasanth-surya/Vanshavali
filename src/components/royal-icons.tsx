import type { SVGProps } from "react";

// Royal symbols in lucide's style (24 grid, 2px round strokes), because
// lucide has only one crown: the king's. Queen, prince and princess need
// their own so a school student can tell the four apart at a glance.
export type RoleIcon = React.ComponentType<SVGProps<SVGSVGElement>>;

function Svg({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      {children}
    </svg>
  );
}

// A queen's crown: the same three points as the king's, each finished
// with a pearl, over a deeper band.
export function QueenCrown(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M5 16 4 8l4.5 3L12 5l3.5 6L20 8l-1 8" />
      <path d="M5 16h14v4H5z" />
      <circle cx="4" cy="7" r="1" />
      <circle cx="12" cy="4" r="1" />
      <circle cx="20" cy="7" r="1" />
    </Svg>
  );
}

// A coronet: a low band with five small points.
export function PrinceCoronet(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M4 20h16" />
      <path d="M4 20v-7l3 2.5L9.5 11l2.5 4 2.5-4 2.5 4.5 3-2.5v7" />
    </Svg>
  );
}

// A lotus: a centre bud between two open petals, the flower of the
// princess's pink.
export function PrincessLotus(props: SVGProps<SVGSVGElement>) {
  return (
    <Svg {...props}>
      <path d="M12 4c-2.5 3-3.5 6-3.5 9.5a3.5 3.5 0 0 0 7 0C15.5 10 14.5 7 12 4z" />
      <path d="M8.5 14c-2-1.5-4-2-6-1.5 1 3.5 3 6 6.5 7.5" />
      <path d="M15.5 14c2-1.5 4-2 6-1.5-1 3.5-3 6-6.5 7.5" />
    </Svg>
  );
}
