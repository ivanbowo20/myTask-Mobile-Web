import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import * as taskService from "@/lib/modules/tasks/task.service";

export const TASKS_MAX_BODY_BYTES = 131_072; // 128 KB max payload per task mutation
const FORBIDDEN_PROTO_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeParsedObject(val, depth = 0) {
  if (depth > 8 || val === null || typeof val !== "object") {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeParsedObject(item, depth + 1));
  }
  const cleanObj = {};
  for (const [k, v] of Object.entries(val)) {
    if (FORBIDDEN_PROTO_KEYS.has(k)) continue;
    cleanObj[k] = sanitizeParsedObject(v, depth + 1);
  }
  return cleanObj;
}

async function parseBoundedTaskJson(request) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return { error: "Content-Type harus application/json.", status: 415 };
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > TASKS_MAX_BODY_BYTES) {
    return { error: "Ukuran payload tugas melebihi batas maksimal 128 KB.", status: 413 };
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > TASKS_MAX_BODY_BYTES) {
    return { error: "Ukuran payload tugas melebihi batas maksimal 128 KB.", status: 413 };
  }

  if (!rawBody || rawBody.trim().length === 0) {
    return { error: "Payload JSON tidak boleh kosong.", status: 400 };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { error: "Format payload JSON tidak valid.", status: 400 };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { error: "Payload tugas harus berupa objek JSON.", status: 400 };
  }

  return { body: sanitizeParsedObject(parsed) };
}

export async function GET(request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const result = await taskService.getTasks(session.user.id, {
      limitParam: searchParams.get("limit"),
      offsetParam: searchParams.get("offset"),
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/tasks error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Silakan coba lagi nanti." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Perlindungan rate limiting untuk mutasi tambah tugas
    const rl = checkRateLimit(`task_post_${session.user.id}`, 60, 60000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Silakan tunggu beberapa saat." },
        { status: 429 }
      );
    }

    const parsedBody = await parseBoundedTaskJson(request);
    if (parsedBody.error) {
      return NextResponse.json(
        { error: parsedBody.error },
        { status: parsedBody.status || 400 }
      );
    }

    const result = await taskService.createTask(
      session.user.id,
      session.user.email,
      parsedBody.body
    );

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ task: result.task }, { status: 201 });
  } catch (error) {
    console.error("POST /api/tasks error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Silakan coba lagi nanti." },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Perlindungan rate limiting untuk mutasi update tugas
    const rl = checkRateLimit(`task_put_${session.user.id}`, 120, 60000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Silakan tunggu beberapa saat." },
        { status: 429 }
      );
    }

    const parsedBody = await parseBoundedTaskJson(request);
    if (parsedBody.error) {
      return NextResponse.json(
        { error: parsedBody.error },
        { status: parsedBody.status || 400 }
      );
    }

    const result = await taskService.updateTask(
      session.user.id,
      parsedBody.body,
      session.user.name || session.user.email || null
    );

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({ task: result.task });
  } catch (error) {
    console.error("PUT /api/tasks error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Silakan coba lagi nanti." },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Perlindungan rate limiting untuk mutasi hapus tugas
    const rl = checkRateLimit(`task_del_${session.user.id}`, 120, 60000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Silakan tunggu beberapa saat." },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(request.url);
    const scope = searchParams.get("scope");
    const id = searchParams.get("id");

    const result = await taskService.deleteTask(session.user.id, { id, scope });

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("DELETE /api/tasks error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Silakan coba lagi nanti." },
      { status: 500 }
    );
  }
}
