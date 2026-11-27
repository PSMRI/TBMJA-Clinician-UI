export interface Environment {
  production: boolean;
  /** Base URL of the doctors/radiology backend (must end with '/'). */
  apiBaseUrl: string;
  /** Serve responses from the in-browser mock backend instead of real HTTP. */
  useMockApi: boolean;
  /** Idle time (ms) after which the "session about to expire" prompt shows. */
  sessionWarnAfterMs: number;
  /** Viewer feature flags - flip on as each capability is productised. */
  /** Key used by Common-UI's SessionStorageService (ng-cryptostore) to encrypt stored values. */
  encKey: string;
  viewer: {
    /** Box / oval / arrow marks with comments on the X-ray. */
    annotations: boolean;
    /** Length / angle tools. Off: pixel spacing isn't calibrated, so mm values could mislead. */
    measurements: boolean;
  };
}
