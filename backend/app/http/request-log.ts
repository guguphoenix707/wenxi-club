export function logRequestFailure(source: string, requestId: string, error: unknown) {
  console.error(JSON.stringify({ event: 'request_failed', source, requestId,
    error: error instanceof Error ? error.name : 'UnknownError',
    message: error instanceof Error ? error.message : 'unknown',
  }));
}
