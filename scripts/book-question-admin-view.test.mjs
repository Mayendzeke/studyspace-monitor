import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/20261210171540_studyspace_book_question_admin_view.sql", "utf8");

test("private answer keys are returned only through the MFA-gated admin RPC", () => {
  assert.match(sql, /public\.is_studyspace_admin\(\)/);
  assert.match(sql, /private\.studyspace_book_question_answer_keys/);
  assert.match(sql, /revoke all on function public\.get_studyspace_book_questions_admin\(uuid\) from public, anon/);
  assert.match(sql, /grant execute on function public\.get_studyspace_book_questions_admin\(uuid\) to authenticated/);
});
