'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
  type NodeMouseHandler,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import { cn } from '@/shared/lib/utils';
import { buildAlertingGraph } from '../model/build-graph';
import { TriggerNode } from './nodes/trigger-node';
import { RuleNode } from './nodes/rule-node';
import { ChannelNode } from './nodes/channel-node';
import { PolicyNode } from './nodes/policy-node';

interface AlertingFlowProps {
  rules: NotificationRule[];
  policies: EscalationPolicy[];
  notifications: NotificationConfig[];
  schedules: OnCallSchedule[];
  className?: string;
  fitSignal?: number;
  onNodeSelect?: (nodeId: string) => void;
}

const nodeTypes = {
  trigger: TriggerNode,
  rule: RuleNode,
  channel: ChannelNode,
  policy: PolicyNode,
};

const FIT_OPTIONS = { padding: 0.16, duration: 320 } as const;

const edgeStyleFor = (edge: Edge): React.CSSProperties => {
  switch (edge.data?.variant) {
    case 'fall':
      return { stroke: 'var(--muted-foreground)', strokeWidth: 1.5, strokeDasharray: '4 4' };
    case 'route':
      return { stroke: 'var(--muted-foreground)', strokeWidth: 1.5 };
    case 'escalate':
      return { stroke: 'var(--color-amber-500)', strokeWidth: 1.5 };
    default:
      return { stroke: 'var(--muted-foreground)', strokeWidth: 1.5 };
  }
};

const LegendDot = ({ className }: { className: string }) => (
  <span className={cn('inline-block h-0.5 w-4 rounded-full', className)} />
);

const AlertingFlowInner = ({
  rules,
  policies,
  notifications,
  schedules,
  className,
  fitSignal = 0,
  onNodeSelect,
}: AlertingFlowProps) => {
  const { fitView } = useReactFlow();

  const { nodes: baseNodes, edges: baseEdges } = useMemo(
    () => buildAlertingGraph({ rules, policies, notifications, schedules }),
    [rules, policies, notifications, schedules]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(baseNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(baseEdges);
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    setNodes(baseNodes);
    setEdges(baseEdges);
  }, [baseNodes, baseEdges, setNodes, setEdges]);

  const shape = useMemo(
    () => `${baseNodes.map((node) => node.id).join('|')}#${baseEdges.length}`,
    [baseNodes, baseEdges]
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void fitView(FIT_OPTIONS);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [shape, fitSignal, fitView]);

  const active = useMemo(() => {
    if (!hovered) return null;
    const nodeIds = new Set<string>([hovered]);
    const edgeIds = new Set<string>();
    baseEdges.forEach((edge) => {
      if (edge.source === hovered || edge.target === hovered) {
        edgeIds.add(edge.id);
        nodeIds.add(edge.source);
        nodeIds.add(edge.target);
      }
    });
    return { nodeIds, edgeIds };
  }, [hovered, baseEdges]);

  const displayNodes = useMemo<Node[]>(
    () =>
      nodes.map((node) => ({
        ...node,
        className: cn(node.className, onNodeSelect && node.type !== 'trigger' && 'cursor-pointer'),
        data: { ...node.data, dimmed: active ? !active.nodeIds.has(node.id) : false },
      })),
    [nodes, active, onNodeSelect]
  );

  const displayEdges = useMemo<Edge[]>(
    () =>
      edges.map((edge) => {
        const lit = !active || active.edgeIds.has(edge.id);
        const style = edgeStyleFor(edge);
        return {
          ...edge,
          animated: edge.data?.variant === 'escalate' && lit,
          style: { ...style, opacity: lit ? 1 : 0.12 },
        };
      }),
    [edges, active]
  );

  const onNodeMouseEnter: NodeMouseHandler = (_event, node) => setHovered(node.id);
  const onNodeMouseLeave = () => setHovered(null);

  const onNodeClick: NodeMouseHandler = (_event, node) => {
    if (node.type === 'trigger') return;
    onNodeSelect?.(node.id);
  };

  return (
    <div className={cn('h-full w-full overflow-hidden bg-muted/20', className)}>
      <ReactFlow
        nodes={displayNodes}
        edges={displayEdges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeMouseEnter={onNodeMouseEnter}
        onNodeMouseLeave={onNodeMouseLeave}
        onNodeClick={onNodeClick}
        nodesConnectable={false}
        edgesFocusable={false}
        fitView
        fitViewOptions={FIT_OPTIONS}
        minZoom={0.25}
        maxZoom={1.5}
        proOptions={{ hideAttribution: false }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} color="var(--border)" />
        <Controls
          position="top-left"
          orientation="horizontal"
          showInteractive={false}
          className="!overflow-hidden !rounded-lg !border !border-border !bg-card !shadow-sm"
        />

        <Panel position="bottom-right" className="!mb-6">
          <div className="rounded-lg border border-border bg-card/90 px-2 py-1.5 backdrop-blur">
            <div className="flex flex-col gap-1 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <LegendDot className="bg-muted-foreground" />
                rule matches → notify
              </span>
              <span className="flex items-center gap-1.5">
                <LegendDot className="bg-amber-500" />
                unanswered → escalate
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0 w-4 shrink-0 border-t border-dashed border-muted-foreground" />
                no match → check next
              </span>
            </div>
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
};

export const AlertingFlow = (props: AlertingFlowProps) => (
  <ReactFlowProvider>
    <AlertingFlowInner {...props} />
  </ReactFlowProvider>
);
