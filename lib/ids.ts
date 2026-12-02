const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const PLACEHOLDER_ID = "00000000-0000-4000-8000-000000000000";

export function isNoteId(value: unknown): value is string {
  return typeof value === "string" && UUID_V4.test(value);
}

export function noteTag(id: string) {
  return `note:${id}`;
}
