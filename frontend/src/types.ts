export interface Conversation {
  id: string;
  title: string;
  created_at: number;
  updated_at: number;
}

export type ContentBlock =
  | TextBlock
  | ToolUseBlock
  | ToolResultBlock;

export interface TextBlock {
  type: 'text';
  text: string;
}

export interface ToolUseBlock {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResultBlock {
  type: 'tool_result';
  tool_use_id: string;
  content: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: ContentBlock[];
  created_at: number;
}

export interface ConversationDetail extends Conversation {
  messages: Message[];
}

export interface StreamingToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
  result?: unknown;
  isLoading: boolean;
  isError?: boolean;
}

export interface StreamingState {
  text: string;
  toolCalls: StreamingToolCall[];
  isStreaming: boolean;
  error?: string;
}
