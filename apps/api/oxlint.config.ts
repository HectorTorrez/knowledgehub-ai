import config from '@knowledgehub/oxlint-config/nest';
import { defineConfig, type OxlintConfig } from 'oxlint';

const apiConfig: OxlintConfig = defineConfig({
  ...config,
  ignorePatterns: [...(config.ignorePatterns ?? []), 'src/generated/**'],
});

export default apiConfig;
