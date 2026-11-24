/** Backend envelope shared with the AMRIT APIs (same shape MMU-UI consumes). */
export interface ApiResponse<T = unknown> {
  statusCode: number;
  data: T;
  errorMessage?: string;
  status?: string;
}

/** statusCode the AMRIT backend returns (with HTTP 200) when the session is gone. */
export const SESSION_EXPIRED_CODE = 5002;
