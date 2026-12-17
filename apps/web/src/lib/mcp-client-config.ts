export const MCP_CLIENTS = [
  'claude-code',
  'cursor',
  'vscode',
  'claude-desktop',
  'codex',
  'generic',
] as const;

export type McpClient = (typeof MCP_CLIENTS)[number];

export const MCP_SERVER_NAME = 'knowledgehub';
export const API_KEY_PLACEHOLDER = '<YOUR_API_KEY>';

export interface McpClientConfig {
  snippet: string;
  location: string | null;
  language: 'shell' | 'json' | 'toml';
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function buildMcpClientConfig(
  client: McpClient,
  endpoint: string,
  apiKey: string | null,
): McpClientConfig {
  const authorization = `Bearer ${apiKey ?? API_KEY_PLACEHOLDER}`;

  switch (client) {
    case 'claude-code':
      return {
        language: 'shell',
        location: 'terminal',
        snippet: `claude mcp add --transport http ${MCP_SERVER_NAME} ${endpoint} --header "Authorization: ${authorization}"`,
      };
    case 'cursor':
      return {
        language: 'json',
        location: '~/.cursor/mcp.json',
        snippet: json({
          mcpServers: {
            [MCP_SERVER_NAME]: {
              url: endpoint,
              headers: { Authorization: authorization },
            },
          },
        }),
      };
    case 'vscode':
      return {
        language: 'json',
        location: '.vscode/mcp.json',
        snippet: json({
          servers: {
            [MCP_SERVER_NAME]: {
              type: 'http',
              url: endpoint,
              headers: { Authorization: authorization },
            },
          },
        }),
      };
    case 'claude-desktop':
      return {
        language: 'json',
        location: 'claude_desktop_config.json',
        snippet: json({
          mcpServers: {
            [MCP_SERVER_NAME]: {
              command: 'npx',
              args: [
                '-y',
                'mcp-remote',
                endpoint,
                '--header',
                'Authorization:${AUTH_HEADER}',
              ],
              env: { AUTH_HEADER: authorization },
            },
          },
        }),
      };
    case 'codex':
      return {
        language: 'toml',
        location: '~/.codex/config.toml',
        snippet: [
          `[mcp_servers.${MCP_SERVER_NAME}]`,
          `url = ${JSON.stringify(endpoint)}`,
          `http_headers = { Authorization = ${JSON.stringify(authorization)} }`,
        ].join('\n'),
      };
    case 'generic':
      return {
        language: 'json',
        location: null,
        snippet: json({
          mcpServers: {
            [MCP_SERVER_NAME]: {
              type: 'http',
              url: endpoint,
              headers: { Authorization: authorization },
            },
          },
        }),
      };
  }
}
