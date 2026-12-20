// API proxy route — forwards requests to /api/local/* (DATA_MODE=local) or Rails /api/v1/* (DATA_MODE=api)
// Supports JSON, multipart/form-data uploads, binary audio/image responses, HTTP Range seeking, and file downloads.
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const RAILS_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

const FORWARD_REQUEST_HEADERS = [
  'content-type',
  'accept',
  'range',
  'if-range',
  'if-none-match',
  'if-modified-since',
];

const FORWARD_RESPONSE_HEADERS = [
  'content-type',
  'content-disposition',
  'content-length',
  'content-range',
  'accept-ranges',
  'cache-control',
  'etag',
  'last-modified',
];

function buildForwardRequestHeaders(req: NextRequest, token?: string): Headers {
  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const val = req.headers.get(name);
    if (val) headers.set(name, val);
  }
  if (!headers.has('content-type') && req.method !== 'GET' && req.method !== 'HEAD') {
    headers.set('content-type', 'application/json');
  }
  if (token) {
    headers.set('authorization', `Bearer ${token}`);
  }
  return headers;
}

async function buildProxyResponse(res: Response): Promise<NextResponse> {
  const headers = new Headers();
  for (const name of FORWARD_RESPONSE_HEADERS) {
    const val = res.headers.get(name);
    if (val) headers.set(name, val);
  }

  // 204 No Content and 304 Not Modified must not include a body
  if (res.status === 204 || res.status === 304) {
    return new NextResponse(null, { status: res.status, headers });
  }

  const buffer = await res.arrayBuffer();
  if (!headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }

  return new NextResponse(buffer, {
    status: res.status,
    headers,
  });
}

async function proxyRequest(req: NextRequest, params: { path: string[] }) {
  const pathStr = params.path.join('/');
  const search = req.nextUrl.search;

  let body: ArrayBuffer | undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const raw = await req.arrayBuffer();
    if (raw.byteLength > 0) {
      body = raw;
    }
  }

  // --- LOCAL MODE: internal forward to /api/local/ ---
  if (process.env.DATA_MODE === 'local') {
    const localUrl = new URL(`/api/local/${pathStr}${search}`, req.url);
    const headers = buildForwardRequestHeaders(req);

    const res = await fetch(localUrl.toString(), {
      method: req.method,
      headers,
      body,
    });

    return buildProxyResponse(res);
  }

  // --- API MODE: forward to Rails ---
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  const url = `${RAILS_BASE}/api/v1/${pathStr}${search}`;
  const headers = buildForwardRequestHeaders(req, token);

  const res = await fetch(url, {
    method: req.method,
    headers,
    body,
  });

  return buildProxyResponse(res);
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, await params);
}

export async function HEAD(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, await params);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, await params);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, await params);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, await params);
}
