export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type Role = 'OWNER' | 'ADMIN' | 'MEMBER';

export interface User {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: Priority;
  order: number;
  columnId: string;
  assigneeId: string | null;
  assignee?: User | null;
  labels: string[];
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Column {
  id: string;
  title: string;
  order: number;
  boardId: string;
  tasks: Task[];
}

export interface BoardMember {
  userId: string;
  boardId: string;
  role: Role;
  joinedAt: string;
}

export interface BoardMemberWithUser extends BoardMember {
  user: User;
}

export interface Board {
  id: string;
  title: string;
  description: string | null;
  createdById: string;
  createdBy?: User;
  columns: Column[];
  members: BoardMemberWithUser[];
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  content: string;
  boardId: string;
  userId: string;
  user?: User;
  createdAt: string;
}

/** A chat message as the messages API returns it: always with its author */
export interface ChatMessage extends Message {
  user: User;
}