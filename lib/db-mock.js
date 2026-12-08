import crypto from "crypto";

function getMockStore() {
  if (!globalThis.__mockPgStore) {
    globalThis.__mockPgStore = {
      tasks: [],
      categories: [],
      notebooks: [],
      notebook_categories: [],
      push_subscriptions: [],
      notifications: [],
      task_collaborators: [],
      task_invites: [],
      nextId: {
        tasks: 1,
        categories: 1,
        notebooks: 1,
        notebook_categories: 1,
        push_subscriptions: 1,
        notifications: 1,
        task_collaborators: 1,
        task_invites: 1,
      },
    };
  }
  return globalThis.__mockPgStore;
}

function nowIso() {
  return new Date().toISOString();
}

function toTs(val) {
  if (!val) return 0;
  const t = new Date(val).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export async function mockQuery(text, params = []) {
  const sql = String(text || "").trim();
  const upper = sql.toUpperCase();
  const store = getMockStore();

  if (upper === "BEGIN" || upper === "COMMIT" || upper === "ROLLBACK") {
    return { rows: [], rowCount: 0 };
  }

  // ---------------------------------------------------------------------------
  // public.categories
  // ---------------------------------------------------------------------------
  if (upper.includes("FROM PUBLIC.CATEGORIES") || upper.includes("INTO PUBLIC.CATEGORIES") || upper.includes("UPDATE PUBLIC.CATEGORIES")) {
    if (upper.startsWith("INSERT INTO PUBLIC.CATEGORIES")) {
      const [userId, nama, warna, icon, clientUuid] = params;
      const resolvedUuid = clientUuid || crypto.randomUUID();
      const existing = store.categories.find(
        (c) => c.user_id === userId && c.client_uuid === resolvedUuid
      );
      const ts = nowIso();
      if (existing) {
        existing.nama = nama;
        existing.warna = warna;
        existing.icon = icon;
        existing.deleted_at = null;
        existing.updated_at = ts;
        return { rows: [{ ...existing }], rowCount: 1 };
      }
      const row = {
        id: store.nextId.categories++,
        user_id: userId,
        nama,
        warna: warna || "#38BDF8",
        icon: icon || "Briefcase",
        client_uuid: resolvedUuid,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
      };
      store.categories.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }

    if (upper.startsWith("UPDATE PUBLIC.CATEGORIES")) {
      if (upper.includes("SET DELETED_AT")) {
        const [id, userId] = params;
        const row = store.categories.find((c) => c.id === Number(id) && c.user_id === userId && !c.deleted_at);
        if (!row) return { rows: [], rowCount: 0 };
        const ts = nowIso();
        row.deleted_at = ts;
        row.updated_at = ts;
        return { rows: [{ ...row }], rowCount: 1 };
      }
      const [nama, warna, icon, id, userId] = params;
      const row = store.categories.find((c) => c.id === Number(id) && c.user_id === userId && !c.deleted_at);
      if (!row) return { rows: [], rowCount: 0 };
      row.nama = nama;
      row.warna = warna;
      row.icon = icon;
      row.updated_at = nowIso();
      return { rows: [{ ...row }], rowCount: 1 };
    }

    if (upper.includes("COUNT(*)")) {
      const [userId] = params;
      const count = store.categories.filter((c) => c.user_id === userId && !c.deleted_at).length;
      return { rows: [{ count }], rowCount: 1 };
    }

    if (upper.includes("LOWER(NAMA) = LOWER($2)")) {
      const [userId, nama, excludeVal] = params;
      const target = String(nama || "").toLowerCase();
      const rows = store.categories.filter((c) => {
        if (c.user_id !== userId || c.deleted_at) return false;
        if (String(c.nama || "").toLowerCase() !== target) return false;
        if (upper.includes("ID != $3") && c.id === Number(excludeVal)) return false;
        if (upper.includes("CLIENT_UUID != $3") && c.client_uuid === excludeVal) return false;
        return true;
      });
      return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
    }

    if (upper.includes("WHERE ID = $1 AND USER_ID = $2")) {
      const [id, userId] = params;
      const row = store.categories.find((c) => c.id === Number(id) && c.user_id === userId && !c.deleted_at);
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }

    if (upper.includes("WHERE USER_ID = $1 AND CLIENT_UUID = $2")) {
      const [userId, clientUuid] = params;
      const includeDeleted = !upper.includes("DELETED_AT IS NULL");
      const row = store.categories.find(
        (c) => c.user_id === userId && c.client_uuid === clientUuid && (includeDeleted || !c.deleted_at)
      );
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }

    // List / pull categories
    const userId = params[0];
    let rows = store.categories.filter((c) => c.user_id === userId);
    if (upper.includes("DELETED_AT IS NULL")) {
      rows = rows.filter((c) => !c.deleted_at);
    }
    if (upper.includes("UPDATED_AT > $2 AND ID > $3") || upper.includes("(UPDATED_AT = $2 AND ID > $3)")) {
      const cursorTs = toTs(params[1]);
      const cursorId = Number(params[2]);
      rows = rows.filter((c) => {
        const ts = toTs(c.updated_at);
        return ts > cursorTs || (ts === cursorTs && c.id > cursorId);
      });
    } else if (upper.includes("UPDATED_AT > $2")) {
      const sinceTs = toTs(params[1]);
      rows = rows.filter((c) => toTs(c.updated_at) > sinceTs);
    }
    if (upper.includes("ORDER BY UPDATED_AT ASC")) {
      rows = [...rows].sort((a, b) => toTs(a.updated_at) - toTs(b.updated_at) || a.id - b.id);
    } else {
      rows = [...rows].sort((a, b) => a.id - b.id);
    }
    if (upper.includes("LIMIT $")) {
      const limit = Number(params[params.length - 1]) || 100;
      rows = rows.slice(0, limit);
    }
    return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
  }

  // ---------------------------------------------------------------------------
  // public.notebook_categories
  // ---------------------------------------------------------------------------
  if (upper.includes("PUBLIC.NOTEBOOK_CATEGORIES")) {
    if (upper.startsWith("INSERT INTO PUBLIC.NOTEBOOK_CATEGORIES")) {
      const [userId, nama, warna, icon, clientUuid] = params;
      const resolvedUuid = clientUuid || crypto.randomUUID();
      const existing = store.notebook_categories.find(
        (c) => c.user_id === userId && c.client_uuid === resolvedUuid
      );
      const ts = nowIso();
      if (existing) {
        existing.nama = nama;
        existing.warna = warna;
        existing.icon = icon;
        existing.deleted_at = null;
        existing.updated_at = ts;
        return { rows: [{ ...existing }], rowCount: 1 };
      }
      const row = {
        id: store.nextId.notebook_categories++,
        user_id: userId,
        nama,
        warna: warna || "#0284C7",
        icon: icon || "FolderSimple",
        client_uuid: resolvedUuid,
        dibuat_pada: ts,
        updated_at: ts,
        deleted_at: null,
      };
      store.notebook_categories.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }

    if (upper.startsWith("UPDATE PUBLIC.NOTEBOOK_CATEGORIES")) {
      if (upper.includes("SET DELETED_AT")) {
        const [id, userId] = params;
        const row = store.notebook_categories.find((c) => c.id === Number(id) && c.user_id === userId && !c.deleted_at);
        if (!row) return { rows: [], rowCount: 0 };
        const ts = nowIso();
        row.deleted_at = ts;
        row.updated_at = ts;
        return { rows: [{ ...row }], rowCount: 1 };
      }
      if (upper.includes("SET WARNA = $1, ICON = $2")) {
        const [warna, icon, id, userId] = params;
        const row = store.notebook_categories.find((c) => c.id === Number(id) && c.user_id === userId && !c.deleted_at);
        if (!row) return { rows: [], rowCount: 0 };
        row.warna = warna;
        row.icon = icon;
        row.updated_at = nowIso();
        return { rows: [{ ...row }], rowCount: 1 };
      }
      const [nama, warna, icon, id, userId] = params;
      const row = store.notebook_categories.find((c) => c.id === Number(id) && c.user_id === userId && !c.deleted_at);
      if (!row) return { rows: [], rowCount: 0 };
      row.nama = nama;
      row.warna = warna;
      row.icon = icon;
      row.updated_at = nowIso();
      return { rows: [{ ...row }], rowCount: 1 };
    }

    if (upper.includes("COUNT(*)::INT AS COUNT FROM PUBLIC.NOTEBOOK_CATEGORIES")) {
      const [userId] = params;
      const count = store.notebook_categories.filter((c) => c.user_id === userId && !c.deleted_at).length;
      return { rows: [{ count }], rowCount: 1 };
    }

    if (upper.includes("LOWER(TRIM(NAMA)) = LOWER(TRIM($2))")) {
      const [userId, nama, excludeVal] = params;
      const target = String(nama || "").trim().toLowerCase();
      const rows = store.notebook_categories.filter((c) => {
        if (c.user_id !== userId || c.deleted_at) return false;
        if (String(c.nama || "").trim().toLowerCase() !== target) return false;
        if (upper.includes("ID != $3") && c.id === Number(excludeVal)) return false;
        if (upper.includes("CLIENT_UUID != $3") && c.client_uuid === excludeVal) return false;
        return true;
      });
      return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
    }

    if (upper.includes("WHERE ID = $1 AND USER_ID = $2")) {
      const [id, userId] = params;
      const row = store.notebook_categories.find((c) => c.id === Number(id) && c.user_id === userId && !c.deleted_at);
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }

    if (upper.includes("WHERE USER_ID = $1 AND CLIENT_UUID = $2")) {
      const [userId, clientUuid] = params;
      const includeDeleted = !upper.includes("DELETED_AT IS NULL");
      const row = store.notebook_categories.find(
        (c) => c.user_id === userId && c.client_uuid === clientUuid && (includeDeleted || !c.deleted_at)
      );
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }

    // List / pull notebook_categories (with optional notebook count)
    const userId = params[0];
    let rows = store.notebook_categories.filter((c) => c.user_id === userId);
    if (upper.includes("DELETED_AT IS NULL")) {
      rows = rows.filter((c) => !c.deleted_at);
    }
    if (upper.includes("UPDATED_AT = $2 AND ID > $3")) {
      const cursorTs = toTs(params[1]);
      const cursorId = Number(params[2]);
      rows = rows.filter((c) => {
        const ts = toTs(c.updated_at);
        return ts > cursorTs || (ts === cursorTs && c.id > cursorId);
      });
    } else if (upper.includes("UPDATED_AT > $2")) {
      const sinceTs = toTs(params[1]);
      rows = rows.filter((c) => toTs(c.updated_at) > sinceTs);
    }
    if (upper.includes("ORDER BY UPDATED_AT ASC")) {
      rows = [...rows].sort((a, b) => toTs(a.updated_at) - toTs(b.updated_at) || a.id - b.id);
    } else {
      rows = [...rows].sort((a, b) => toTs(a.dibuat_pada) - toTs(b.dibuat_pada));
    }
    if (upper.includes("LIMIT $")) {
      const limit = Number(params[params.length - 1]) || 100;
      rows = rows.slice(0, limit);
    }
    const mapped = rows.map((c) => {
      const count = store.notebooks.filter(
        (n) =>
          n.user_id === userId &&
          !n.deleted_at &&
          (n.kategori_id === c.id ||
            (n.kategori && String(n.kategori).trim().toLowerCase() === String(c.nama).trim().toLowerCase()))
      ).length;
      return { ...c, count };
    });
    return { rows: mapped, rowCount: mapped.length };
  }

  // ---------------------------------------------------------------------------
  // public.notebooks
  // ---------------------------------------------------------------------------
  if (upper.includes("PUBLIC.NOTEBOOKS")) {
    if (upper.startsWith("INSERT INTO PUBLIC.NOTEBOOKS")) {
      const ts = nowIso();
      if (params.length === 8) {
        // From sync.repository.js: [userId, cleanJudul, cleanKonten, penting, cleanWarna, kategoriNama, kategoriId, clientUuid]
        const [userId, judul, konten, penting, warna, kategori, kategori_id, clientUuid] = params;
        const resolvedUuid = clientUuid || crypto.randomUUID();
        const existing = store.notebooks.find((n) => n.user_id === userId && n.client_uuid === resolvedUuid);
        if (existing) {
          existing.judul = judul;
          existing.konten = konten;
          existing.penting = Boolean(penting);
          existing.warna = warna;
          existing.kategori = kategori || "";
          existing.kategori_id = kategori_id || null;
          existing.deleted_at = null;
          existing.updated_at = ts;
          existing.diperbarui_pada = ts;
          return { rows: [{ ...existing }], rowCount: 1 };
        }
        const row = {
          id: store.nextId.notebooks++,
          user_id: userId,
          judul,
          konten: konten || "",
          penting: Boolean(penting),
          warna: warna || "#D97706",
          kategori: kategori || "",
          kategori_id: kategori_id || null,
          client_uuid: resolvedUuid,
          dibuat_pada: ts,
          diperbarui_pada: ts,
          updated_at: ts,
          deleted_at: null,
        };
        store.notebooks.push(row);
        return { rows: [{ ...row }], rowCount: 1 };
      }
      // From /api/notebooks POST: [userId, cleanJudul, cleanKonten, Boolean(penting), cleanWarna, cleanKategori]
      const [userId, judul, konten, penting, warna, kategori] = params;
      const row = {
        id: store.nextId.notebooks++,
        user_id: userId,
        judul,
        konten: konten || "",
        penting: Boolean(penting),
        warna: warna || "#D97706",
        kategori: kategori || "",
        kategori_id: null,
        client_uuid: crypto.randomUUID(),
        dibuat_pada: ts,
        diperbarui_pada: ts,
        updated_at: ts,
        deleted_at: null,
      };
      store.notebooks.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }

    if (upper.startsWith("UPDATE PUBLIC.NOTEBOOKS")) {
      const ts = nowIso();
      if (upper.includes("SET DELETED_AT")) {
        if (upper.includes("CLIENT_UUID = $2")) {
          const [userId, clientUuid] = params;
          const row = store.notebooks.find((n) => n.user_id === userId && n.client_uuid === clientUuid && !n.deleted_at);
          if (!row) return { rows: [], rowCount: 0 };
          row.deleted_at = ts;
          row.updated_at = ts;
          return { rows: [{ ...row }], rowCount: 1 };
        }
        const [id, userId] = params;
        const row = store.notebooks.find((n) => n.id === Number(id) && n.user_id === userId && !n.deleted_at);
        if (!row) return { rows: [], rowCount: 0 };
        row.deleted_at = ts;
        row.updated_at = ts;
        return { rows: [{ ...row }], rowCount: 1 };
      }
      if (upper.includes("ANY($3::BIGINT[])")) {
        const [kategori, kategoriId, ids, userId] = params;
        const idSet = new Set((ids || []).map(Number));
        const updated = [];
        for (const n of store.notebooks) {
          if (n.user_id === userId && !n.deleted_at && idSet.has(n.id)) {
            n.kategori = kategori;
            n.kategori_id = kategoriId;
            n.diperbarui_pada = ts;
            n.updated_at = ts;
            updated.push({ id: n.id, kategori: n.kategori, kategori_id: n.kategori_id });
          }
        }
        return { rows: updated, rowCount: updated.length };
      }
      if (upper.includes("SET KATEGORI = '', KATEGORI_ID = NULL")) {
        if (params.length === 2) {
          const [catNama, userId] = params;
          const normNama = String(catNama || "").trim().toLowerCase();
          let count = 0;
          for (const n of store.notebooks) {
            if (
              n.user_id === userId &&
              !n.deleted_at &&
              n.kategori &&
              String(n.kategori).trim().toLowerCase() === normNama
            ) {
              n.kategori = "";
              n.kategori_id = null;
              n.diperbarui_pada = ts;
              n.updated_at = ts;
              count++;
            }
          }
          return { rows: [], rowCount: count };
        }
        const [catId, catNama, userId] = params;
        const normNama = String(catNama || "").trim().toLowerCase();
        let count = 0;
        for (const n of store.notebooks) {
          if (
            n.user_id === userId &&
            !n.deleted_at &&
            (n.kategori_id === Number(catId) ||
              (n.kategori && String(n.kategori).trim().toLowerCase() === normNama))
          ) {
            n.kategori = "";
            n.kategori_id = null;
            n.diperbarui_pada = ts;
            n.updated_at = ts;
            count++;
          }
        }
        return { rows: [], rowCount: count };
      }
      if (upper.includes("SET KATEGORI = $1, DIPERBARUI_PADA")) {
        const [newNama, catId, oldNama, userId] = params;
        const normOld = String(oldNama || "").trim().toLowerCase();
        let count = 0;
        for (const n of store.notebooks) {
          if (
            n.user_id === userId &&
            !n.deleted_at &&
            (n.kategori_id === Number(catId) ||
              (n.kategori && String(n.kategori).trim().toLowerCase() === normOld))
          ) {
            n.kategori = newNama;
            n.diperbarui_pada = ts;
            n.updated_at = ts;
            count++;
          }
        }
        return { rows: [], rowCount: count };
      }
      if (params.length === 8) {
        // From sync.repository.js: [cleanJudul, cleanKonten, penting, cleanWarna, kategoriNama, kategoriId, existing.id, userId]
        const [judul, konten, penting, warna, kategori, kategori_id, id, userId] = params;
        const row = store.notebooks.find((n) => n.id === Number(id) && n.user_id === userId);
        if (!row) return { rows: [], rowCount: 0 };
        row.judul = judul;
        row.konten = konten;
        row.penting = Boolean(penting);
        row.warna = warna;
        row.kategori = kategori || "";
        row.kategori_id = kategori_id || null;
        row.diperbarui_pada = ts;
        row.updated_at = ts;
        return { rows: [{ ...row }], rowCount: 1 };
      }
      // From /api/notebooks PUT: [newJudul, newKonten, newPenting, newWarna, newKategori, Number(id), session.user.id]
      const [judul, konten, penting, warna, kategori, id, userId] = params;
      const row = store.notebooks.find((n) => n.id === Number(id) && n.user_id === userId && !n.deleted_at);
      if (!row) return { rows: [], rowCount: 0 };
      row.judul = judul;
      row.konten = konten;
      row.penting = Boolean(penting);
      row.warna = warna;
      row.kategori = kategori || "";
      row.diperbarui_pada = ts;
      row.updated_at = ts;
      return { rows: [{ ...row }], rowCount: 1 };
    }

    if (upper.includes("COUNT(*)")) {
      const [userId] = params;
      const count = store.notebooks.filter((n) => n.user_id === userId && !n.deleted_at).length;
      return { rows: [{ count }], rowCount: 1 };
    }

    if (upper.includes("WHERE ID = $1 AND USER_ID = $2")) {
      const [id, userId] = params;
      const row = store.notebooks.find((n) => n.id === Number(id) && n.user_id === userId && !n.deleted_at);
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }

    if (upper.includes("WHERE USER_ID = $1 AND CLIENT_UUID = $2")) {
      const [userId, clientUuid] = params;
      const row = store.notebooks.find((n) => n.user_id === userId && n.client_uuid === clientUuid);
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }

    // List / pull notebooks
    const userId = params[0];
    let rows = store.notebooks.filter((n) => n.user_id === userId);
    if (upper.includes("DELETED_AT IS NULL") && !upper.includes("LEFT JOIN")) {
      rows = rows.filter((n) => !n.deleted_at);
    } else if (upper.includes("N.DELETED_AT IS NULL")) {
      rows = rows.filter((n) => !n.deleted_at);
    }
    if (upper.includes("ILIKE $2")) {
      const search = String(params[1] || "").replace(/%/g, "").toLowerCase();
      rows = rows.filter(
        (n) =>
          String(n.judul || "").toLowerCase().includes(search) ||
          String(n.konten || "").toLowerCase().includes(search)
      );
    }
    if (upper.includes("N.UPDATED_AT = $2 AND N.ID > $3")) {
      const cursorTs = toTs(params[1]);
      const cursorId = Number(params[2]);
      rows = rows.filter((n) => {
        const ts = toTs(n.updated_at);
        return ts > cursorTs || (ts === cursorTs && n.id > cursorId);
      });
    } else if (upper.includes("N.UPDATED_AT > $2")) {
      const sinceTs = toTs(params[1]);
      rows = rows.filter((n) => toTs(n.updated_at) > sinceTs);
    }
    if (upper.includes("ORDER BY N.UPDATED_AT ASC")) {
      rows = [...rows].sort((a, b) => toTs(a.updated_at) - toTs(b.updated_at) || a.id - b.id);
    } else {
      rows = [...rows].sort(
        (a, b) =>
          Number(Boolean(b.penting)) - Number(Boolean(a.penting)) ||
          toTs(b.diperbarui_pada) - toTs(a.diperbarui_pada) ||
          toTs(b.dibuat_pada) - toTs(a.dibuat_pada)
      );
    }
    if (upper.includes("LIMIT $")) {
      const limit = Number(params[params.length - 1]) || 150;
      rows = rows.slice(0, limit);
    }
    const mapped = rows.map((n) => {
      const cat = store.notebook_categories.find(
        (c) =>
          c.user_id === userId &&
          !c.deleted_at &&
          (c.id === n.kategori_id ||
            (n.kategori && String(c.nama).trim().toLowerCase() === String(n.kategori).trim().toLowerCase()))
      );
      return { ...n, kategori_client_uuid: cat?.client_uuid || null };
    });
    return { rows: mapped, rowCount: mapped.length };
  }

  // ---------------------------------------------------------------------------
  // public.tasks
  // ---------------------------------------------------------------------------
  if (
    upper.includes("PUBLIC.TASKS") &&
    !upper.includes("PUBLIC.TASK_INVITES")
  ) {
    if (upper.startsWith("INSERT INTO PUBLIC.TASKS")) {
      const ts = nowIso();
      if (params.length === 11) {
        // From sync.repository.js
        const [
          userId,
          kategoriId,
          judul,
          deskripsi,
          deadline,
          reminder,
          prioritas,
          selesai,
          selesaiPada,
          subtasks,
          clientUuid,
        ] = params;
        const resolvedUuid = clientUuid || crypto.randomUUID();
        const existing = store.tasks.find((t) => t.user_id === userId && t.client_uuid === resolvedUuid);
        let parsedSubtasks = subtasks;
        if (typeof subtasks === "string") {
          try {
            parsedSubtasks = JSON.parse(subtasks);
          } catch {
            parsedSubtasks = [];
          }
        }
        if (existing) {
          const nextDeadline = deadline || null;
          const nextReminder = reminder || null;
          if (existing.deadline !== nextDeadline || existing.reminder !== nextReminder) {
            existing.reminder_sent = false;
          }
          if (existing.deadline !== nextDeadline) {
            existing.deadline_sent = false;
          }
          existing.kategori_id = kategoriId ?? null;
          existing.judul = judul;
          existing.deskripsi = deskripsi || "";
          existing.deadline = nextDeadline;
          existing.reminder = nextReminder;
          existing.prioritas = Boolean(prioritas);
          existing.selesai = Boolean(selesai);
          existing.selesai_pada = selesaiPada || null;
          existing.subtasks = Array.isArray(parsedSubtasks) ? parsedSubtasks : [];
          existing.deleted_at = null;
          existing.updated_at = ts;
          return { rows: [{ ...existing }], rowCount: 1 };
        }
        const row = {
          id: store.nextId.tasks++,
          user_id: userId,
          kategori_id: kategoriId ?? null,
          judul,
          deskripsi: deskripsi || "",
          deadline: deadline || null,
          reminder: reminder || null,
          prioritas: Boolean(prioritas),
          selesai: Boolean(selesai),
          selesai_pada: selesaiPada || null,
          subtasks: Array.isArray(parsedSubtasks) ? parsedSubtasks : [],
          reminder_sent: false,
          deadline_sent: false,
          client_uuid: resolvedUuid,
          collab_channel_key: crypto.randomUUID(),
          last_edited_by: null,
          last_edited_by_name: null,
          dibuat_pada: ts,
          updated_at: ts,
          deleted_at: null,
        };
        store.tasks.push(row);
        return { rows: [{ ...row }], rowCount: 1 };
      }
      // From task.repository.js: [userId, kategoriId, judul, deskripsi, deadline, reminder, Boolean(prioritas), Boolean(selesai), JSON.stringify(subtasks || [])]
      const [userId, kategoriId, judul, deskripsi, deadline, reminder, prioritas, selesai, subtasks] = params;
      let parsedSubtasks = subtasks;
      if (typeof subtasks === "string") {
        try {
          parsedSubtasks = JSON.parse(subtasks);
        } catch {
          parsedSubtasks = [];
        }
      }
      const row = {
        id: store.nextId.tasks++,
        user_id: userId,
        kategori_id: kategoriId ?? null,
        judul,
        deskripsi: deskripsi || "",
        deadline: deadline || null,
        reminder: reminder || null,
        prioritas: Boolean(prioritas),
        selesai: Boolean(selesai),
        selesai_pada: Boolean(selesai) ? ts : null,
        subtasks: Array.isArray(parsedSubtasks) ? parsedSubtasks : [],
        reminder_sent: false,
        deadline_sent: false,
        client_uuid: crypto.randomUUID(),
        collab_channel_key: crypto.randomUUID(),
        last_edited_by: null,
        last_edited_by_name: null,
        dibuat_pada: ts,
        updated_at: ts,
        deleted_at: null,
      };
      store.tasks.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }

    if (upper.startsWith("UPDATE PUBLIC.TASKS")) {
      const ts = nowIso();
      if (upper.includes("SET COLLAB_CHANNEL_KEY = GEN_RANDOM_UUID()")) {
        const [taskId] = params;
        const row = store.tasks.find((t) => t.id === Number(taskId) && !t.deleted_at);
        if (!row) return { rows: [], rowCount: 0 };
        row.collab_channel_key = crypto.randomUUID();
        row.updated_at = ts;
        return { rows: [{ collab_channel_key: row.collab_channel_key }], rowCount: 1 };
      }
      if (upper.includes("SET SUBTASKS = $1") && upper.includes("LAST_EDITED_BY = $4")) {
        const [subtasks, selesai, selesaiPada, actorId, actorName, taskId] = params;
        const row = store.tasks.find((t) => t.id === Number(taskId) && !t.deleted_at);
        if (!row) return { rows: [], rowCount: 0 };
        let parsedSubtasks = subtasks;
        if (typeof subtasks === "string") {
          try {
            parsedSubtasks = JSON.parse(subtasks);
          } catch {
            parsedSubtasks = [];
          }
        }
        row.subtasks = Array.isArray(parsedSubtasks) ? parsedSubtasks : [];
        row.selesai = Boolean(selesai);
        row.selesai_pada = selesaiPada || null;
        row.last_edited_by = actorId || null;
        row.last_edited_by_name = actorName || null;
        row.updated_at = ts;
        return { rows: [{ ...row }], rowCount: 1 };
      }
      if (upper.includes("SET REMINDER_SENT = FALSE") || upper.includes("SET DEADLINE_SENT = FALSE")) {
        const [id] = params;
        const row = store.tasks.find((t) => t.id === Number(id));
        if (!row) return { rows: [], rowCount: 0 };
        if (upper.includes("SET REMINDER_SENT = FALSE")) row.reminder_sent = false;
        if (upper.includes("SET DEADLINE_SENT = FALSE")) row.deadline_sent = false;
        return { rows: [{ ...row }], rowCount: 1 };
      }
      if (upper.includes("SET KATEGORI_ID = NULL")) {
        const [catId, userId] = params;
        let count = 0;
        for (const t of store.tasks) {
          if (t.kategori_id === Number(catId) && t.user_id === userId && !t.deleted_at) {
            t.kategori_id = null;
            t.updated_at = ts;
            count++;
          }
        }
        return { rows: [], rowCount: count };
      }
      if (upper.includes("SET DELETED_AT")) {
        if (upper.includes("SELESAI = TRUE")) {
          const [userId] = params;
          const deleted = [];
          for (const t of store.tasks) {
            if (t.user_id === userId && t.selesai === true && !t.deleted_at) {
              t.deleted_at = ts;
              t.updated_at = ts;
              deleted.push({ id: t.id });
            }
          }
          return { rows: deleted, rowCount: deleted.length };
        }
        const [id, userId] = params;
        const row = store.tasks.find((t) => t.id === Number(id) && t.user_id === userId && !t.deleted_at);
        if (!row) return { rows: [], rowCount: 0 };
        row.deleted_at = ts;
        row.updated_at = ts;
        return { rows: [{ ...row }], rowCount: 1 };
      }
      if (params.length === 13 || params.length === 11) {
        const isCollabParamShape = params.length === 13;
        const [
          judul,
          deskripsi,
          deadline,
          reminder,
          kategoriId,
          prioritas,
          selesai,
          selesaiPada,
          subtasks,
        ] = params;
        const actorId = isCollabParamShape ? params[9] : params[10];
        const actorName = isCollabParamShape ? params[10] : null;
        const id = isCollabParamShape ? params[11] : params[9];
        const userId = isCollabParamShape ? params[12] : params[10];
        const row = store.tasks.find(
          (t) =>
            t.id === Number(id) &&
            !t.deleted_at &&
            (t.user_id === userId ||
              store.task_collaborators.some((tc) => tc.task_id === t.id && tc.user_id === userId))
        );
        if (!row) return { rows: [], rowCount: 0 };
        let parsedSubtasks = subtasks;
        if (typeof subtasks === "string") {
          try {
            parsedSubtasks = JSON.parse(subtasks);
          } catch {
            parsedSubtasks = [];
          }
        }
        const nextDeadline = deadline || null;
        const nextReminder = reminder || null;
        if (row.deadline !== nextDeadline || row.reminder !== nextReminder) {
          row.reminder_sent = false;
        }
        if (row.deadline !== nextDeadline) {
          row.deadline_sent = false;
        }
        row.judul = judul;
        row.deskripsi = deskripsi || "";
        row.deadline = nextDeadline;
        row.reminder = nextReminder;
        row.kategori_id = kategoriId ?? null;
        row.prioritas = Boolean(prioritas);
        row.selesai = Boolean(selesai);
        row.selesai_pada = selesaiPada || null;
        row.subtasks = Array.isArray(parsedSubtasks) ? parsedSubtasks : [];
        if (isCollabParamShape) {
          row.last_edited_by = actorId || null;
          row.last_edited_by_name = actorName || null;
        }
        row.updated_at = ts;
        return { rows: [{ ...row }], rowCount: 1 };
      }
    }

    if (upper.includes("COUNT(*)")) {
      const [userId] = params;
      const count = store.tasks.filter((t) => t.user_id === userId && !t.deleted_at).length;
      return { rows: [{ count }], rowCount: 1 };
    }

    if (upper.includes('JOIN PUBLIC."USER" U ON U.ID = T.USER_ID')) {
      const [taskId] = params;
      const row = store.tasks.find((t) => t.id === Number(taskId) && !t.deleted_at);
      if (!row) return { rows: [], rowCount: 0 };
      const mockUsers = globalThis.__mockAuthDb?.user || [];
      const u = mockUsers.find((item) => item.id === row.user_id);
      return {
        rows: [
          {
            user_id: row.user_id,
            name: u?.name || "Pemilik Tugas",
            email: u?.email || "",
            image: u?.image || null,
            email_verified: Boolean(u?.emailVerified),
            role: "owner",
            joined_at: row.dibuat_pada,
          },
        ],
        rowCount: 1,
      };
    }

    if (upper.includes("WHERE T.ID = $1") && upper.includes("TASK_COLLABORATORS")) {
      const [taskId, userId] = params;
      const row = store.tasks.find((t) => t.id === Number(taskId) && !t.deleted_at);
      if (!row) return { rows: [], rowCount: 0 };
      const isCollab = store.task_collaborators.some(
        (tc) => tc.task_id === row.id && tc.user_id === userId
      );
      if (upper.includes("AND (") && row.user_id !== userId && !isCollab) {
        return { rows: [], rowCount: 0 };
      }
      const mockUsers = globalThis.__mockAuthDb?.user || [];
      const ownerU = mockUsers.find((u) => u.id === row.user_id);
      const ownerCat = store.categories.find((c) => c.id === row.kategori_id && !c.deleted_at);
      const collabs = store.task_collaborators
        .filter((tc) => tc.task_id === row.id)
        .map((tc) => {
          const cu = mockUsers.find((u) => u.id === tc.user_id);
          return {
            id: tc.user_id,
            name: cu?.name || "Pengguna",
            email: cu?.email || "",
            image: cu?.image || null,
            role: tc.role,
            joinedAt: tc.joined_at,
          };
        });
      return {
        rows: [
          {
            ...row,
            is_collaborator: isCollab,
            owner_name: ownerU?.name || null,
            owner_email: ownerU?.email || null,
            owner_image: ownerU?.image || null,
            owner_cat_nama: ownerCat?.nama || null,
            owner_cat_warna: ownerCat?.warna || null,
            owner_cat_icon: ownerCat?.icon || null,
            collaborators_json: collabs,
          },
        ],
        rowCount: 1,
      };
    }

    if (upper.includes("WHERE T.ID = $1")) {
      const [taskId] = params;
      const row = store.tasks.find((t) => t.id === Number(taskId) && !t.deleted_at);
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }

    if (upper.includes("WHERE ID = $1 AND USER_ID = $2")) {
      const [id, userId] = params;
      const row = store.tasks.find((t) => t.id === Number(id) && t.user_id === userId && !t.deleted_at);
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }

    if (upper.includes("WHERE USER_ID = $1 AND CLIENT_UUID = $2")) {
      const [userId, clientUuid] = params;
      const row = store.tasks.find((t) => t.user_id === userId && t.client_uuid === clientUuid);
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }

    // List / pull tasks (owned + shared collaborative tasks)
    const userId = params[0];
    let rows = store.tasks.filter(
      (t) =>
        t.user_id === userId ||
        store.task_collaborators.some((tc) => tc.task_id === t.id && tc.user_id === userId)
    );
    if (upper.includes("T.DELETED_AT IS NULL") || (upper.includes("DELETED_AT IS NULL") && !upper.includes("LEFT JOIN"))) {
      rows = rows.filter((t) => !t.deleted_at);
    }
    if (upper.includes("T.UPDATED_AT = $2 AND T.ID > $3")) {
      const cursorTs = toTs(params[1]);
      const cursorId = Number(params[2]);
      rows = rows.filter((t) => {
        const ts = toTs(t.updated_at);
        return ts > cursorTs || (ts === cursorTs && t.id > cursorId);
      });
    } else if (upper.includes("T.UPDATED_AT > $2")) {
      const sinceTs = toTs(params[1]);
      rows = rows.filter((t) => toTs(t.updated_at) > sinceTs);
    }
    if (upper.includes("ORDER BY T.UPDATED_AT ASC")) {
      rows = [...rows].sort((a, b) => toTs(a.updated_at) - toTs(b.updated_at) || a.id - b.id);
    } else {
      rows = [...rows].sort((a, b) => toTs(b.dibuat_pada) - toTs(a.dibuat_pada));
    }
    let offset = 0;
    let limit = 300;
    if (upper.includes("OFFSET $")) {
      offset = Number(params[params.length - 1]) || 0;
      limit = Number(params[params.length - 2]) || 300;
    } else if (upper.includes("LIMIT $")) {
      limit = Number(params[params.length - 1]) || 300;
    }
    rows = rows.slice(offset, offset + limit);
    const mockUsers = globalThis.__mockAuthDb?.user || [];
    const mapped = rows.map((t) => {
      const cat = store.categories.find((c) => c.id === t.kategori_id && c.user_id === t.user_id && !c.deleted_at);
      const ownerU = mockUsers.find((u) => u.id === t.user_id);
      const collabs = store.task_collaborators
        .filter((tc) => tc.task_id === t.id)
        .map((tc) => {
          const cu = mockUsers.find((u) => u.id === tc.user_id);
          return {
            id: tc.user_id,
            name: cu?.name || "Pengguna",
            email: cu?.email || "",
            image: cu?.image || null,
            role: tc.role,
            joinedAt: tc.joined_at,
          };
        });
      return {
        ...t,
        kategori_client_uuid: cat?.client_uuid || null,
        owner_name: ownerU?.name || null,
        owner_email: ownerU?.email || null,
        owner_image: ownerU?.image || null,
        owner_cat_nama: cat?.nama || null,
        owner_cat_warna: cat?.warna || null,
        owner_cat_icon: cat?.icon || null,
        collaborators_json: collabs,
      };
    });
    return { rows: mapped, rowCount: mapped.length };
  }

  // ---------------------------------------------------------------------------
  // public."user" (lookup for collaboration)
  // ---------------------------------------------------------------------------
  if (upper.includes('FROM PUBLIC."USER"')) {
    const mockUsers = globalThis.__mockAuthDb?.user || [];
    if (upper.includes("WHERE ID = $1")) {
      const u = mockUsers.find((item) => item.id === params[0]);
      return {
        rows: u ? [{ ...u, email_verified: Boolean(u.emailVerified) }] : [],
        rowCount: u ? 1 : 0,
      };
    }
    if (upper.includes("LOWER(EMAIL) = LOWER($1)")) {
      const target = String(params[0] || "").toLowerCase();
      const u = mockUsers.find((item) => String(item.email || "").toLowerCase() === target);
      return {
        rows: u ? [{ ...u, email_verified: Boolean(u.emailVerified) }] : [],
        rowCount: u ? 1 : 0,
      };
    }
    return { rows: [], rowCount: 0 };
  }

  // ---------------------------------------------------------------------------
  // public.task_collaborators & public.task_invites
  // ---------------------------------------------------------------------------
  if (upper.includes("PUBLIC.TASK_COLLABORATORS")) {
    if (upper.startsWith("INSERT INTO PUBLIC.TASK_COLLABORATORS")) {
      const [taskId, userId, addedBy] = params;
      const existing = store.task_collaborators.find(
        (tc) => tc.task_id === Number(taskId) && tc.user_id === userId
      );
      if (existing) return { rows: [{ ...existing }], rowCount: 0 };
      const row = {
        id: store.nextId.task_collaborators++,
        task_id: Number(taskId),
        user_id: userId,
        role: "editor",
        added_by: addedBy || null,
        joined_at: nowIso(),
      };
      store.task_collaborators.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (upper.startsWith("DELETE FROM PUBLIC.TASK_COLLABORATORS")) {
      const [taskId, userId] = params;
      const before = store.task_collaborators.length;
      store.task_collaborators = store.task_collaborators.filter(
        (tc) => !(tc.task_id === Number(taskId) && tc.user_id === userId)
      );
      const removed = before - store.task_collaborators.length;
      return { rows: removed > 0 ? [{ user_id: userId }] : [], rowCount: removed };
    }
    if (upper.includes("COUNT(*)")) {
      const [taskId] = params;
      const count = store.task_collaborators.filter((tc) => tc.task_id === Number(taskId)).length;
      return { rows: [{ count }], rowCount: 1 };
    }
    const [taskId] = params;
    const mockUsers = globalThis.__mockAuthDb?.user || [];
    const rows = store.task_collaborators
      .filter((tc) => tc.task_id === Number(taskId))
      .map((tc) => {
        const u = mockUsers.find((item) => item.id === tc.user_id);
        return {
          ...tc,
          name: u?.name || "Pengguna",
          email: u?.email || "",
          image: u?.image || null,
          email_verified: Boolean(u?.emailVerified),
        };
      });
    return { rows, rowCount: rows.length };
  }

  if (upper.includes("PUBLIC.TASK_INVITES")) {
    const ts = nowIso();
    const mockUsers = globalThis.__mockAuthDb?.user || [];
    if (upper.startsWith("INSERT INTO PUBLIC.TASK_INVITES")) {
      let row;
      if (upper.includes("'EMAIL_INVITE'")) {
        const [taskId, createdBy, inviteEmail, expiresAt] = params;
        row = {
          id: store.nextId.task_invites++,
          task_id: Number(taskId),
          created_by: createdBy,
          invite_type: "email_invite",
          invite_email: inviteEmail,
          requester_user_id: null,
          parent_invite_id: null,
          token_hash: null,
          share_token_encrypted: null,
          status: "pending",
          expires_at: expiresAt,
          created_at: ts,
          responded_at: null,
        };
      } else if (upper.includes("'SHARE_LINK'")) {
        const [taskId, createdBy, tokenHash, shareTokenEncrypted, expiresAt] = params;
        row = {
          id: store.nextId.task_invites++,
          task_id: Number(taskId),
          created_by: createdBy,
          invite_type: "share_link",
          invite_email: null,
          requester_user_id: null,
          parent_invite_id: null,
          token_hash: tokenHash,
          share_token_encrypted: shareTokenEncrypted,
          status: "pending",
          expires_at: expiresAt,
          created_at: ts,
          responded_at: null,
        };
      } else {
        const [taskId, createdBy, requesterUserId, parentInviteId, expiresAt] = params;
        row = {
          id: store.nextId.task_invites++,
          task_id: Number(taskId),
          created_by: createdBy,
          invite_type: "join_request",
          invite_email: null,
          requester_user_id: requesterUserId,
          parent_invite_id: parentInviteId,
          token_hash: null,
          share_token_encrypted: null,
          status: "pending",
          expires_at: expiresAt,
          created_at: ts,
          responded_at: null,
        };
      }
      store.task_invites.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (upper.startsWith("UPDATE PUBLIC.TASK_INVITES")) {
      if (upper.includes("SET EXPIRES_AT = $1")) {
        const [expiresAt, id] = params;
        const row = store.task_invites.find((i) => i.id === Number(id));
        if (!row) return { rows: [], rowCount: 0 };
        row.expires_at = expiresAt;
        row.created_at = ts;
        return { rows: [{ ...row }], rowCount: 1 };
      }
      if (upper.includes("SET STATUS = 'REVOKED'")) {
        const [taskId] = params;
        let count = 0;
        const types = upper.includes("'JOIN_REQUEST'") ? ["share_link", "join_request"] : ["share_link"];
        for (const inv of store.task_invites) {
          if (inv.task_id === Number(taskId) && types.includes(inv.invite_type) && inv.status === "pending") {
            inv.status = "revoked";
            inv.responded_at = ts;
            count++;
          }
        }
        return { rows: [], rowCount: count };
      }
      if (upper.includes("SET STATUS = $1, RESPONDED_AT = NOW()")) {
        const [status, id] = params;
        const inv = store.task_invites.find((i) => i.id === Number(id));
        if (!inv) return { rows: [], rowCount: 0 };
        inv.status = status;
        inv.responded_at = ts;
        return { rows: [{ ...inv }], rowCount: 1 };
      }
    }
    if (upper.includes("COUNT(*)")) {
      const [taskId] = params;
      const count = store.task_invites.filter(
        (i) =>
          i.task_id === Number(taskId) &&
          (i.invite_type === "email_invite" || i.invite_type === "join_request") &&
          i.status === "pending" &&
          toTs(i.expires_at) > Date.now()
      ).length;
      return { rows: [{ count }], rowCount: 1 };
    }
    if (upper.includes("WHERE TI.TOKEN_HASH = $1")) {
      const [tokenHash] = params;
      const inv = store.task_invites.find(
        (i) =>
          i.token_hash === tokenHash &&
          i.invite_type === "share_link" &&
          i.status === "pending" &&
          toTs(i.expires_at) > Date.now()
      );
      if (!inv) return { rows: [], rowCount: 0 };
      const t = store.tasks.find((task) => task.id === inv.task_id && !task.deleted_at);
      if (!t) return { rows: [], rowCount: 0 };
      const ownerU = mockUsers.find((u) => u.id === t.user_id);
      return {
        rows: [
          {
            invite_id: inv.id,
            task_id: t.id,
            expires_at: inv.expires_at,
            task_title: t.judul,
            owner_id: t.user_id,
            owner_name: ownerU?.name || "Pemilik Tugas",
            owner_image: ownerU?.image || null,
          },
        ],
        rowCount: 1,
      };
    }
    if (upper.includes("FOR UPDATE OF TI")) {
      const [id] = params;
      const inv = store.task_invites.find((i) => i.id === Number(id));
      if (!inv) return { rows: [], rowCount: 0 };
      const t = store.tasks.find((task) => task.id === inv.task_id && !task.deleted_at);
      if (!t) return { rows: [], rowCount: 0 };
      return {
        rows: [
          {
            ...inv,
            owner_id: t.user_id,
            collab_channel_key: t.collab_channel_key || null,
          },
        ],
        rowCount: 1,
      };
    }
    if (upper.includes("LOWER(TI.INVITE_EMAIL) = LOWER($1)")) {
      const email = String(params[0] || "").toLowerCase();
      const rows = store.task_invites
        .filter(
          (i) =>
            i.invite_type === "email_invite" &&
            String(i.invite_email || "").toLowerCase() === email &&
            i.status === "pending" &&
            toTs(i.expires_at) > Date.now()
        )
        .map((i) => {
          const t = store.tasks.find((task) => task.id === i.task_id && !task.deleted_at);
          if (!t) return null;
          const u = mockUsers.find((item) => item.id === t.user_id);
          return {
            ...i,
            task_title: t.judul,
            actor_name: u?.name || "Pemilik Tugas",
            actor_email: u?.email || "",
            actor_image: u?.image || null,
            actor_verified: Boolean(u?.emailVerified),
          };
        })
        .filter(Boolean);
      return { rows, rowCount: rows.length };
    }
    if (upper.includes("TI.INVITE_TYPE = 'JOIN_REQUEST'") && upper.includes("T.USER_ID = $1")) {
      const ownerId = params[0];
      const rows = store.task_invites
        .filter((i) => i.invite_type === "join_request" && i.status === "pending" && toTs(i.expires_at) > Date.now())
        .map((i) => {
          const t = store.tasks.find((task) => task.id === i.task_id && !task.deleted_at && task.user_id === ownerId);
          if (!t) return null;
          const u = mockUsers.find((item) => item.id === i.requester_user_id);
          return {
            ...i,
            task_title: t.judul,
            actor_name: u?.name || "Pengguna",
            actor_email: u?.email || "",
            actor_image: u?.image || null,
            actor_verified: Boolean(u?.emailVerified),
          };
        })
        .filter(Boolean);
      return { rows, rowCount: rows.length };
    }
    // Generic per-task lookups in getTaskCollaborationDetails & upsertEmailInvite/upsertJoinRequest
    const taskId = Number(params[0]);
    let rows = store.task_invites.filter(
      (i) => i.task_id === taskId && i.status === "pending" && toTs(i.expires_at) > Date.now()
    );
    if (upper.includes("LOWER(INVITE_EMAIL) = LOWER($2)")) {
      const targetEmail = String(params[1] || "").toLowerCase();
      rows = rows.filter((i) => String(i.invite_email || "").toLowerCase() === targetEmail);
    }
    if (upper.includes("REQUESTER_USER_ID = $2")) {
      const targetReq = params[1];
      rows = rows.filter((i) => i.requester_user_id === targetReq);
    }
    if (upper.includes("INVITE_TYPE = 'EMAIL_INVITE'")) {
      rows = rows.filter((i) => i.invite_type === "email_invite");
    } else if (upper.includes("INVITE_TYPE = 'SHARE_LINK'")) {
      rows = rows.filter((i) => i.invite_type === "share_link");
    } else if (upper.includes("INVITE_TYPE = 'JOIN_REQUEST'")) {
      rows = rows
        .filter((i) => i.invite_type === "join_request")
        .map((i) => {
          const t = store.tasks.find((task) => task.id === i.task_id && !task.deleted_at);
          const u = mockUsers.find((item) => item.id === i.requester_user_id);
          return {
            ...i,
            task_title: t?.judul || "Tugas",
            actor_name: u?.name || "Pengguna",
            actor_email: u?.email || "",
            actor_image: u?.image || null,
            actor_verified: Boolean(u?.emailVerified),
          };
        });
    }
    return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
  }

  // ---------------------------------------------------------------------------
  // public.push_subscriptions & public.notifications
  // ---------------------------------------------------------------------------
  if (upper.includes("PUBLIC.PUSH_SUBSCRIPTIONS")) {
    if (upper.startsWith("INSERT INTO PUBLIC.PUSH_SUBSCRIPTIONS")) {
      const [user_id, endpoint, p256dh, auth] = params;
      const existing = store.push_subscriptions.find((s) => s.endpoint === endpoint);
      if (existing) {
        existing.user_id = user_id;
        existing.p256dh = p256dh;
        existing.auth = auth;
        existing.created_at = nowIso();
        return { rows: [{ ...existing }], rowCount: 1 };
      }
      const row = {
        id: store.nextId.push_subscriptions++,
        user_id,
        endpoint,
        p256dh,
        auth,
        created_at: nowIso(),
      };
      store.push_subscriptions.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (upper.startsWith("DELETE FROM PUBLIC.PUSH_SUBSCRIPTIONS")) {
      if (params.length === 2) {
        const [userId, endpoint] = params;
        store.push_subscriptions = store.push_subscriptions.filter(
          (s) => !(s.user_id === userId && s.endpoint === endpoint)
        );
      } else {
        const [id] = params;
        store.push_subscriptions = store.push_subscriptions.filter((s) => s.id !== Number(id));
      }
      return { rows: [], rowCount: 1 };
    }
    if (upper.includes("WHERE USER_ID = $1")) {
      const [userId] = params;
      const rows = store.push_subscriptions.filter((s) => s.user_id === userId);
      return { rows: rows.map((r) => ({ ...r })), rowCount: rows.length };
    }
    return { rows: [], rowCount: 0 };
  }

  if (upper.includes("PUBLIC.NOTIFICATIONS")) {
    if (upper.startsWith("INSERT INTO PUBLIC.NOTIFICATIONS")) {
      const row = {
        id: store.nextId.notifications++,
        user_id: params[0],
        task_id: params.length >= 5 ? params[1] : null,
        tipe: params.length >= 5 ? params[2] : "reengagement",
        judul: params.length >= 5 ? params[3] : params[1],
        pesan: params.length >= 5 ? params[4] : params[2],
        dibaca: false,
        dibuat_pada: nowIso(),
      };
      store.notifications.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  }

  return { rows: [], rowCount: 0 };
}

export function getMockPool() {
  if (!globalThis._mockPgPool) {
    console.warn("[DB] DATABASE_URL not configured (or still placeholder) — using emergency in-memory mock database");
    globalThis._mockPgPool = {
      query: mockQuery,
      connect: async () => ({
        query: mockQuery,
        release: () => {},
      }),
      on: () => {},
      end: async () => {},
    };
  }
  return globalThis._mockPgPool;
}
