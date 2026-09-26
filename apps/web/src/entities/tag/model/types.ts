export interface Tag {
  id: string;
  workspaceId: string;
  name: string;
  color?: string | null;
  /** Number of monitors linked to this tag (present on list responses). */
  monitorCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTagPayload {
  name: string;
  color?: string;
}

export interface UpdateTagPayload {
  name?: string;
  color?: string | null;
}
