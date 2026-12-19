import { generationStates } from "@/admin/generation-states";
import { hasValidSession } from "@/admin/session";

/** How often the database is read, and how often an idle stream says it is alive. */
const tick = 500;
const keepAlive = 15_000;

/**
 * Where every generation stands, live (Server-Sent Events, ADR 0005): the states at
 * once, then each change. Read from the database, which the generation writes step by
 * step: no shared memory between the generation and this route is needed.
 */
export async function GET(request: Request) {
  if (!(await hasValidSession())) {
    return Response.json({ error: "Session expirée." }, { status: 401 });
  }
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let last = "";
      let quiet = 0;
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      const check = () => {
        const states = JSON.stringify(generationStates());
        if (states !== last) {
          last = states;
          quiet = 0;
          send(`data: ${states}\n\n`);
          return;
        }
        quiet += tick;
        if (quiet >= keepAlive) {
          quiet = 0;
          send(": still here\n\n");
        }
      };
      check();
      timer = setInterval(check, tick);
      request.signal.addEventListener("abort", () => {
        clearInterval(timer);
        controller.close();
      });
    },
    cancel() {
      clearInterval(timer);
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      // Asks nginx-like proxies not to hold the messages back.
      "X-Accel-Buffering": "no",
    },
  });
}
