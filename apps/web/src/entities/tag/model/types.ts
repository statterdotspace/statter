export interface Tag {
  id: string;
  workspaceId: string;
  name: string;
  color?: string | null;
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
