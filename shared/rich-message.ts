import { scanRichTokens } from "./rich-tokens";
import { z } from "zod";

export const RICH_MESSAGE_TIMELINE_KIND = "fanframe-rich-message";
export const RICH_MESSAGE_TIMELINE_VERSION = 1;

export const richMessageSegmentSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("markdown"),
    text: z.string(),
  }),
  z.object({
    kind: z.literal("media"),
    path: z.string().min(1),
    title: z.string().optional(),
  }),
  z.object({
    kind: z.literal("fence"),
    info: z.string().min(1),
    source: z.string().min(1),
  }),
  z.object({
    kind: z.literal("viz"),
    cardId: z.string().min(1),
  }),
]);

export const richMessageTimelineDataSchema = z.object({
  segments: z.array(richMessageSegmentSchema).min(1),
});

export type RichMessageSegment = z.infer<typeof richMessageSegmentSchema>;
export type RichMessageTimelineData = z.infer<typeof richMessageTimelineDataSchema>;

function tryParseMediaJson(raw: string): { path: string; title?: string } | null {
  try {
    const parsed = JSON.parse(raw.trim()) as { path?: unknown; title?: unknown };
    if (typeof parsed.path !== "string" || !parsed.path.trim()) return null;
    const title = typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : undefined;
    return title ? { path: parsed.path.trim(), title } : { path: parsed.path.trim() };
  } catch {
    return null;
  }
}

export function parseRichMessageSegments(
  text: string,
): RichMessageTimelineData | null {
  if (!/(?:fanframe|dsh)-media|\[\[fanframe-viz:/i.test(text)) return null;
  const segments: RichMessageSegment[] = [];
  let cursor = 0;
  let ownsRow = false;
  for (const token of scanRichTokens(text)) {
    let segment: RichMessageSegment | undefined;
    if (token.kind === "marker" && token.info === "fanframe-viz") {
      segment = { kind: "viz", cardId: token.body };
      ownsRow = true;
    } else if (token.kind === "fence" && ["fanframe-media", "dsh-media"].includes(token.info)) {
      const media = tryParseMediaJson(token.body);
      if (media) { segment = { kind: "media", ...media }; ownsRow = true; }
    } else if (token.kind === "fence" && /^[a-z][a-z0-9-]*-media$/.test(token.info)) {
      segment = { kind: "fence", info: token.info, source: text.slice(token.start, token.end) };
    }
    if (!segment) continue;
    const before = text.slice(cursor, token.start).trim();
    if (before) segments.push({ kind: "markdown", text: before });
    segments.push(segment);
    cursor = token.end;
  }
  if (!ownsRow) return null;
  const tail = text.slice(cursor).trim();
  if (tail) segments.push({ kind: "markdown", text: tail });
  return { segments };
}
