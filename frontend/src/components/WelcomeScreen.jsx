import { FileTextIcon, MapPinIcon, RefreshIcon, UserIcon } from './Icons.jsx';
import './WelcomeScreen.css';

const SUGGESTIONS = [
  {
    icon: FileTextIcon,
    label: 'Documents à fournir',
    question: 'Quels documents faut-il fournir pour obtenir un passeport ?',
  },
  {
    icon: RefreshIcon,
    label: 'Renouveler mon passeport',
    question: 'Comment renouveler mon passeport ?',
  },
  {
    icon: UserIcon,
    label: 'Passeport pour un mineur',
    question: 'Quelles sont les démarches pour un mineur ?',
  },
  {
    icon: MapPinIcon,
    label: 'Où faire ma demande ?',
    question: 'Où effectuer une demande de passeport ?',
  },
];

export default function WelcomeScreen({ onAsk }) {
  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <div className="welcome-hero">
        <div className="welcome-halo" aria-hidden="true" />
        <img
          className="welcome-mascot"
          src={`${import.meta.env.BASE_URL}mascot/mascot-wave.png`}
          alt="Mascotte Passeport Assistant, un petit robot blanc et violet qui salue"
          width="616"
          height="900"
          draggable="false"
        />
      </div>

      <h1 className="welcome-title" id="welcome-title">
        <span className="welcome-title-main">Bonjour !</span>
        <span className="welcome-title-accent">Comment puis-je vous aider ?</span>
      </h1>

      <p className="welcome-text">
        <span>Je vous accompagne dans vos démarches de passeport au Sénégal.</span>
        <span>Posez-moi votre question sur les demandes, les renouvellements ou les documents nécessaires.</span>
      </p>

      <div className="welcome-suggestions" role="group" aria-label="Suggestions de questions">
        {SUGGESTIONS.map(({ icon: Icon, label, question }) => (
          <button key={label} type="button" className="suggestion" onClick={() => onAsk(question)} title={question}>
            <Icon size={17} className="suggestion-icon" />
            <span className="suggestion-text">{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
