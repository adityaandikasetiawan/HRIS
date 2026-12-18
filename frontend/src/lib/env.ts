export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  useMockApi:
    import.meta.env.MODE !== 'test' &&
    (import.meta.env.VITE_USE_MOCK_API ?? 'true') !== 'false',
} as const;
