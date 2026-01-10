const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

type FetchOptions = RequestInit & {
  params?: Record<string, string>;
};

export async function api<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { params, ...fetchOptions } = options;

  let url = `${API_URL}${endpoint}`;
  if (params) {
    const searchParams = new URLSearchParams(params);
    url += `?${searchParams.toString()}`;
  }

  const response = await fetch(url, {
    ...fetchOptions,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...fetchOptions.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'API request failed');
  }

  return data;
}

export const jobs = {
  list: () => api<{ success: boolean; data: any[] }>('/api/jobs'),
  get: (id: string) => api<{ success: boolean; data: any }>(`/api/jobs/${id}`),
  create: (body: { title: string; description: string; interviewPrompt: string }) =>
    api<{ success: boolean; data: any }>('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    api<{ success: boolean }>(`/api/jobs/${id}`, { method: 'DELETE' }),
};

export const interviews = {
  list: () => api<{ success: boolean; data: any[] }>('/api/interviews'),
  get: (id: string) => api<{ success: boolean; data: any }>(`/api/interviews/${id}`),
  create: (jobId: string) =>
    api<{ success: boolean; data: any }>('/api/interviews', {
      method: 'POST',
      body: JSON.stringify({ jobId }),
    }),
  update: (id: string, body: any) =>
    api<{ success: boolean; data: any }>(`/api/interviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  complete: (id: string, body: { transcript: any[]; videoUrl?: string }) =>
    api<{ success: boolean; data: any }>(`/api/interviews/${id}/complete`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export const realtime = {
  createSession: (interviewId: string) =>
    api<{ success: boolean; data: { clientSecret: { value: string; expiresAt: number }; sessionConfig: any } }>(
      '/api/realtime/session',
      {
        method: 'POST',
        body: JSON.stringify({ interviewId }),
      }
    ),
};

export const upload = {
  getPresignedUrl: (contentType: string, interviewId: string) =>
    api<{ success: boolean; data: { uploadUrl: string; fileUrl: string; key: string } }>(
      '/api/upload/presign',
      {
        method: 'POST',
        body: JSON.stringify({ contentType, interviewId }),
      }
    ),
};

export const evaluations = {
  get: (interviewId: string) =>
    api<{ success: boolean; data: { evaluation: any; interview: any } }>(
      `/api/evaluations/${interviewId}`
    ),
};

export const recordings = {
  list: () =>
    api<{ success: boolean; recordings: any[] }>('/api/recordings'),
};
