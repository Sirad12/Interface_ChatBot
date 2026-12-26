import { useId } from 'react';
import Modal from './Modal.jsx';
import { BookIcon, InfoIcon, ShieldCheckIcon } from './Icons.jsx';
import './AboutDialog.css';

export default function SourcesDialog({ open, onClose }) {
  const titleId = useId();

  return (
    <Modal open={open} onClose={onClose} title="Sources & fiches officielles" titleId={titleId} size="lg">
      <section className="about-section">
        <h3>
          <BookIcon size={17} />
          D’où viennent les réponses ?
        </h3>
        <p>
          Passeport Assistant interroge une base documentaire de fiches consacrées aux démarches de passeport au
          Sénégal : documents requis, tarifs, délais et procédures. Ces fiches sont établies à partir des
          informations officielles publiées par :
        </p>
        <ul>
          <li>le Ministère de l’Intérieur et de la Sécurité publique ;</li>
          <li>la Direction générale des Impôts et des Domaines (DGID), application SenTimbre&nbsp;;</li>
          <li>la Direction générale de la Police nationale ;</li>
          <li>le Ministère des Affaires étrangères ;</li>
          <li>le Consulat général du Sénégal à Paris.</li>
        </ul>
      </section>

      <section className="about-section">
        <h3>
          <InfoIcon size={17} />
          Comment la réponse est construite
        </h3>
        <p>
          Pour chaque question, les fiches les plus proches sont retrouvées dans cette base, puis utilisées pour
          rédiger la réponse. Lorsque l’information n’y figure pas, l’assistant vous invite à contacter le
          commissariat ou le consulat compétent.
        </p>
      </section>

      <p className="about-footnote">
        <ShieldCheckIcon size={15} /> Les tarifs et les délais peuvent évoluer : confirmez toujours auprès de
        l’administration.
      </p>
    </Modal>
  );
}
