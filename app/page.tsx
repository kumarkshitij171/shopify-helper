import ConnectionPanel from "@/components/connection-panel";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; auth_error?: string }>;
}) {
  const { auth_error } = await searchParams;
  return <ConnectionPanel authError={auth_error} />;
}
