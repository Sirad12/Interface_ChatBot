import { useId } from 'react';
import Modal from './Modal.jsx';
import { AlertIcon, InfoIcon, MapPinIcon } from './Icons.jsx';
import './AboutDialog.css';

export default function AboutDialog({ open, onClose }) {
  const titleId = useId();

  return (
    <Modal open={open} onClose={onClose} title="À propos de l’assistant" titleId={titleId} size="lg">
      <section className="about-section">
        <h3>
          <InfoIcon size={17} />
          Passeport Assistant
        </h3>
        <p>
          Un assistant conversationnel pour vos démarches de passeport au Sénégal : il répond à vos questions sur
          les documents à fournir, les tarifs, les délais, le renouvellement ou la perte de passeport à partir
          d’une base documentaire officielle.
        </p>
      </section>

      <section className="about-section">
        <h3>
          <AlertIcon size={17} />
          Ce que l’assistant ne fait pas
        </h3>
        <ul>
          <li>
            Il répond uniquement à partir des fiches disponibles : lorsque l’information n’y figure pas, il vous
            invite à contacter le commissariat ou le consulat compétent.
          </li>
          <li>Il ne traite aucun dossier personnel et ne remplace pas les services officiels.</li>
          <li>Les tarifs et les délais peuvent évoluer : confirmez toujours auprès de l’administration.</li>
        </ul>
      </section>

      <section className="about-section">
        <h3>
          <MapPinIcon size={17} />
          En cas de doute
        </h3>
        <p>
          Rapprochez-vous du commissariat de police dont dépend votre domicile, ou de l’ambassade / du consulat du
          Sénégal de votre pays de résidence.
        </p>
      </section>

      <p className="about-footnote">Les conversations sont enregistrées uniquement dans votre navigateur, sur cet appareil.</p>
    </Modal>
  );
}
