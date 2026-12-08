import { NextRequest, NextResponse } from "next/server";
import {
  querySnowflake, querySnowflakeWithBinds, toIsoDateTime,
} from "@/lib/snowflake";

// ─── SOP and template API ─────────────────────────────────────────────────────
//
// Backs /settings (SOP + insight templates, with version history).

// SQL is written against SFGUIDE_SUPPLIER_NEGOTIATION.* literally; querySnowflake pipes every
// statement through remapNamespace to rewrite the prefix for the target account.
// Do not build the FQN from env vars here.

// ─── Helpers ──────────────────────────────────────────────────────────────────

function num(v: unknown): number {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

function str(v: unknown): string | null {
  return v === null || v === undefined ? null : String(v);
}

/** Who is making the change, for the audit trail.
 *
 *  In App Runtime the caller's identity arrives as a header; locally it does
 *  not, so this falls back to a marker rather than pretending to know. Recording
 *  "unknown" honestly is more useful in an audit table than recording a
 *  hardcoded name that is wrong. */
function actor(request: NextRequest): string {
  return (
    request.headers.get("sf-context-current-user") ??
    request.headers.get("x-snowflake-user") ??
    "app-user"
  );
}

// ─── GET ──────────────────────────────────────────────────────────────────────

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const segments = path.map(decodeURIComponent);

  // Ordered longest-match-first. Without the try/catch a failing query returns
  // Next's HTML 500 page and the client's r.json() throws, which surfaces as an
  // endless spinner instead of the actual Snowflake error.
  try {
    if (segments[0] === "templates" && segments[2] === "history" && segments.length === 3) {
      return NextResponse.json(await handleTemplateHistory(segments[1]));
    }
    if (segments[0] === "templates" && segments.length === 2) {
      return NextResponse.json(await handleTemplate(segments[1]));
    }
    if (segments[0] === "templates" && segments.length === 1) {
      return NextResponse.json(await handleTemplates());
    }
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[assessment] GET /${segments.join("/")} failed: ${message}`);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── POST ─────────────────────────────────────────────────────────────────────

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const segments = path.map(decodeURIComponent);

  try {
    if (segments[0] === "templates" && segments.length === 1) {
      return await handleSaveTemplate(request);
    }
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[assessment] POST /${segments.join("/")} failed: ${message}`);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── DELETE ───────────────────────────────────────────────────────────────────

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const segments = path.map(decodeURIComponent);

  try {
    if (segments[0] === "templates" && segments.length === 2) {
      // The current row only. ASSESSMENT_TEMPLATE_HISTORY is deliberately left
      // intact: it is an audit trail, and deleting a template should not erase
      // the record that it once existed and what it said. SAVE_ASSESSMENT_TEMPLATE
      // reads the version counter from history, so recreating the same name later
      // continues numbering instead of colliding at version 1.
      await querySnowflakeWithBinds(
        `DELETE FROM SFGUIDE_SUPPLIER_NEGOTIATION.ANALYTICS.ASSESSMENT_TEMPLATE
          WHERE TEMPLATE_NAME = ?`,
        [segments[1]]
      );
      return NextResponse.json({ deleted: segments[1] });
    }
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[assessment] DELETE /${segments.join("/")} failed: ${message}`);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── Templates ────────────────────────────────────────────────────────────────

function mapTemplate(r: Record<string, unknown>) {
  return {
    templateName: String(r.TEMPLATE_NAME),
    description: str(r.DESCRIPTION),
    sopText: str(r.SOP_TEXT) ?? "",
    templateText: str(r.TEMPLATE_TEXT) ?? "",
    scope: String(r.SCOPE),
    isDefault: r.IS_DEFAULT === true || r.IS_DEFAULT === "true",
    version: num(r.VERSION),
    updatedAt: toIsoDateTime(r.UPDATED_AT),
    updatedBy: str(r.UPDATED_BY),
  };
}

async function handleTemplates() {
  // The list view omits the two large text columns: a settings sidebar does not
  // need every SOP body, and sending them all makes the page slow for no gain.
  const rows = await querySnowflake(`
    SELECT TEMPLATE_NAME, DESCRIPTION, SCOPE, IS_DEFAULT, VERSION,
           UPDATED_AT, UPDATED_BY,
           LENGTH(SOP_TEXT)      AS SOP_CHARS,
           LENGTH(TEMPLATE_TEXT) AS TEMPLATE_CHARS,
           REGEXP_COUNT(TEMPLATE_TEXT, '^## ', 1, 'm') AS SECTION_COUNT
    FROM SFGUIDE_SUPPLIER_NEGOTIATION.ANALYTICS.ASSESSMENT_TEMPLATE
    ORDER BY IS_DEFAULT DESC, TEMPLATE_NAME
  `);

  return {
    templates: rows.map((r) => ({
      templateName: String(r.TEMPLATE_NAME),
      description: str(r.DESCRIPTION),
      scope: String(r.SCOPE),
      isDefault: r.IS_DEFAULT === true || r.IS_DEFAULT === "true",
      version: num(r.VERSION),
      updatedAt: toIsoDateTime(r.UPDATED_AT),
      updatedBy: str(r.UPDATED_BY),
      sopChars: num(r.SOP_CHARS),
      templateChars: num(r.TEMPLATE_CHARS),
      sectionCount: num(r.SECTION_COUNT),
    })),
  };
}

async function handleTemplate(name: string) {
  const rows = await querySnowflakeWithBinds(
    `SELECT TEMPLATE_NAME, DESCRIPTION, SOP_TEXT, TEMPLATE_TEXT, SCOPE,
            IS_DEFAULT, VERSION, UPDATED_AT, UPDATED_BY
       FROM SFGUIDE_SUPPLIER_NEGOTIATION.ANALYTICS.ASSESSMENT_TEMPLATE
      WHERE TEMPLATE_NAME = ?`,
    [name]
  );
  if (rows.length === 0) return { error: `Template "${name}" not found` };
  return mapTemplate(rows[0]);
}

async function handleTemplateHistory(name: string) {
  const rows = await querySnowflakeWithBinds(
    `SELECT TEMPLATE_NAME, VERSION, DESCRIPTION, SOP_TEXT, TEMPLATE_TEXT, SCOPE,
            CHANGED_AT, CHANGED_BY, CHANGE_NOTE
       FROM SFGUIDE_SUPPLIER_NEGOTIATION.ANALYTICS.ASSESSMENT_TEMPLATE_HISTORY
      WHERE TEMPLATE_NAME = ?
      ORDER BY VERSION DESC`,
    [name]
  );

  return {
    templateName: name,
    history: rows.map((r) => ({
      version: num(r.VERSION),
      description: str(r.DESCRIPTION),
      sopText: str(r.SOP_TEXT) ?? "",
      templateText: str(r.TEMPLATE_TEXT) ?? "",
      scope: String(r.SCOPE),
      changedAt: toIsoDateTime(r.CHANGED_AT),
      changedBy: str(r.CHANGED_BY),
      changeNote: str(r.CHANGE_NOTE),
    })),
  };
}

async function handleSaveTemplate(request: NextRequest) {
  const body = await request.json();
  const name = String(body.templateName ?? "").trim();
  const templateText = String(body.templateText ?? "").trim();

  if (!name) {
    return NextResponse.json({ error: "templateName is required" }, { status: 400 });
  }
  if (!templateText) {
    return NextResponse.json(
      { error: "templateText is required: it defines the assessment's sections." },
      { status: 400 }
    );
  }

  // Every value bound, never interpolated. SOP text is free-form multi-line
  // prose that routinely contains apostrophes and quotes.
  const rows = await querySnowflakeWithBinds(
    `CALL SFGUIDE_SUPPLIER_NEGOTIATION.ANALYTICS.SAVE_ASSESSMENT_TEMPLATE(?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      body.description ?? null,
      body.sopText ?? "",
      templateText,
      String(body.scope ?? "BOTH").toUpperCase(),
      body.isDefault === true,
      actor(request),
      body.changeNote ?? null,
    ]
  );

  const raw = rows.length > 0 ? rows[0].SAVE_ASSESSMENT_TEMPLATE : null;
  if (!raw) {
    return NextResponse.json({ error: "Save returned no result." }, { status: 502 });
  }
  const result = typeof raw === "string" ? JSON.parse(raw) : raw;

  // The procedure validates and reports failures as {error} rather than throwing.
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json(result);
}

