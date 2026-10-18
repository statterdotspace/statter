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
  type Edge,
  type Node,
  type NodeMouseHandler,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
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
}

const nodeTypes = {
  trigger: TriggerNode,
  rule: RuleNode,
  channel: ChannelNode,
  policy: PolicyNode,
};

/** Per-variant edge colour and dash, matched to the node accents. */
const edgeStyleFor = (edge: Edge): React.CSSProperties => {
  switch (edge.data?.variant) {
    case 'fall':
      return { stroke: 'var(--muted-foreground)', strokeWidth: 1.5, strokeDasharray: '4 4' };
    case 'route':
      return { stroke: 'var(--muted-foreground)', strokeWidth: 1.5 };
    case 'escalate':
      return { stroke: '#f59e0b', strokeWidth: 1.5 };
    default:
      return { stroke: 'var(--muted-foreground)', strokeWidth: 1.5 };
  }
};

const LegendDot = ({ className }: { className: string }) => (
  <span className={`inline-block h-0.5 w-4 rounded-full ${className}`} />
);

const AlertingFlowInner = ({ rules, policies, notifications, schedules }: AlertingFlowProps) => {
  const { nodes: baseNodes, edges: baseEdges } = useMemo(
    () => buildAlertingGraph({ rules, policies, notifications, schedules }),
    [rules, policies, notifications, schedules]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(baseNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(baseEdges);
  const [hovered, setHovered] = useState<string | null>(null);

  // Re-seed the canvas when the underlying configuration changes.
  useEffect(() => {
    setNodes(baseNodes);
    setEdges(baseEdges);
  }, [baseNodes, baseEdges, setNodes, setEdges]);

  // Everything one hop from the hovered node stays lit; the rest fades.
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
        data: { ...node.data, dimmed: active ? !active.nodeIds.has(node.id) : false },
      })),
    [nodes, active]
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

  return (
    <div className="h-[640px] w-full overflow-hidden rounded-xl border border-border bg-background">
      <ReactFlow
        nodes={displayNodes}
        edges={displayEdges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeMouseEnter={onNodeMouseEnter}
        onNodeMouseLeave={onNodeMouseLeave}
        nodesConnectable={false}
        edgesFocusable={false}
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.3}
        maxZoom={1.5}
        proOptions={{ hideAttribution: false }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} color="var(--border)" />
        <Controls
          showInteractive={false}
          className="!overflow-hidden !rounded-xl !border !border-border !bg-card !shadow-sm"
        />

        <Panel position="top-left">
          <div className="rounded-md border border-border bg-card/90 p-2 backdrop-blur">
            <div className="flex gap-2.5 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-2">
                <LegendDot className="bg-neutral-400" />
                notifies channel
              </div>
              <div className="flex items-center gap-2">
                <LegendDot className="bg-amber-500" />
                escalates via policy
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-block h-0 w-4 border-t border-dashed border-border" />
                no match → next rule
              </div>
            </div>
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
};

/** Zapier-style canvas of the routing rules and escalation policies. */
export const AlertingFlow = (props: AlertingFlowProps) => (
  <ReactFlowProvider>
    <AlertingFlowInner {...props} />
  </ReactFlowProvider>
);
