import { CONNECTOR_TYPE } from "@/lib/shopify/constants";
import { deleteConnector, readConnector, upsertConnector } from "@/lib/shopify/db";

export type TokenPayload = {
  shop: string;
  access_token: string;
  expires_at?: number;
  refresh_token?: string;
  refresh_token_expires_at?: number;
  scopes?: string[];
  source?: "oauth" | "manual";
  client_id?: string;
  client_secret?: string;
};

export async function saveToken(userId: string, payload: TokenPayload): Promise<void> {
  await upsertConnector(userId, CONNECTOR_TYPE, payload.shop, payload);
}

export async function getToken(userId: string): Promise<TokenPayload | undefined> {
  return readConnector<TokenPayload>(userId, CONNECTOR_TYPE);
}

export async function deleteToken(userId: string): Promise<void> {
  await deleteConnector(userId, CONNECTOR_TYPE);
}
