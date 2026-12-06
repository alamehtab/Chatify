import { useEffect, useState } from 'react';
import { fetchFile } from '../api/chats';

// Files are protected by the API (Authorization header), so <img src> cannot load them directly.
// We download them as blobs once and cache the object URL.
const cache = new Map();

export function loadBlobUrl(url) {
  if (!cache.has(url)) {
    const promise = fetchFile(url).then((res) => URL.createObjectURL(res.data));
    promise.catch(() => cache.delete(url));
    cache.set(url, promise);
  }
  return cache.get(url);
}

export function useBlobUrl(url) {
  const [state, setState] = useState({ src: null, error: false });

  useEffect(() => {
    let alive = true;
    if (!url) return undefined;
    setState({ src: null, error: false });
    loadBlobUrl(url).then((src) => alive && setState({ src, error: false })).catch(() => alive && setState({ src: null, error: true }));
    return () => { alive = false; };
  }, [url]);

  return state;
}

export async function downloadAttachment(attachment) {
  const src = await loadBlobUrl(attachment.url);
  const a = document.createElement('a');
  a.href = src;
  a.download = attachment.name || 'file';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
