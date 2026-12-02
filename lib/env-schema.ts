import * as v from "valibot";

const required = (name: string) =>
  v.pipe(v.string(), v.minLength(1, `${name} is required`));

const optionalUrl = v.pipe(
  v.optional(v.string()),
  v.transform((value) => (value === "" ? undefined : value)),
  v.optional(v.pipe(v.string(), v.url(), v.regex(/^https?:\/\//i))),
);

const httpUrl = v.pipe(v.string(), v.url(), v.regex(/^https?:\/\//i));

const baseUrl = v.pipe(
  httpUrl,
  v.transform((value) => value.replace(/\/+$/, "")),
);

export const envSchema = v.object({
  R2_ACCOUNT_ID: required("R2_ACCOUNT_ID"),
  R2_ACCESS_KEY_ID: required("R2_ACCESS_KEY_ID"),
  R2_SECRET_ACCESS_KEY: required("R2_SECRET_ACCESS_KEY"),
  R2_BUCKET: required("R2_BUCKET"),
  R2_ENDPOINT: optionalUrl,
  FOLIO_PUBLIC_URL: baseUrl,
  HOME_URL: httpUrl,
  FOLIO_REVALIDATE_SECRET: v.pipe(
    v.string(),
    v.minLength(32, "FOLIO_REVALIDATE_SECRET must be at least 32 characters"),
  ),
});

export type Env = v.InferOutput<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = v.safeParse(envSchema, source);

  if (!parsed.success) {
    const keys = [
      ...new Set(parsed.issues.map((issue) => String(issue.path?.[0]?.key))),
    ];
    throw new Error(`Invalid environment variables: ${keys.join(", ")}`);
  }

  return parsed.output;
}
