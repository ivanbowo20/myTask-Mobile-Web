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
    const token = searchParams.get("token");

    if (token) {
      const preview = await collabService.previewInviteLink(token, session.user.id);
      if (preview.error) {
        return NextResponse.json({ error: preview.error }, { status: preview.status || 400 });
      }
      return NextResponse.json(preview);
    }

    const notifications = await collabService.getCollabNotificationsForUser(
      session.user.id,
      session.user.email
    );
    return NextResponse.json(notifications);
  } catch (error) {
    console.error("GET /api/tasks/invites error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memuat undangan." },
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

    const rl = checkRateLimit(`collab_invites_post_${session.user.id}`, 30, 60000);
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

    const action = body?.action;
    let result;

    switch (action) {
      case "create_link":
      case "reset_link":
        result = await collabService.getOrCreateShareLink(body?.taskId, session.user.id, {
          forceReset: action === "reset_link",
        });
        break;
      case "request_join":
        result = await collabService.submitJoinRequest(body?.token, session.user);
        break;
      case "respond_invite":
        result = await collabService.respondToEmailInvite(
          body?.inviteId,
          session.user,
          body?.decision
        );
        break;
      case "respond_join_request":
        result = await collabService.respondToJoinRequest(
          body?.inviteId,
          session.user,
          body?.decision
        );
        break;
      default:
        return NextResponse.json({ error: "Aksi undangan tidak dikenali." }, { status: 400 });
    }

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/tasks/invites error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memproses undangan." },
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

    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get("taskId");
    const result = await collabService.revokeTaskShareLinks(taskId, session.user.id);

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("DELETE /api/tasks/invites error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mencabut link undangan." },
      { status: 500 }
    );
  }
}
