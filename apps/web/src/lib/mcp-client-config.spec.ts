import { describe, expect, it } from 'vitest';
import {
  API_KEY_PLACEHOLDER,
  MCP_CLIENTS,
  buildMcpClientConfig,
} from './mcp-client-config';

const endpoint = 'https://api.example.com/mcp';
const key = 'kh_live_abcdefghijklmnopqrstuvwxyz';

describe('buildMcpClientConfig', () => {
  it.each(MCP_CLIENTS)('embeds the endpoint and key for %s', (client) => {
    const { snippet } = buildMcpClientConfig(client, endpoint, key);
    expect(snippet).toContain(endpoint);
    expect(snippet).toContain(`Bearer ${key}`);
  });

  it.each(MCP_CLIENTS)(
    'uses a placeholder for %s until a key exists',
    (client) => {
      const { snippet } = buildMcpClientConfig(client, endpoint, null);
      expect(snippet).toContain(`Bearer ${API_KEY_PLACEHOLDER}`);
    },
  );

  it('produces valid JSON for file-based clients', () => {
    for (const client of MCP_CLIENTS) {
      const config = buildMcpClientConfig(client, endpoint, key);
      if (config.language === 'json') {
        expect(() => JSON.parse(config.snippet) as unknown).not.toThrow();
      }
    }
  });

  it('uses the VS Code servers schema with an http transport', () => {
    const config = JSON.parse(
      buildMcpClientConfig('vscode', endpoint, key).snippet,
    ) as { servers: Record<string, { type: string; url: string }> };
    expect(config.servers.knowledgehub).toMatchObject({
      type: 'http',
      url: endpoint,
    });
  });

  it('bridges Claude Desktop through mcp-remote with the key in env', () => {
    const config = JSON.parse(
      buildMcpClientConfig('claude-desktop', endpoint, key).snippet,
    ) as {
      mcpServers: Record<
        string,
        { args: string[]; env: Record<string, string> }
      >;
    };
    const server = config.mcpServers.knowledgehub;
    expect(server.args).toContain(endpoint);
    expect(server.args.join(' ')).not.toContain(key);
    expect(server.env.AUTH_HEADER).toBe(`Bearer ${key}`);
  });
});

describe('Codex configuration', () => {
  it('writes a TOML table with the endpoint and authorization header', () => {
    const config = buildMcpClientConfig('codex', endpoint, key);
    expect(config.language).toBe('toml');
    expect(config.snippet).toBe(
      [
        '[mcp_servers.knowledgehub]',
        `url = "${endpoint}"`,
        `http_headers = { Authorization = "Bearer ${key}" }`,
      ].join('\n'),
    );
  });
});
