import Message from './Message.jsx';
import TypingIndicator from './TypingIndicator.jsx';
import './MessageList.css';

export default function MessageList({ conversation, isPending, onRetry, onEdit }) {
  return (
    <div className="messages-inner" role="log" aria-live="polite" aria-label="Messages de la conversation">
      {conversation.messages.map((message) => (
        <Message
          key={message.id}
          message={message}
          conversationId={conversation.id}
          isPending={isPending}
          onRetry={onRetry}
          onEdit={onEdit}
        />
      ))}
      {isPending && <TypingIndicator />}
    </div>
  );
}
