import './TypingIndicator.css';

export default function TypingIndicator() {
  return (
    <div className="msg-assistant typing" role="status" aria-live="polite">
      <span className="typing-mascot" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}mascot/mascot-thinking.png`} alt="" width="622" height="900" />
      </span>
      <div className="typing-bubble">
        <span className="typing-text">Recherche dans les fiches</span>
        <span className="typing-dots" aria-hidden="true">
          <span className="typing-dot" />
          <span className="typing-dot" />
          <span className="typing-dot" />
        </span>
      </div>
    </div>
  );
}
