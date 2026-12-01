export type MediaQueueLane = "inspect" | "download";
export type MediaQueuePriority = "high" | "normal" | "low";

export interface MediaQueueSignal {
  readonly cancelled: boolean;
}

export interface MediaQueueTicket<T> {
  readonly promise: Promise<T>;
  cancel(): void;
}

export interface EnqueueMediaOptions {
  priority?: MediaQueuePriority;
  onStart?: () => void;
}

const PRIORITY_RANK: Record<MediaQueuePriority, number> = {
  high: 0,
  normal: 1,
  low: 2,
};

export class MediaQueueCancelledError extends Error {
  constructor() {
    super("Media queue task cancelled");
    this.name = "MediaQueueCancelledError";
  }
}

export function isMediaQueueCancelledError(err: unknown): boolean {
  return err instanceof MediaQueueCancelledError;
}

interface QueuedTask<T> {
  priority: MediaQueuePriority;
  run: (signal: MediaQueueSignal) => Promise<T>;
  onStart?: () => void;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
  cancelled: boolean;
  started: boolean;
}

class SequentialLane {
  private running = false;
  private queue: QueuedTask<unknown>[] = [];
  private readonly onIdle: () => void;

  constructor(onIdle: () => void) {
    this.onIdle = onIdle;
  }

  isBusy(): boolean {
    return this.running || this.queue.length > 0;
  }

  enqueue<T>(
    run: (signal: MediaQueueSignal) => Promise<T>,
    options?: EnqueueMediaOptions,
  ): MediaQueueTicket<T> {
    const priority = options?.priority ?? "normal";
    let task!: QueuedTask<T>;

    const promise = new Promise<T>((resolve, reject) => {
      task = {
        priority,
        run,
        onStart: options?.onStart,
        resolve,
        reject,
        cancelled: false,
        started: false,
      };
      this.insert(task as QueuedTask<unknown>);
    });

    this.pump();

    return {
      promise,
      cancel: () => {
        if (task.cancelled) return;
        task.cancelled = true;
        if (!task.started) {
          const idx = this.queue.indexOf(task as QueuedTask<unknown>);
          if (idx >= 0) this.queue.splice(idx, 1);
          task.reject(new MediaQueueCancelledError());
          if (!this.isBusy()) this.onIdle();
        }
      },
    };
  }

  private insert(task: QueuedTask<unknown>): void {
    const rank = PRIORITY_RANK[task.priority];
    let insertAt = this.queue.length;
    for (let i = 0; i < this.queue.length; i++) {
      if (PRIORITY_RANK[this.queue[i]!.priority] > rank) {
        insertAt = i;
        break;
      }
    }
    this.queue.splice(insertAt, 0, task);
  }

  private pump(): void {
    if (this.running) return;
    while (this.queue.length > 0) {
      const next = this.queue.shift()!;
      if (next.cancelled) continue;
      this.running = true;
      next.started = true;
      try {
        next.onStart?.();
      } catch {
        // Never allow status callbacks to stall queue progression.
      }
      const signal: MediaQueueSignal = {
        get cancelled() {
          return next.cancelled;
        },
      };
      void Promise.resolve()
        .then(() => next.run(signal))
        .then(
          (val) => next.resolve(val),
          (err) => next.reject(err),
        )
        .finally(() => {
          this.running = false;
          this.pump();
        });
      return;
    }
    this.onIdle();
  }
}

interface ConversationMediaScheduler {
  inspect: SequentialLane;
  download: SequentialLane;
}

const schedulersByConversation = new Map<string, ConversationMediaScheduler>();

function normalizeConversationKey(agentId: string): string {
  const trimmed = agentId.trim();
  return trimmed.length > 0 ? trimmed : "__default__";
}

function getOrCreateScheduler(agentId: string): ConversationMediaScheduler {
  const key = normalizeConversationKey(agentId);
  let scheduler = schedulersByConversation.get(key);
  if (!scheduler) {
    const maybePrune = () => {
      const current = schedulersByConversation.get(key);
      if (current && !current.inspect.isBusy() && !current.download.isBusy()) {
        schedulersByConversation.delete(key);
      }
    };
    scheduler = {
      inspect: new SequentialLane(maybePrune),
      download: new SequentialLane(maybePrune),
    };
    schedulersByConversation.set(key, scheduler);
  }
  return scheduler;
}

export function isMediaLaneBusy(agentId: string, lane: MediaQueueLane): boolean {
  const scheduler = schedulersByConversation.get(normalizeConversationKey(agentId));
  return scheduler ? scheduler[lane].isBusy() : false;
}

export function enqueueMediaTask<T>(
  agentId: string,
  lane: MediaQueueLane,
  run: (signal: MediaQueueSignal) => Promise<T>,
  options?: EnqueueMediaOptions,
): MediaQueueTicket<T> {
  return getOrCreateScheduler(agentId)[lane].enqueue(run, options);
}
