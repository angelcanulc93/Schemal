import type { Edge, Node } from '@xyflow/react';

export type ModuleCategory =
  | 'clients'
  | 'frontend'
  | 'backend'
  | 'database'
  | 'cache_queue'
  | 'cloud'
  | 'security'
  | 'devops'
  | 'ai'
  | 'dev_tools'
  | 'workflows'
  | 'flowchart'
  | 'legacy'
  | 'containers';

export type FlowchartShape =
  | 'start-end'
  | 'process'
  | 'decision'
  | 'io'
  | 'subroutine'
  | 'document'
  | 'delay'
  | 'connector';

export type NodeHealth = 'healthy' | 'warning' | 'down';

export type FlowDirection = 'forward' | 'backward' | 'bidirectional' | 'none';

export type FlowSpeed = 'slow' | 'normal' | 'fast';

export type EdgePathStyle = 'smoothstep' | 'bezier' | 'straight';

export type IconKind = 'brand' | 'generic';

export interface TechNodeData extends Record<string, unknown> {
  label: string;
  subtitle?: string;
  techName: string;
  category: ModuleCategory;
  iconKind: IconKind;
  iconKey: string;
  color: string;
  health: NodeHealth;
  port?: string;
  notes?: string;
}

export interface GroupNodeData extends Record<string, unknown> {
  label: string;
  subtitle?: string;
  color: string;
  category: ModuleCategory;
}

export interface FlowchartNodeData extends Record<string, unknown> {
  label: string;
  subtitle?: string;
  techName: string;
  shape: FlowchartShape;
  category: ModuleCategory;
  color: string;
  notes?: string;
}

export interface EdgeWaypoint {
  x: number;
  y: number;
}

export interface FlowEdgeData extends Record<string, unknown> {
  label?: string;
  returnLabel?: string;
  direction: FlowDirection;
  speed: FlowSpeed;
  color: string;
  returnColor?: string;
  dashed?: boolean;
  pathType: EdgePathStyle;
  waypoints?: EdgeWaypoint[];
  pathOffset?: number;
  labelPosition?: number;
}

export type TechFlowNode = Node<TechNodeData, 'techNode'>;
export type GroupFlowNode = Node<GroupNodeData, 'groupNode'>;
export type FlowchartFlowNode = Node<FlowchartNodeData, 'flowchartNode'>;
export type AppNode = TechFlowNode | GroupFlowNode | FlowchartFlowNode;
export type AppEdge = Edge<FlowEdgeData, 'animatedFlow'>;

export interface CatalogItem {
  id: string;
  techName: string;
  defaultLabel: string;
  defaultSubtitle: string;
  category: ModuleCategory;
  iconKind: IconKind;
  iconKey: string;
  color: string;
  nodeType: 'techNode' | 'groupNode' | 'flowchartNode';
  flowchartShape?: FlowchartShape;
  defaultPort?: string;
}

export interface CategoryMeta {
  id: ModuleCategory;
  label: string;
  accent: string;
  description: string;
}

export interface ArchProject {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  nodes: AppNode[];
  edges: AppEdge[];
}

export interface SimulationConfig {
  isPlaying: boolean;
  globalSpeedMultiplier: number;
  focusNodeId: string | null;
}
