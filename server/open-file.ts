import type { PluginServerContext, PluginSettings } from "@getpaseo/plugin/server";
import type { mediaAccessSettings } from "../shared/media";
import {
  isExecutableFilePath,
  normalizeOpenFileHref,
  openLocalFileRpc,
} from "../shared/open-file";

type FsStat = {
  isFile(): boolean;
  isDirectory(): boolean;
};
type FsModule = {
  stat(path: string): Promise<FsStat>;
  realpath(path: string): Promise<string>;
};
type PathModule = {
  dirname(p: string): string;
  isAbsolute(p: string): boolean;
  relative(from: string, to: string): string;
  resolve(...parts: string[]): string;
};
type ProcessModule = {
  platform: string;
};
type SpawnedChild = {
  unref(): void;
  once(event: "spawn", listener: () => void): void;
  once(event: "error", listener: (err: Error) => void): void;
};
type ChildProcessModule = {
  spawn(
    command: string,
    args: string[],
    options?: {
      detached?: boolean;
      stdio?: "ignore";
      windowsHide?: boolean;
      windowsVerbatimArguments?: boolean;
    },
  ): SpawnedChild;
};

let fsPromise: Promise<FsModule> | null = null;
let pathPromise: Promise<PathModule> | null = null;
let processPromise: Promise<ProcessModule> | null = null;
let childProcessPromise: Promise<ChildProcessModule> | null = null;

const loadFs = (): Promise<FsModule> =>
  (fsPromise ??= import("node:fs/promises" as string) as Promise<FsModule>);
const loadPath = (): Promise<PathModule> =>
  (pathPromise ??= import("node:path" as string) as Promise<PathModule>);
const loadProcess = (): Promise<ProcessModule> =>
  (processPromise ??= import("node:process" as string) as Promise<ProcessModule>);
const loadChildProcess = (): Promise<ChildProcessModule> =>
  (childProcessPromise ??= import("node:child_process" as string) as Promise<ChildProcessModule>);

function normalizeDirSetting(raw: string): string {
  let trimmed = raw.trim();
  if (/^file:\/\//i.test(trimmed)) {
    try {
      trimmed = decodeURIComponent(trimmed.replace(/^file:\/\//i, ""));
      if (/^\/[a-zA-Z]:/.test(trimmed)) trimmed = trimmed.slice(1);
    } catch {
      // Keep raw fallback.
    }
  }
  return trimmed;
}

function isWithinOrEqualCanonicalRoot(
  pathMod: PathModule,
  resolvedTarget: string,
  resolvedRoot: string,
  caseInsensitive: boolean,
): boolean {
  const targetCmp = caseInsensitive ? resolvedTarget.toLowerCase() : resolvedTarget;
  const rootCmp = caseInsensitive ? resolvedRoot.toLowerCase() : resolvedRoot;
  const rel = pathMod.relative(rootCmp, targetCmp);
  if (rel === "") return true;
  return rel !== ".." && !rel.startsWith("..\\") && !rel.startsWith("../") && !pathMod.isAbsolute(rel);
}

function toWindowsPath(filePath: string): string {
  return filePath.replace(/\//g, "\\");
}

async function launchDetached(
  command: string,
  args: string[],
  options?: { windowsVerbatimArguments?: boolean },
): Promise<void> {
  const cp = await loadChildProcess();
  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const child = cp.spawn(command, args, {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
      ...(options?.windowsVerbatimArguments ? { windowsVerbatimArguments: true } : {}),
    });
    child.once("error", (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
    child.once("spawn", () => {
      child.unref();
      if (!settled) {
        settled = true;
        resolve();
      }
    });
  });
}

async function openPathWithOsDefault(resolvedPath: string, platform: string): Promise<void> {
  if (platform === "win32") {
    const winPath = toWindowsPath(resolvedPath);
    await launchDetached("explorer.exe", [winPath]);
    return;
  }
  if (platform === "darwin") {
    await launchDetached("open", [resolvedPath]);
    return;
  }
  await launchDetached("xdg-open", [resolvedPath]);
}

async function revealPathInOsFileManager(
  resolvedPath: string,
  platform: string,
  pathMod: PathModule,
): Promise<void> {
  if (platform === "win32") {
    const winPath = toWindowsPath(resolvedPath).replace(/"/g, "");
    await launchDetached("explorer.exe", [`/select,"${winPath}"`], {
      windowsVerbatimArguments: true,
    });
    return;
  }
  if (platform === "darwin") {
    await launchDetached("open", ["-R", resolvedPath]);
    return;
  }
  await launchDetached("xdg-open", [pathMod.dirname(resolvedPath)]);
}

const BLOCKED_ERROR =
  "该文件位于当前工作区外，请在「设置 → 插件 → FanFrame」中添加允许目录或开启全路径访问。";

export function registerOpenFileHandlers(
  server: PluginServerContext,
  mediaSettings: PluginSettings<typeof mediaAccessSettings.schema>,
): () => void {
  server.handle(openLocalFileRpc, async ({ path: rawPath, agentId, workspaceId }, { paseo }) => {
    const [fsMod, pathMod, procMod] = await Promise.all([loadFs(), loadPath(), loadProcess()]);
    const normalized = normalizeOpenFileHref(rawPath);
    if (!normalized) {
      return { ok: false, error: "无效的文件路径。" };
    }

    // Resolve the active workspace root from agentId or workspaceId when available.
    let workspaceCwd: string | null = null;
    if (agentId) {
      const agentRef = paseo.agents.ref(agentId);
      workspaceCwd = agentRef.cwd;
      if (!workspaceCwd) {
        try {
          const refreshed = await agentRef.refresh();
          workspaceCwd = refreshed?.agent.cwd ?? agentRef.cwd;
        } catch {
          workspaceCwd = agentRef.cwd;
        }
      }
    }
    if (!workspaceCwd && workspaceId) {
      const wsRef = paseo.workspaces.ref(workspaceId);
      workspaceCwd = wsRef.directory;
      if (!workspaceCwd) {
        try {
          const refreshed = await wsRef.refresh();
          workspaceCwd = refreshed?.workspaceDirectory ?? wsRef.directory;
        } catch {
          workspaceCwd = wsRef.directory;
        }
      }
    }

    let candidatePath: string;
    if (pathMod.isAbsolute(normalized)) {
      candidatePath = normalized;
    } else if (workspaceCwd) {
      candidatePath = pathMod.resolve(workspaceCwd, normalized);
    } else {
      return { ok: false, error: "无法确定当前对话的工作区目录，无法解析相对路径。" };
    }

    // Reuse the host-scoped mediaAccessSettings (defaults to strict workspace-only containment).
    let allowAllPaths = false;
    const configuredExtraDirs: string[] = [];
    try {
      const settingsState = await mediaSettings.read();
      if (settingsState.status === "ready") {
        allowAllPaths = settingsState.values.allowAllPaths === true;
        for (const dir of settingsState.values.extraAllowedDirs) {
          const cleanDir = normalizeDirSetting(dir);
          if (cleanDir && pathMod.isAbsolute(cleanDir)) {
            configuredExtraDirs.push(cleanDir);
          }
        }
      }
    } catch {
      // Fall back to strict workspace-only containment if settings cannot be read.
    }

    let resolvedPath: string;
    if (allowAllPaths) {
      try {
        resolvedPath = await fsMod.realpath(candidatePath);
      } catch {
        return { ok: false, error: "文件不存在或无法访问。" };
      }
    } else {
      const candidateRoots: string[] = [];
      if (workspaceCwd) candidateRoots.push(workspaceCwd);
      candidateRoots.push(...configuredExtraDirs);

      if (candidateRoots.length === 0) {
        return {
          ok: false,
          blocked: true,
          error: "无法验证当前对话的工作区目录，已阻止打开外部文件。",
        };
      }

      const canonicalRoots: string[] = [];
      for (const root of candidateRoots) {
        try {
          canonicalRoots.push(await fsMod.realpath(root));
        } catch {
          // Ignore missing or inaccessible root entries.
        }
      }
      if (canonicalRoots.length === 0) {
        return {
          ok: false,
          blocked: true,
          error: "未能解析可访问的工作区根目录。",
        };
      }

      const caseInsensitive = procMod.platform === "win32";
      try {
        resolvedPath = await fsMod.realpath(candidatePath);
      } catch {
        // Avoid revealing whether files outside allowed roots exist.
        const lexicallyAllowed = candidateRoots.some((root) =>
          isWithinOrEqualCanonicalRoot(pathMod, candidatePath, root, caseInsensitive),
        );
        if (!lexicallyAllowed) {
          return { ok: false, blocked: true, error: BLOCKED_ERROR };
        }
        return { ok: false, error: "文件不存在或无法访问。" };
      }

      const allowed = canonicalRoots.some((root) =>
        isWithinOrEqualCanonicalRoot(pathMod, resolvedPath, root, caseInsensitive),
      );
      if (!allowed) {
        return { ok: false, blocked: true, error: BLOCKED_ERROR };
      }
    }

    let stat: FsStat;
    try {
      stat = await fsMod.stat(resolvedPath);
    } catch {
      return { ok: false, error: "文件不存在或无法访问。" };
    }

    try {
      if (stat.isDirectory()) {
        await openPathWithOsDefault(resolvedPath, procMod.platform);
        return { ok: true, mode: "opened_dir" as const, resolvedPath };
      }
      if (!stat.isFile()) {
        return { ok: false, error: "目标不是普通文件或目录。" };
      }
      if (isExecutableFilePath(resolvedPath)) {
        await revealPathInOsFileManager(resolvedPath, procMod.platform, pathMod);
        return { ok: true, mode: "revealed_executable" as const, resolvedPath };
      }
      await openPathWithOsDefault(resolvedPath, procMod.platform);
      return { ok: true, mode: "opened" as const, resolvedPath };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? `打开失败：${err.message}` : "无法调用系统默认应用打开该文件。",
      };
    }
  });

  return () => {};
}
