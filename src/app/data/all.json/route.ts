import { getGraph } from "@/lib/graph";
import { toCanvas, worldOf } from "@/lib/tree/world";

// The full canvas (everyone, not only the famous) as one JSON file, written
// at build time. The home page ships only the famous canvas and fetches
// this when the reader switches Famous only off or looks someone up.
export const dynamic = "force-static";

export function GET() {
  return Response.json(toCanvas(worldOf(getGraph())));
}
