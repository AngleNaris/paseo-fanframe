import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const openLocalFileModeSchema = z.enum(["opened", "revealed_executable", "opened_dir"]);
export type OpenLocalFileMode = z.output<typeof openLocalFileModeSchema>;

export const openLocalFileRpc = defineRpc({
  name: "fanframe.file.open_default",
  input: z.object({
    path: z.string().min(1).max(2048),
    agentId: z.string().min(1).max(128).optional(),
    workspaceId: z.string().min(1).max(128).optional(),
  }),
  output: z.object({
    ok: z.boolean(),
    mode: openLocalFileModeSchema.optional(),
    blocked: z.boolean().optional(),
    resolvedPath: z.string().optional(),
    error: z.string().optional(),
  }),
});

/**
 * Executable, installer, script, and shortcut extensions that must never be
 * launched directly on click; instead FanFrame reveals their containing folder.
 */
export const EXECUTABLE_FILE_EXTENSIONS: ReadonlySet<string> = new Set([
  // Windows executables, installers, scripts, shortcuts, system handlers
  ".exe",
  ".com",
  ".msi",
  ".msp",
  ".msu",
  ".scr",
  ".pif",
  ".cpl",
  ".msc",
  ".bat",
  ".cmd",
  ".ps1",
  ".psm1",
  ".psd1",
  ".vbs",
  ".vbe",
  ".vba",
  ".wsf",
  ".wsh",
  ".jse",
  ".hta",
  ".reg",
  ".inf",
  ".lnk",
  ".url",
  ".application",
  ".appref-ms",
  ".gadget",
  ".jar",
  ".dll",
  ".sys",
  ".drv",
  ".ocx",
  // macOS & Linux executables, shell scripts, installers, app bundles
  ".app",
  ".command",
  ".action",
  ".workflow",
  ".pkg",
  ".mpkg",
  ".dmg",
  ".sh",
  ".bash",
  ".zsh",
  ".csh",
  ".ksh",
  ".fish",
  ".run",
  ".bin",
  ".appimage",
  ".deb",
  ".rpm",
  ".desktop",
]);

export function getFileExtensionLower(filePath: string): string {
  const clean = filePath.replace(/[\\/]+$/, "");
  const lastSep = Math.max(clean.lastIndexOf("/"), clean.lastIndexOf("\\"));
  const base = lastSep >= 0 ? clean.slice(lastSep + 1) : clean;
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) return "";
  return base.slice(dot).toLowerCase();
}

export function isExecutableFilePath(filePath: string): boolean {
  const ext = getFileExtensionLower(filePath);
  return ext.length > 0 && EXECUTABLE_FILE_EXTENSIONS.has(ext);
}

function tryDecodeUriComponent(value: string): string {
  if (!/%[0-9a-fA-F]{2}/.test(value)) return value;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function stripLineSuffix(value: string): string {
  const match = value.match(/^(.*?):(\d+)(?:(?::\d+)|(?:-L?\d+))?$/);
  if (!match) return value;
  const prefix = match[1] ?? "";
  if (prefix.length < 2 || /^[a-zA-Z]$/.test(prefix)) return value;
  return prefix;
}

/**
 * Classifies a Markdown link `href` and normalizes it into a local filesystem
 * path (absolute or workspace-relative). Returns `null` for web URLs, non-file
 * schemes, hash-only anchors, and non-path strings so Paseo handles them normally.
 */
export function normalizeOpenFileHref(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("#") || trimmed.startsWith("?")) return null;

  // Protocol-relative web URLs (e.g. //example.com/path) are not local files.
  if (trimmed.startsWith("//")) return null;

  // file:// URIs
  if (/^file:\/\//i.test(trimmed)) {
    const withoutFragment = trimmed.split(/[?#]/)[0] ?? "";
    let rest = withoutFragment.replace(/^file:\/\//i, "");
    if (/^localhost\//i.test(rest)) {
      rest = rest.slice("localhost".length);
    }
    rest = tryDecodeUriComponent(rest);
    if (!rest) return null;
    if (/^\/[a-zA-Z]:/.test(rest)) {
      rest = rest.slice(1);
    } else if (!rest.startsWith("/") && !/^[a-zA-Z]:/.test(rest)) {
      // UNC form: file://server/share/file -> //server/share/file
      rest = `//${rest}`;
    }
    const cleaned = stripLineSuffix(rest).trim();
    return cleaned || null;
  }

  // Windows absolute drive path (C:\... or C:/...)
  if (/^[a-zA-Z]:[\\/]/.test(trimmed)) {
    const withoutFragment = trimmed.split(/[?#]/)[0] ?? "";
    const cleaned = stripLineSuffix(tryDecodeUriComponent(withoutFragment)).trim();
    return cleaned || null;
  }

  // Windows UNC path (\\server\share\...)
  if (/^\\\\[^\\]+\\[^\\]+/.test(trimmed)) {
    const withoutFragment = trimmed.split(/[?#]/)[0] ?? "";
    const cleaned = stripLineSuffix(withoutFragment).trim();
    return cleaned || null;
  }

  // Reject any other URI scheme (http:, https:, mailto:, paseo:, conversation:, data:, blob:, etc.).
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return null;
  }

  // POSIX absolute path (/Users/..., /home/..., etc.)
  if (trimmed.startsWith("/")) {
    const withoutFragment = trimmed.split(/[?#]/)[0] ?? "";
    const cleaned = stripLineSuffix(tryDecodeUriComponent(withoutFragment)).trim();
    return cleaned.length > 1 ? cleaned : null;
  }

  // Workspace-relative path (./..., ../..., dir/file, or filename.ext)
  const withoutFragment = trimmed.split(/[?#]/)[0] ?? "";
  const candidate = stripLineSuffix(tryDecodeUriComponent(withoutFragment)).trim();
  if (!candidate) return null;
  if (
    candidate.startsWith("./") ||
    candidate.startsWith("../") ||
    candidate.includes("/") ||
    candidate.includes("\\") ||
    /^[^\\/\s]+?\.[a-zA-Z0-9]{1,12}$/.test(candidate)
  ) {
    return candidate;
  }

  return null;
}
