import { Capacitor, registerPlugin } from '@capacitor/core';

export interface NativeVideoPlayerPluginInterface {
  registerStreamHeaders(options: {
    streamUrl: string;
    referer: string;
    userAgent?: string;
  }): Promise<void>;
  clearStreamHeaders(): Promise<void>;
  playNative(options: {
    url: string;
    title?: string;
    subtitle?: string;
    referer?: string;
    userAgent?: string;
    startPositionSec?: number;
  }): Promise<{
    positionSec: number;
    durationSec: number;
    completed: boolean;
    error: boolean;
  }>;
}

const NativeVideoPlayer = registerPlugin<NativeVideoPlayerPluginInterface>('NativeVideoPlayer');

export async function registerNativeStreamHeaders(
  streamUrl: string,
  headers?: Record<string, string>
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const referer = headers?.Referer || headers?.referer || '';
  const userAgent = headers?.['User-Agent'] || headers?.['user-agent'];
  if (!streamUrl || !referer) {
    await NativeVideoPlayer.clearStreamHeaders().catch(() => {});
    return;
  }
  await NativeVideoPlayer.registerStreamHeaders({ streamUrl, referer, userAgent }).catch(() => {});
}

export async function clearNativeStreamHeaders(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await NativeVideoPlayer.clearStreamHeaders().catch(() => {});
}

export async function playWithNativeExoPlayer(options: {
  url: string;
  title?: string;
  subtitle?: string;
  headers?: Record<string, string>;
  startPositionSec?: number;
}): Promise<{ positionSec: number; durationSec: number; completed: boolean; error: boolean } | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const referer = options.headers?.Referer || options.headers?.referer || '';
  const userAgent = options.headers?.['User-Agent'] || options.headers?.['user-agent'];
  return await NativeVideoPlayer.playNative({
    url: options.url,
    title: options.title,
    subtitle: options.subtitle,
    referer,
    userAgent,
    startPositionSec: options.startPositionSec ?? 0,
  });
}
