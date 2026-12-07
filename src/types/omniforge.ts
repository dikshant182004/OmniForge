export type StudioId =
  | 'document'
  | 'image'
  | 'video'
  | 'audio'
  | 'data'
  | 'developer'
  | 'design'
  | 'text'
  | 'business'
  | 'social'
  | 'utilities'
  | 'security'
  | 'product';

export type EngineCategory =
  | 'pdf-workbench'
  | 'image-workbench'
  | 'image-ai'
  | 'video-workbench'
  | 'audio-workbench'
  | 'data-workbench'
  | 'dev-workbench'
  | 'design-workbench'
  | 'text-workbench'
  | 'business-workbench'
  | 'social-workbench'
  | 'utilities-workbench'
  | 'security-workbench'
  | 'files-workbench'
  | 'product-workbench'
  | 'p2p-share'
  | 'share-review'
  | 'collab-whiteboard';

export type ThemeMode = 'dark' | 'light' | 'system' | 'high-contrast';
export type DensityMode = 'comfortable' | 'compact';
export type LocaleCode = 'en' | 'es' | 'fr' | 'de' | 'ja' | 'hi';

export type AppView =
  | { type: 'home' }
  | { type: 'studio'; studioId: StudioId }
  | { type: 'tool'; slug: string }
  | { type: 'workflows'; templateId?: string }
  | { type: 'copilot' }
  | { type: 'p2p' }
  | { type: 'recent' }
  | { type: 'favorites' }
  | { type: 'compare'; topic?: string }
  | { type: 'privacy' }
  | { type: 'stats' }
  | { type: 'changelog' }
  | { type: 'settings' }
  | { type: 'qa' };

export interface StudioMeta {
  id: StudioId;
  name: string;
  shortName: string;
  tagline: string;
  definition: string;
  iconName: string;
  accentFrom: string;
  accentTo: string;
  signatureAccent: string;
  signatureMotif: string;
  tileTint: string;
  flagshipTools: string[];
  targetCount: number;
}

export interface ToolDefinition {
  slug: string;
  name: string;
  description: string;
  studio: StudioId;
  secondaryStudios?: StudioId[];
  shelf: string;
  engine: EngineCategory;
  mode: string;
  accepts: string[];
  outputs: string[];
  handoffTargets: string[];
  isFlagship?: boolean;
  isAI?: boolean;
  aiModelSize?: string;
  batchSupported?: boolean;
  badgeSignal?: string;
  keywords: string[];
  sourceOrigin: 'jellykit' | 'hellyeah' | 'merged' | 'omniforge';
}

export interface PipelineArtifact {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  blob: Blob;
  previewUrl?: string;
  textContent?: string;
  sourceToolSlug: string;
  sourceToolName: string;
  createdAt: number;
}

export interface PipelineStep {
  id: string;
  toolSlug: string;
  toolName: string;
  artifact: PipelineArtifact;
  timestamp: number;
}

export interface RecentFileRecord {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  lastToolSlug?: string;
  thumbnailDataUrl?: string;
  updatedAt: number;
  hasLocalCopy: boolean;
}

export interface UserSettings {
  theme: ThemeMode;
  density: DensityMode;
  locale: LocaleCode;
  sidebarCollapsed: boolean;
  rememberRecentFiles: boolean;
  keepFileCopies: boolean;
  allowRemoteMarkdownImages: boolean;
  byokEndpoint: string;
  byokModel: string;
}

export interface WorkflowNodeConfig {
  id: string;
  toolSlug: string;
  label: string;
  studio: StudioId;
  mode: string;
  condition?: 'always' | 'if-encrypted' | 'if-image' | 'if-pdf' | 'if-large';
  params?: Record<string, string | number | boolean>;
  position: { x: number; y: number };
}

export interface WorkflowEdgeConfig {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  isTemplate?: boolean;
  nodes: WorkflowNodeConfig[];
  edges: WorkflowEdgeConfig[];
  updatedAt: number;
}

export interface CopilotRecommendation {
  goal: string;
  summary: string;
  confidence: number;
  steps: {
    toolSlug: string;
    toolName: string;
    studio: StudioId;
    reason: string;
  }[];
  workflowTemplate: WorkflowDefinition;
}
