import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin } from "@/lib/modules/collaboration/collab.schemas";
import * as taskService from "@/lib/modules/tasks/task.service";

export async function PATCH(request) {
  try {
    if (!assertSameOrigin(request)) {
      return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
    }

    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = checkRateLimit(`task_subtask_patch_${session.user.id}`, 120, 60000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Silakan tunggu beberapa saat." },
        { status: 429 }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format payload JSON tidak valid." }, { status: 400 });
    }

    const actorName = session.user.name || session.user.email || "Rekan";
    const result = await taskService.toggleTaskSubtaskAtomic(session.user.id, actorName, body);

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ task: result.task });
  } catch (error) {
    console.error("PATCH /api/tasks/subtask error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Silakan coba lagi nanti." },
      { status: 500 }
    );
  }
}
