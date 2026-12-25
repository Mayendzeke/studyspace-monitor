export const STUDY_PACK_MODEL_INPUT_LIMIT = 40000;

export function createStudyPackModelInput(source) {
  const original = typeof source === "string" ? source : "";
  const normalized = original.trim();
  return {
    text: normalized.slice(0, STUDY_PACK_MODEL_INPUT_LIMIT),
    originalLength: normalized.length,
    truncated: normalized.length > STUDY_PACK_MODEL_INPUT_LIMIT,
  };
}
