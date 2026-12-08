import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin } from "@/lib/modules/collaboration/collab.schemas";
import * as collabService from "@/lib/modules/collaboration/collab.service";

export async function GET(request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get("taskId");
    const result = await collabService.getTaskCollaboration(taskId, session.user.id);

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/tasks/collaborators error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memuat kolaborator." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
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

    const rl = checkRateLimit(`collab_invite_${session.user.id}`, 15, 60000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan undangan. Silakan tunggu beberapa saat." },
        { status: 429 }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format payload JSON tidak valid." }, { status: 400 });
    }

    const result = await collabService.inviteCollaboratorByEmail(
      body?.taskId,
      session.user,
      body?.email
    );

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("POST /api/tasks/collaborators error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mengirim undangan." },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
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

    const rl = checkRateLimit(`collab_remove_${session.user.id}`, 30, 60000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Silakan tunggu beberapa saat." },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get("taskId");
    const targetUserId = searchParams.get("userId");

    const result = await collabService.removeOrLeaveCollaborator(
      taskId,
      session.user.id,
      targetUserId
    );

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("DELETE /api/tasks/collaborators error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat menghapus akses kolaborasi." },
      { status: 500 }
    );
  }
}
