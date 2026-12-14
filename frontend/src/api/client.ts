export async function checkHealth(signal: AbortSignal): Promise<boolean> {
  const response = await fetch('/api/health', { signal })
  if (!response.ok) {
    return false
  }

  const data: { status?: unknown } | null = await response.json()
  return data?.status === 'ok'
}
