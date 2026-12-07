import { PipelineArtifact, ToolDefinition } from '../types/omniforge';

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 2)} ${sizes[i]}`;
}

export async function saveBlobLocally(blob: Blob, filename: string): Promise<void> {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function createArtifact(
  blob: Blob,
  name: string,
  mimeType: string,
  tool: Pick<ToolDefinition, 'slug' | 'name'>,
  textContent?: string
): PipelineArtifact {
  const isPreviewable =
    mimeType.startsWith('image/') ||
    mimeType.startsWith('video/') ||
    mimeType.startsWith('audio/') ||
    mimeType === 'application/pdf';
  return {
    id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    mimeType,
    size: blob.size,
    blob,
    previewUrl: isPreviewable ? URL.createObjectURL(blob) : undefined,
    textContent,
    sourceToolSlug: tool.slug,
    sourceToolName: tool.name,
    createdAt: Date.now(),
  };
}

export function artifactToFile(artifact: PipelineArtifact): File {
  return new File([artifact.blob], artifact.name, { type: artifact.mimeType });
}
