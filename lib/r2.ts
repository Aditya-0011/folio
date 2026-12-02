import "server-only";

import { AwsClient } from "aws4fetch";

import { env } from "@/lib/env";

const client = new AwsClient({
  accessKeyId: env.R2_ACCESS_KEY_ID,
  secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  service: "s3",
  region: "auto",
  retries: 1,
});

const endpoint = (
  env.R2_ENDPOINT ?? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
).replace(/\/+$/, "");

export async function getObject(key: string): Promise<string | null> {
  const url = `${endpoint}/${encodeURIComponent(env.R2_BUCKET)}/${key
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
  const response = await client.fetch(url, {
    method: "GET",
    signal: AbortSignal.timeout(10_000),
  });

  if (response.status === 404) {
    await response.text();
    return null;
  }

  if (!response.ok) {
    await response.text();
    throw new Error(`Storage responded with ${response.status}`);
  }

  return response.text();
}
