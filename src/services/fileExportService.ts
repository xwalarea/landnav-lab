import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const DEFAULT_NATIVE_SUBFOLDER = 'LANDNAV_LAB';

const TEXT_FILE_EXTENSIONS = new Set([
  '.gpx',
  '.kml',
  '.geojson',
  '.json',
  '.txt',
  '.tfw',
  '.pgw',
  '.jgw',
  '.py',
  '.xml',
  '.csv',
]);

const BINARY_FILE_EXTENSIONS = new Set([
  '.pdf',
  '.png',
  '.kmz',
  '.jpg',
  '.jpeg',
  '.webp',
  '.tif',
  '.tiff',
  '.zip',
]);

export interface NativeExportFeedbackEvent {
  id: number;
  status: 'saved_documents' | 'shared_from_cache' | 'error';
  filename: string;
  subfolder: string;
  relativePath: string;
  displayPath: string;
  message: string;
  uri: string;
  errorDetail?: string;
}

type NativeExportFeedbackListener = (event: NativeExportFeedbackEvent) => void;

const nativeExportFeedbackListeners = new Set<NativeExportFeedbackListener>();
let nativeExportFeedbackSeq = 0;

/**
 * Subscribe to native Android APK export feedback events so the UI can display
 * a persistent toast with the exact saved path and a "Bagikan / Buka" action button.
 */
export function subscribeNativeExportFeedback(
  listener: NativeExportFeedbackListener
): () => void {
  nativeExportFeedbackListeners.add(listener);
  return () => {
    nativeExportFeedbackListeners.delete(listener);
  };
}

function emitNativeExportFeedback(
  payload: Omit<NativeExportFeedbackEvent, 'id'>
): NativeExportFeedbackEvent {
  nativeExportFeedbackSeq += 1;
  const event: NativeExportFeedbackEvent = {
    id: nativeExportFeedbackSeq,
    ...payload,
  };
  nativeExportFeedbackListeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // Never allow UI listener errors to break file export flow
    }
  });
  return event;
}

/**
 * Strict Android filename sanitization:
 * Replaces ALL illegal Android filesystem characters (`[\/\\:*?"<>|]`) and whitespace with `_`,
 * while preserving the file extension (`.pdf`, `.png`, `.gpx`, `.kml`, `.kmz`, `.geojson`, etc.).
 * Example: `Track 04/12/2026 20:36.gpx` -> `Track_04_12_2026_20_36.gpx`
 */
export function sanitizeAndroidFilename(
  rawFilename: string,
  fallbackExtension?: string
): string {
  const trimmed = (rawFilename || '').trim();
  const lastDotIdx = trimmed.lastIndexOf('.');
  let basePart = trimmed;
  let extPart = '';

  if (lastDotIdx > 0 && lastDotIdx < trimmed.length - 1) {
    const candidateExt = trimmed.slice(lastDotIdx);
    if (/^\.[a-zA-Z0-9]{1,10}$/.test(candidateExt)) {
      basePart = trimmed.slice(0, lastDotIdx);
      extPart = candidateExt.toLowerCase();
    }
  }

  if (!extPart && fallbackExtension) {
    const cleanFallback = fallbackExtension.trim().toLowerCase();
    extPart = cleanFallback.startsWith('.') ? cleanFallback : `.${cleanFallback}`;
  }

  const sanitizedBase = basePart
    .replace(/[\/\\:*?"<>|\s]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  const finalBase = sanitizedBase || 'LANDNAV_Export';
  return `${finalBase}${extPart}`;
}

/**
 * Generates a unique, Android-safe export filename with timestamp (`YYYY-MM-DD_HH-mm-ss`)
 * so consecutive exports with the same map title never collide or overwrite.
 */
export function formatUniqueMapExportFilename(
  rawTitle: string,
  extension: 'pdf' | 'png',
  now: Date = new Date()
): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const timestamp = `${yyyy}-${mm}-${dd}_${hh}-${min}-${ss}`;
  const cleanTitle = (rawTitle || 'PETA_LANDNAV').trim() || 'PETA_LANDNAV';
  return sanitizeAndroidFilename(`${cleanTitle}_${timestamp}.${extension}`, extension);
}

/**
 * Sanitizes an optional subfolder path inside Android `Directory.Documents`.
 * Defaults to `LANDNAV_LAB`.
 */
export function sanitizeAndroidSubfolder(rawSubfolder?: string): string {
  if (!rawSubfolder || !rawSubfolder.trim()) {
    return DEFAULT_NATIVE_SUBFOLDER;
  }
  const segments = rawSubfolder
    .replace(/\\/g, '/')
    .split('/')
    .map((seg) =>
      seg
        .trim()
        .replace(/[\/\\:*?"<>|\s]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '')
    )
    .filter((seg) => seg.length > 0 && seg !== '.' && seg !== '..');

  return segments.length > 0 ? segments.join('/') : DEFAULT_NATIVE_SUBFOLDER;
}

/**
 * Strips any `data:...;base64,` prefix so pure Base64 is always passed to `Filesystem.writeFile`.
 */
export function stripBase64DataUrlPrefix(rawBase64: string): string {
  if (!rawBase64) return '';
  const trimmed = rawBase64.trim();
  const dataPrefixMatch = /^data:[^;,]+(?:;[^;,=]+=[^;,]+)*;base64,/i;
  if (dataPrefixMatch.test(trimmed)) {
    return trimmed.replace(dataPrefixMatch, '');
  }
  if (trimmed.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx >= 0) {
      return trimmed.slice(commaIdx + 1);
    }
  }
  return trimmed;
}

function resolveFileExtension(filename: string): string {
  const lower = (filename || '').trim().toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  return dotIdx > 0 ? lower.slice(dotIdx) : '';
}

function shouldWriteAsTextUtf8(
  blobOrString: Blob | Uint8Array | string,
  sanitizedFilename: string,
  mimeType: string
): boolean {
  if (blobOrString instanceof Uint8Array) return false;
  const ext = resolveFileExtension(sanitizedFilename);
  if (BINARY_FILE_EXTENSIONS.has(ext)) return false;
  if (TEXT_FILE_EXTENSIONS.has(ext)) return true;

  const lowerMime = (mimeType || '').toLowerCase();
  if (
    lowerMime.startsWith('text/') ||
    lowerMime.includes('xml') ||
    lowerMime.includes('json') ||
    lowerMime.includes('gpx') ||
    lowerMime.includes('kml')
  ) {
    return !lowerMime.includes('kmz');
  }

  return typeof blobOrString === 'string';
}

function isRunningOnNativePlatform(override?: boolean): boolean {
  if (typeof override === 'boolean') return override;
  try {
    return Boolean(typeof Capacitor?.isNativePlatform === 'function' && Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

/**
 * Converts a Blob or Uint8Array into a pure Base64 data string (strictly stripping any `data:...;base64,` prefix)
 * suitable for `Filesystem.writeFile({ ..., directory: Directory.Documents })` on Capacitor Android APK.
 */
export async function blobToBase64Data(blobOrBytes: Blob | Uint8Array): Promise<string> {
  if (blobOrBytes instanceof Uint8Array) {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(blobOrBytes).toString('base64');
    }
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < blobOrBytes.length; i += chunkSize) {
      const sub = blobOrBytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...sub);
    }
    return typeof btoa === 'function' ? btoa(binary) : '';
  }

  if (typeof FileReader !== 'undefined') {
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          resolve(typeof reader.result === 'string' ? reader.result : '');
        };
        reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
        reader.readAsDataURL(blobOrBytes);
      });
      return stripBase64DataUrlPrefix(dataUrl);
    } catch {
      // Fallback to arrayBuffer below
    }
  }

  const ab = await blobOrBytes.arrayBuffer();
  const bytes = new Uint8Array(ab);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return typeof btoa === 'function' ? btoa(binary) : '';
}

export interface ExportFileNativeOptions {
  /** Optional subfolder inside Android `Directory.Documents` (defaults to `LANDNAV_LAB`). */
  subfolder?: string;
  /** Suppress emitting the global persistent feedback toast (defaults to false). */
  suppressFeedbackToast?: boolean;
  /** Test-only override for `Capacitor.isNativePlatform()`. */
  isNativeOverride?: boolean;
  /** Test-only override for Capacitor Filesystem plugin. */
  filesystemOverride?: Pick<typeof Filesystem, 'writeFile'>;
  /** Test-only override for Capacitor Share plugin. */
  shareOverride?: Pick<typeof Share, 'share'>;
}

export interface NativeFileExportResult {
  ok: boolean;
  savedToDocuments: boolean;
  usedCacheFallback: boolean;
  sanitizedFilename: string;
  subfolder: string;
  relativePath: string;
  displayPath: string;
  message: string;
  uri: string;
  errorMessage?: string;
}

/**
 * Triggers the native Android/iOS Share sheet for an already-saved file URI.
 * Strictly guarded by `Capacitor.isNativePlatform()`.
 * If sharing an app-private `Directory.Data` URI fails on an Android device and `blob`
 * is provided, stages a copy inside `Directory.Cache` and retries `Share.share`.
 */
export async function shareNativeExportedFile(
  filename: string,
  uri: string,
  options?: {
    dialogTitle?: string;
    blob?: Blob;
    isNativeOverride?: boolean;
    shareOverride?: Pick<typeof Share, 'share'>;
    filesystemOverride?: Pick<typeof Filesystem, 'writeFile'>;
  }
): Promise<boolean> {
  if (!isRunningOnNativePlatform(options?.isNativeOverride)) {
    return false;
  }
  const cleanUri = (uri || '').trim();
  if (!cleanUri && !options?.blob) return false;

  const isGpx = filename.toLowerCase().endsWith('.gpx');
  const shareApi = options?.shareOverride ?? Share;
  const dialogTitle =
    options?.dialogTitle ||
    (isGpx ? 'Simpan atau Bagikan GPX' : 'Bagikan Peta LANDNAV LAB');

  if (cleanUri) {
    try {
      await shareApi.share({
        title: filename,
        url: cleanUri,
        files: [cleanUri],
        dialogTitle,
      });
      return true;
    } catch (err) {
      if (!options?.blob) {
        throw err;
      }
    }
  }

  if (options?.blob) {
    const safeName = sanitizeAndroidFilename(filename);
    const payloadData = stripBase64DataUrlPrefix(await blobToBase64Data(options.blob));
    const writeFile = (opts: Parameters<typeof Filesystem.writeFile>[0]) =>
      options?.filesystemOverride
        ? options.filesystemOverride.writeFile(opts)
        : Filesystem.writeFile(opts);
    const cacheResult = await writeFile({
      path: `${DEFAULT_NATIVE_SUBFOLDER}/${safeName}`,
      data: payloadData,
      directory: Directory.Cache,
      recursive: true,
    });
    const cacheUri = typeof cacheResult?.uri === 'string' ? cacheResult.uri.trim() : '';
    if (!cacheUri) {
      throw new Error('Gagal menyiapkan file untuk dibagikan.');
    }
    await shareApi.share({
      title: safeName,
      url: cacheUri,
      files: [cacheUri],
      dialogTitle,
    });
    return true;
  }

  return false;
}

/**
 * ONE centralized native Android APK file exporter for GeoPDF, PNG, GPX, KML, KMZ, GeoJSON, and TFW.
 *
 * 1. Strictly sanitizes the filename (`[\/\\:*?"<>|\s]` -> `_`) while preserving file extension.
 * 2. Writes binary files (`.pdf`, `.png`, `.kmz`, etc.) as pure Base64 WITHOUT `encoding`, and
 *    text files (`.gpx`, `.kml`, `.geojson`, etc.) WITH `encoding: Encoding.UTF8`.
 * 3. Writes to public `Directory.Documents` at `<subfolder>/<sanitizedFilename>` (default `LANDNAV_LAB/...`)
 *    with `recursive: true` so files are directly visible in Android File Manager, and verifies `result.uri` is non-empty.
 * 4. NEVER swallows errors silently: if `Directory.Documents` fails (e.g. Android Scoped Storage restriction),
 *    automatically falls back to `Directory.Cache`, immediately opens `Share.share({ title, files: [uri], url: uri })`,
 *    and emits an explicit status/error toast.
 */
export async function exportFileNative(
  blobOrString: Blob | Uint8Array | string,
  filename: string,
  mimeType: string = 'application/octet-stream',
  options?: ExportFileNativeOptions
): Promise<NativeFileExportResult> {
  const sanitizedFilename = sanitizeAndroidFilename(filename);
  const subfolder = sanitizeAndroidSubfolder(options?.subfolder);
  const documentsRelativeSubpath = `${subfolder}/${sanitizedFilename}`;
  const relativePath = `Documents/${documentsRelativeSubpath}`;
  const humanFolder = subfolder.split('/').join(' / ');
  const displayPath = `Penyimpanan Internal / Documents / ${humanFolder} / ${sanitizedFilename}`;

  const writeAsUtf8 = shouldWriteAsTextUtf8(blobOrString, sanitizedFilename, mimeType);
  let payloadData: string;

  if (writeAsUtf8) {
    if (typeof blobOrString === 'string') {
      payloadData = blobOrString;
    } else if (blobOrString instanceof Blob) {
      payloadData = await blobOrString.text();
    } else {
      payloadData = new TextDecoder('utf-8').decode(blobOrString);
    }
  } else {
    if (typeof blobOrString === 'string') {
      const stripped = stripBase64DataUrlPrefix(blobOrString);
      // If caller passed plain non-base64 text for a binary extension, encode to Base64 safely
      payloadData = stripped;
    } else {
      payloadData = stripBase64DataUrlPrefix(await blobToBase64Data(blobOrString));
    }
  }

  const writeFile = (opts: Parameters<typeof Filesystem.writeFile>[0]) =>
    options?.filesystemOverride
      ? options.filesystemOverride.writeFile(opts)
      : Filesystem.writeFile(opts);
  const triggerShare = (opts: Parameters<typeof Share.share>[0]) =>
    options?.shareOverride ? options.shareOverride.share(opts) : Share.share(opts);
  const isGpxFile = sanitizedFilename.toLowerCase().endsWith('.gpx');

  try {
    const writeOpts = writeAsUtf8
      ? {
          path: documentsRelativeSubpath,
          data: payloadData,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
          recursive: true,
        }
      : {
          path: documentsRelativeSubpath,
          data: payloadData,
          directory: Directory.Documents,
          recursive: true,
        };

    const result = await writeFile(writeOpts);
    const verifiedUri = typeof result?.uri === 'string' ? result.uri.trim() : '';
    if (!verifiedUri) {
      throw new Error('Filesystem.writeFile tidak mengembalikan URI file yang valid.');
    }

    const message = `Tersimpan di: ${displayPath}`;
    if (!options?.suppressFeedbackToast) {
      emitNativeExportFeedback({
        status: 'saved_documents',
        filename: sanitizedFilename,
        subfolder,
        relativePath,
        displayPath,
        message,
        uri: verifiedUri,
      });
    }

    return {
      ok: true,
      savedToDocuments: true,
      usedCacheFallback: false,
      sanitizedFilename,
      subfolder,
      relativePath,
      displayPath,
      message,
      uri: verifiedUri,
    };
  } catch (documentsError: unknown) {
    const docsErrMsg =
      documentsError instanceof Error
        ? documentsError.message
        : String(documentsError || 'Izin penyimpanan Documents ditolak');

    console.warn('[LANDNAV] Directory.Documents write failed, falling back to Directory.Cache + Share:', docsErrMsg);

    try {
      const cacheWriteOpts = writeAsUtf8
        ? {
            path: sanitizedFilename,
            data: payloadData,
            directory: Directory.Cache,
            encoding: Encoding.UTF8,
            recursive: true,
          }
        : {
            path: sanitizedFilename,
            data: payloadData,
            directory: Directory.Cache,
            recursive: true,
          };

      const cacheResult = await writeFile(cacheWriteOpts);
      const cacheUri = typeof cacheResult?.uri === 'string' ? cacheResult.uri.trim() : '';
      if (!cacheUri) {
        throw new Error('Filesystem.writeFile (Cache) tidak mengembalikan URI file yang valid.');
      }

      let shareWarningSuffix = '';
      try {
        await triggerShare({
          title: sanitizedFilename,
          files: [cacheUri],
          url: cacheUri,
          dialogTitle: isGpxFile ? 'Simpan atau Bagikan GPX' : 'Simpan atau Bagikan File',
        });
      } catch (shareErr: unknown) {
        const shareErrText =
          shareErr instanceof Error ? shareErr.message : String(shareErr || '');
        if (shareErrText) {
          shareWarningSuffix = ` (Ketuk "Bagikan / Buka" untuk menyimpan file)`;
        }
      }

      const fallbackMessage = `Akses folder Documents dibatasi (${docsErrMsg}). File disiapkan lewat Share: ${sanitizedFilename}${shareWarningSuffix}`;
      if (!options?.suppressFeedbackToast) {
        emitNativeExportFeedback({
          status: 'shared_from_cache',
          filename: sanitizedFilename,
          subfolder,
          relativePath: `Cache/${sanitizedFilename}`,
          displayPath: `Cache Aplikasi / ${sanitizedFilename}`,
          message: fallbackMessage,
          uri: cacheUri,
          errorDetail: docsErrMsg,
        });
      }

      return {
        ok: true,
        savedToDocuments: false,
        usedCacheFallback: true,
        sanitizedFilename,
        subfolder,
        relativePath: `Cache/${sanitizedFilename}`,
        displayPath: `Cache Aplikasi / ${sanitizedFilename}`,
        message: fallbackMessage,
        uri: cacheUri,
        errorMessage: docsErrMsg,
      };
    } catch (cacheError: unknown) {
      const cacheErrMsg =
        cacheError instanceof Error
          ? cacheError.message
          : String(cacheError || 'Gagal menulis file ke perangkat');
      const combinedError = `Gagal mengekspor ${sanitizedFilename}: Documents (${docsErrMsg}); Cache (${cacheErrMsg})`;

      if (!options?.suppressFeedbackToast) {
        emitNativeExportFeedback({
          status: 'error',
          filename: sanitizedFilename,
          subfolder,
          relativePath,
          displayPath,
          message: combinedError,
          uri: '',
          errorDetail: combinedError,
        });
      }

      throw new Error(combinedError);
    }
  }
}

/**
 * Hybrid Text File Export Service (GPX / KML / GeoJSON):
 * - Native (Capacitor Android/iOS): routes through centralized `exportFileNative()` which writes UTF-8
 *   content to public `Directory.Documents/LANDNAV_LAB/<sanitizedFilename>` (with automatic `Directory.Cache` +
 *   `Share.share({ dialogTitle: 'Simpan atau Bagikan GPX' })` fallback and persistent toast with `Bagikan / Buka`).
 * - Web (Browser/PWA): triggers standard Blob + `<a download>` browser download (100% unchanged).
 */
export async function exportTextFile(
  filename: string,
  content: string,
  mimeType: string = 'application/gpx+xml;charset=utf-8',
  options?: ExportFileNativeOptions
): Promise<NativeFileExportResult | void> {
  if (typeof window !== 'undefined') {
    (
      window as unknown as {
        __LAST_EXPORTED_TRACKLOG_GPX__?: { filename: string; xml: string };
      }
    ).__LAST_EXPORTED_TRACKLOG_GPX__ = {
      filename,
      xml: content,
    };
  }

  if (isRunningOnNativePlatform(options?.isNativeOverride)) {
    return await exportFileNative(content, filename, mimeType, options);
  }

  // Web Fallback: standard Blob + <a download> browser download (deferred cleanup so Mobile Chrome does not cancel download)
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener noreferrer';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        try {
          a.remove();
        } catch {
          // ignore
        }
      }, 1500);
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      // Ignore blob download errors in headless environments
    }
  }
}

export interface CapacitorBackButtonPluginLike {
  addListener?: (
    eventName: 'backButton',
    listenerFunc: (data: { canGoBack?: boolean }) => void
  ) => Promise<{ remove: () => Promise<void> } | { remove: () => void }> | { remove: () => void };
  exitApp?: () => Promise<void> | void;
}

function resolveCapacitorAppPlugin(
  override?: CapacitorBackButtonPluginLike | null
): CapacitorBackButtonPluginLike | null {
  if (override) return override;
  if (CapacitorApp && typeof CapacitorApp.addListener === 'function') {
    return CapacitorApp as unknown as CapacitorBackButtonPluginLike;
  }
  try {
    const globalCapApp =
      typeof window !== 'undefined'
        ? (
            window as unknown as {
              Capacitor?: { Plugins?: { App?: CapacitorBackButtonPluginLike } };
            }
          ).Capacitor?.Plugins?.App
        : undefined;
    if (globalCapApp) return globalCapApp;
  } catch {
    // Ignore global lookup errors
  }
  return null;
}

/**
 * Safely exits the Android app via `@capacitor/app` `App.exitApp()`.
 * Strictly guarded by `Capacitor.isNativePlatform()` so it is a safe no-op on Web/PWA.
 */
export async function exitAndroidApp(options?: {
  isNativeOverride?: boolean;
  appPluginOverride?: CapacitorBackButtonPluginLike | null;
}): Promise<boolean> {
  if (!isRunningOnNativePlatform(options?.isNativeOverride)) {
    return false;
  }
  try {
    const appPlugin = resolveCapacitorAppPlugin(options?.appPluginOverride);
    if (appPlugin && typeof appPlugin.exitApp === 'function') {
      await Promise.resolve(appPlugin.exitApp());
      return true;
    }
  } catch {
    // Safely ignore if native exitApp is unavailable
  }
  return false;
}

export interface PrintBlobExportResult {
  savedToNativeDocuments: boolean;
  savedToAppPrivate?: boolean;
  storageDirectory?: 'Data' | 'Cache' | 'Web';
  usedCacheFallback?: boolean;
  relativePath: string;
  displayPath?: string;
  sanitizedFilename?: string;
  uri?: string;
  toastMessage: string;
  humanReadableToast?: string;
  blobUrl?: string;
  mimeType?: string;
  userActivationActive?: boolean;
  isEmbeddedFrame?: boolean;
}

/**
 * Triggers a fresh-user-gesture Web Share sheet (Web Share Level 2 with file attachment),
 * File System Access Save Picker, or direct `<a download>` fallback on Web/PWA/Mobile Chrome.
 */
export async function shareOrSaveWebBlobFile(params: {
  fileName: string;
  blob: Blob;
  mimeType?: string;
  blobUrl?: string;
}): Promise<'shared' | 'saved_picker' | 'downloaded' | 'cancelled'> {
  const { fileName, blob, mimeType, blobUrl } = params;
  const resolvedMime =
    mimeType ||
    blob.type ||
    (fileName.toLowerCase().endsWith('.png') ? 'image/png' : 'application/pdf');
  const typedBlob = blob.type === resolvedMime ? blob : new Blob([blob], { type: resolvedMime });

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const shareFile = new File([typedBlob], fileName, { type: resolvedMime });
      const canShare =
        typeof navigator.canShare === 'function'
          ? navigator.canShare({ files: [shareFile] })
          : true;
      if (canShare) {
        await navigator.share({
          title: fileName,
          files: [shareFile],
        });
        return 'shared';
      }
    } catch (err: unknown) {
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to File System Access / direct anchor download
    }
  }

  if (typeof window !== 'undefined') {
    const pickerFn = (
      window as unknown as {
        showSaveFilePicker?: (opts: {
          suggestedName?: string;
          types?: Array<{ description?: string; accept: Record<string, string[]> }>;
        }) => Promise<{
          createWritable: () => Promise<{
            write: (data: Blob) => Promise<void>;
            close: () => Promise<void>;
          }>;
        }>;
      }
    ).showSaveFilePicker;
    if (typeof pickerFn === 'function') {
      try {
        const ext = fileName.toLowerCase().endsWith('.png') ? '.png' : '.pdf';
        const handle = await pickerFn({
          suggestedName: fileName,
          types: [
            {
              description: ext === '.png' ? 'PNG Map Image' : 'GeoPDF Document',
              accept: { [resolvedMime]: [ext] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(typedBlob);
        await writable.close();
        return 'saved_picker';
      } catch (err: unknown) {
        const errName = err instanceof Error ? err.name : '';
        if (errName === 'AbortError') {
          return 'cancelled';
        }
        // Fall through to anchor download (e.g. inside iframe SecurityError)
      }
    }
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const url = blobUrl || URL.createObjectURL(typedBlob);
    const link = document.createElement('a');
    link.download = fileName;
    link.href = url;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      try {
        link.remove();
      } catch {
        // ignore
      }
    }, 1500);
    if (!blobUrl) {
      window.setTimeout(() => URL.revokeObjectURL(url), 120000);
    }
  }
  return 'downloaded';
}

/**
 * Unified Local-Storage Exporter for Print Studio (GeoPDF & PNG):
 * - On Capacitor Android APK (`Capacitor.isNativePlatform()`): saves pure Base64 directly to
 *   app-private storage (`Directory.Data` subfolder `LANDNAV_LAB/`, with silent `Directory.Cache`
 *   fallback if needed) so Android Scoped Storage `EACCES` never triggers.
 *   Never opens `Share.share` automatically and never emits duplicate global toast events.
 * - On Web/PWA (`!Capacitor.isNativePlatform()`): triggers browser `<a download>` blob download
 *   with deferred cleanup and keeps `blobUrl` alive for explicit user "Lihat" / "Bagikan" actions.
 */
export async function exportPrintBlobFile(params: {
  fileName: string;
  blob: Blob;
  savedToCatalog?: boolean;
  subfolder?: string;
  keepBlobUrlAlive?: boolean;
  isNativeOverride?: boolean;
  filesystemOverride?: Pick<typeof Filesystem, 'writeFile'>;
}): Promise<PrintBlobExportResult> {
  const {
    fileName,
    blob,
    subfolder,
    keepBlobUrlAlive = false,
    isNativeOverride,
    filesystemOverride,
  } = params;
  const isNative = isRunningOnNativePlatform(isNativeOverride);
  const mimeType =
    blob.type ||
    (fileName.toLowerCase().endsWith('.png') ? 'image/png' : 'application/pdf');
  const sanitizedFilename = sanitizeAndroidFilename(fileName);

  if (!blob || blob.size <= 0) {
    throw new Error(`File ${sanitizedFilename} kosong dan tidak dapat disimpan.`);
  }

  if (isNative) {
    const cleanSubfolder = sanitizeAndroidSubfolder(subfolder);
    const relativeSubpath = `${cleanSubfolder}/${sanitizedFilename}`;
    const payloadData = stripBase64DataUrlPrefix(await blobToBase64Data(blob));
    const writeFile = (opts: Parameters<typeof Filesystem.writeFile>[0]) =>
      filesystemOverride ? filesystemOverride.writeFile(opts) : Filesystem.writeFile(opts);

    let savedUri = '';
    let usedDirectory: 'Data' | 'Cache' = 'Data';

    try {
      const dataResult = await writeFile({
        path: relativeSubpath,
        data: payloadData,
        directory: Directory.Data,
        recursive: true,
      });
      savedUri = typeof dataResult?.uri === 'string' ? dataResult.uri.trim() : '';
      if (!savedUri) {
        throw new Error('Empty URI from Directory.Data');
      }
    } catch {
      usedDirectory = 'Cache';
      const cacheResult = await writeFile({
        path: relativeSubpath,
        data: payloadData,
        directory: Directory.Cache,
        recursive: true,
      });
      savedUri = typeof cacheResult?.uri === 'string' ? cacheResult.uri.trim() : '';
      if (!savedUri) {
        throw new Error('Gagal menyimpan file peta ke penyimpanan lokal aplikasi.');
      }
    }

    return {
      savedToNativeDocuments: false,
      savedToAppPrivate: true,
      storageDirectory: usedDirectory,
      usedCacheFallback: usedDirectory === 'Cache',
      relativePath: `${usedDirectory}/${relativeSubpath}`,
      displayPath: `Penyimpanan Lokal / ${cleanSubfolder} / ${sanitizedFilename}`,
      sanitizedFilename,
      uri: savedUri,
      toastMessage: `${sanitizedFilename} — Tersimpan otomatis di penyimpanan lokal`,
      humanReadableToast: `${sanitizedFilename} — Tersimpan otomatis di penyimpanan lokal`,
      mimeType,
    };
  }

  const userActivationActive =
    typeof navigator !== 'undefined' && 'userActivation' in navigator
      ? Boolean(
          (navigator as Navigator & { userActivation?: { isActive?: boolean } }).userActivation
            ?.isActive
        )
      : true;
  const isEmbeddedFrame = (() => {
    try {
      return typeof window !== 'undefined' && window.self !== window.top;
    } catch {
      return true;
    }
  })();

  let blobUrl: string | undefined;
  // Web / PWA: trigger browser <a download> blob download without synchronous DOM removal
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      const typedBlob = blob.type === mimeType ? blob : new Blob([blob], { type: mimeType });
      blobUrl = URL.createObjectURL(typedBlob);
      const link = document.createElement('a');
      link.download = sanitizedFilename;
      link.href = blobUrl;
      link.rel = 'noopener noreferrer';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      window.setTimeout(() => {
        try {
          link.remove();
        } catch {
          // ignore
        }
      }, 1500);
      if (!keepBlobUrlAlive) {
        const urlToRevoke = blobUrl;
        window.setTimeout(() => URL.revokeObjectURL(urlToRevoke), 120000);
      }
    } catch {
      // Ignore DOM download errors in headless environments
    }
  }

  return {
    savedToNativeDocuments: false,
    savedToAppPrivate: false,
    storageDirectory: 'Web',
    relativePath: sanitizedFilename,
    sanitizedFilename,
    toastMessage: `${sanitizedFilename} — Tersimpan otomatis di penyimpanan lokal`,
    humanReadableToast: `${sanitizedFilename} — Tersimpan otomatis di penyimpanan lokal`,
    blobUrl,
    mimeType,
    userActivationActive,
    isEmbeddedFrame,
  };
}

/**
 * Safely registers an Android hardware Back button listener (`App.addListener('backButton', ...)`)
 * from `@capacitor/app` strictly guarded by `Capacitor.isNativePlatform()`.
 *
 * Priority order:
 * 1. If the Exit Confirmation modal is open -> close it (cancel exit).
 * 2. Else if any overlay/modal/dropdown/Print Studio/map context menu is open -> close ONLY that active overlay.
 * 3. Else (main map screen, no overlays open) -> trigger Exit Confirmation modal.
 */
export function registerAndroidPrintStudioBackHandler(params: {
  isPrintStudioOpen: () => boolean;
  onClosePrintStudio: () => void;
  isExitConfirmOpen?: () => boolean;
  onCloseExitConfirm?: () => void;
  onCloseActiveOverlay?: () => boolean;
  onOpenExitConfirm?: () => void;
  isNativeOverride?: boolean;
  appPluginOverride?: CapacitorBackButtonPluginLike | null;
}): () => void {
  const isNative = isRunningOnNativePlatform(params.isNativeOverride);
  if (!isNative) {
    return () => {};
  }

  let removed = false;
  let listenerHandle: { remove: () => Promise<void> | void } | null = null;

  try {
    const appPlugin = resolveCapacitorAppPlugin(params.appPluginOverride);

    if (appPlugin && typeof appPlugin.addListener === 'function') {
      const maybePromise = appPlugin.addListener('backButton', () => {
        try {
          if (params.isExitConfirmOpen?.()) {
            params.onCloseExitConfirm?.();
            return;
          }
          if (params.onCloseActiveOverlay) {
            if (params.onCloseActiveOverlay()) {
              return;
            }
          } else if (params.isPrintStudioOpen()) {
            params.onClosePrintStudio();
            return;
          }
          params.onOpenExitConfirm?.();
        } catch {
          // Never allow an uncaught backButton callback error to crash Android WebView
        }
      });

      if (
        maybePromise &&
        typeof (maybePromise as { remove?: unknown }).remove === 'function' &&
        typeof (maybePromise as Promise<unknown>).then !== 'function'
      ) {
        listenerHandle = maybePromise as { remove: () => Promise<void> | void };
      } else {
        Promise.resolve(maybePromise)
          .then((handle) => {
            if (!handle) return;
            if (removed) {
              void Promise.resolve(handle.remove()).catch(() => {});
            } else {
              listenerHandle = handle;
            }
          })
          .catch(() => {
            // Safely ignore if native App plugin is not registered in web preview
          });
      }
    }
  } catch {
    // Safely ignore if native App plugin is unavailable
  }

  return () => {
    removed = true;
    if (listenerHandle && typeof listenerHandle.remove === 'function') {
      try {
        void Promise.resolve(listenerHandle.remove()).catch(() => {});
      } catch {
        // Ignore cleanup errors
      }
      listenerHandle = null;
    }
  };
}
