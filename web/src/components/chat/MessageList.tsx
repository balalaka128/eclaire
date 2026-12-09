import type { AssistantOutcome } from '../../api/client'
import ResearchTurn from './ResearchTurn'

export interface ChatMessage { id: number; question: string; initialRequest: Promise<AssistantOutcome> }

export default function MessageList({ messages }: { messages: ChatMessage[] }) {
  return <div className="chat-messages">{messages.map((message) => <ResearchTurn key={message.id} question={message.question} initialRequest={message.initialRequest} />)}</div>
}
