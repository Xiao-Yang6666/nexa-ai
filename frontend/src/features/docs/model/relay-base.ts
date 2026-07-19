const DEFAULT_API_BASE = 'http://localhost:8080';

function withoutTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

const configuredRelayBase = process.env.NEXT_PUBLIC_RELAY_BASE?.trim();
const configuredApiBase = process.env.NEXT_PUBLIC_API_BASE?.trim();
const apiBase = withoutTrailingSlash(configuredApiBase || DEFAULT_API_BASE);

/** Public relay base used by rendered documentation examples. */
export const RELAY_BASE = configuredRelayBase
  ? withoutTrailingSlash(configuredRelayBase)
  : apiBase.endsWith('/v1')
    ? apiBase
    : `${apiBase}/v1`;
