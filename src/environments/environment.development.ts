import { Environment } from './environment.model';

export const environment: Environment = {
  production: false,
  apiBaseUrl: 'http://localhost:8087/',
  useMockApi: true,
  sessionWarnAfterMs: 27 * 60 * 1000,
  encKey: '',
  viewer: {
    annotations: true,
    measurements: false,
  },
};
