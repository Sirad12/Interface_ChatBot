import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MicIcon, PaperPlaneIcon, ShieldCheckIcon, StopIcon } from './Icons.jsx';
import './Composer.css';

const MAX_HEIGHT = 160;
// Transcription sur l'appareil (Chrome/Edge récents) : bien plus réactive que le service en ligne
const LOCAL_SPEECH = { langs: ['fr-FR'], processLocally: true, quality: 'command' };

function getSpeechRecognition() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function Composer({ disabled, onSend }) {
  const [value, setValue] = useState('');
  const [voiceSupported] = useState(() => Boolean(getSpeechRecognition()));
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const restartTimerRef = useRef(null);
  const baseTextRef = useRef('');
  const committedRef = useRef('');
  const finalTextRef = useRef('');
  const interimTextRef = useRef('');
  const hadErrorRef = useRef(false);
  const stopRequestedRef = useRef(false);
  const cancelledRef = useRef(false);
  const sessionRef = useRef(0);
  const localReadyRef = useRef(false);
  const localModeRef = useRef(false);
  const installPendingRef = useRef(false);

  useLayoutEffect(() => {
    const node = textareaRef.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, MAX_HEIGHT)}px`;
    node.style.overflowY = node.scrollHeight > MAX_HEIGHT ? 'auto' : 'hidden';
  }, [value]);

  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
      if (restartTimerRef.current !== null) window.clearTimeout(restartTimerRef.current);
      recognitionRef.current?.abort();
    };
  }, []);

  const submit = () => {
    const question = value.trim();
    if (!question || disabled || listening) return;
    setVoiceError('');
    onSend(question);
    setValue('');
    textareaRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  // Clôt la dictée : le texte capté reste dans le champ, l'utilisateur l'envoie avec la flèche
  const finalize = () => {
    sessionRef.current += 1;
    setListening(false);
    const base = baseTextRef.current;
    const failed = hadErrorRef.current;
    const captured = failed
      ? ''
      : `${committedRef.current}${finalTextRef.current}`.trim() || interimTextRef.current.trim();
    baseTextRef.current = '';
    committedRef.current = '';
    finalTextRef.current = '';
    interimTextRef.current = '';
    hadErrorRef.current = false;
    stopRequestedRef.current = false;

    if (failed) {
      setValue(base.trimEnd());
      return;
    }
    if (captured) {
      setValue(`${base}${captured}`.trim());
      textareaRef.current?.focus();
      return;
    }
    setValue(base.trimEnd());
    setVoiceError('Aucune parole détectée. Réessayez.');
  };

  const startListening = () => {
    const Recognition = getSpeechRecognition();
    if (!Recognition || disabled || recognitionRef.current) return;

    const base = value.trim();
    baseTextRef.current = base ? `${base} ` : '';
    committedRef.current = '';
    finalTextRef.current = '';
    interimTextRef.current = '';
    hadErrorRef.current = false;
    stopRequestedRef.current = false;
    setVoiceError('');
    setListening(true);
    const session = (sessionRef.current += 1);

    const launch = () => {
      if (cancelledRef.current) return;
      let recognition;
      try {
        recognition = new Recognition();
      } catch {
        hadErrorRef.current = true;
        setVoiceError("La dictée vocale n'est pas disponible sur ce navigateur.");
        finalize();
        return;
      }
      recognition.lang = 'fr-FR';
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 1;
      if (localModeRef.current) recognition.processLocally = true;
      recognitionRef.current = recognition;

      recognition.onresult = (event) => {
        let finalPart = '';
        let interimPart = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? '';
          if (result.isFinal) finalPart += transcript;
          else interimPart += transcript;
        }
        finalTextRef.current = finalPart.trim();
        interimTextRef.current = interimPart.trim();
        const spoken = `${committedRef.current}${finalPart}${interimPart}`.trim();
        setValue(`${baseTextRef.current}${spoken}`);
      };

      recognition.onerror = (event) => {
        if (event.error === 'aborted') return;
        // Simple pause de parole : l'écoute reprend automatiquement à la fin de l'événement
        if (event.error === 'no-speech') return;
        // Pack local indisponible : l'écoute est relancée en ligne par onend
        if (localModeRef.current && (event.error === 'language-not-supported' || event.error === 'service-not-allowed')) {
          localReadyRef.current = false;
          localModeRef.current = false;
          return;
        }
        hadErrorRef.current = true;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError("Micro inaccessible : autorisez l'accès au microphone puis réessayez.");
        } else if (event.error === 'audio-capture') {
          setVoiceError('Aucun microphone détecté sur cet appareil.');
        } else if (event.error === 'network') {
          setVoiceError('La dictée vocale nécessite une connexion internet.');
        } else {
          setVoiceError("La dictée vocale n'a pas pu aboutir. Réessayez.");
        }
      };

      recognition.onend = () => {
        // Arrêt manuel déjà traité par stopListening
        if (recognitionRef.current !== recognition) return;
        recognitionRef.current = null;
        if (cancelledRef.current) return;

        // Fin naturelle après un silence : on garde ce qui a été dit et l'écoute continue
        if (!hadErrorRef.current && !stopRequestedRef.current) {
          const spoken = finalTextRef.current;
          if (spoken) committedRef.current = `${committedRef.current}${spoken} `.replace(/\s+/g, ' ');
          finalTextRef.current = '';
          interimTextRef.current = '';
          restartTimerRef.current = window.setTimeout(() => {
            restartTimerRef.current = null;
            launch();
          }, 180);
          return;
        }

        finalize();
      };

      try {
        recognition.start();
      } catch {
        hadErrorRef.current = true;
        setVoiceError("La dictée vocale n'a pas pu démarrer. Réessayez.");
        finalize();
      }
    };

    // Transcription locale si le pack français est prêt sur l'appareil, sinon en ligne
    const useLocalOrRemote = (status) => {
      if (cancelledRef.current || sessionRef.current !== session) return;
      if (status === 'available') {
        localReadyRef.current = true;
        localModeRef.current = true;
        launch();
        return;
      }
      localModeRef.current = false;
      launch();
      // Premier usage : on prépare le pack français pour les prochaines dictées
      if (status === 'downloadable' && typeof Recognition.install === 'function' && !installPendingRef.current) {
        installPendingRef.current = true;
        Recognition.install(LOCAL_SPEECH)
          .then((installed) => {
            installPendingRef.current = false;
            if (installed) localReadyRef.current = true;
          })
          .catch(() => {
            installPendingRef.current = false;
          });
      }
    };

    if (typeof Recognition.available !== 'function' || localReadyRef.current) {
      useLocalOrRemote(localReadyRef.current ? 'available' : 'unavailable');
      return;
    }
    Recognition.available(LOCAL_SPEECH)
      .then(useLocalOrRemote)
      .catch(() => useLocalOrRemote('unavailable'));
  };

  const stopListening = () => {
    stopRequestedRef.current = true;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
      finalize();
      return;
    }
    const recognition = recognitionRef.current;
    if (!recognition) {
      finalize();
      return;
    }
    // abort() coupe l'écoute immédiatement (stop() peut attendre la fin du tampon audio)
    recognitionRef.current = null;
    try {
      recognition.abort();
    } catch {
      /* ignore */
    }
    finalize();
  };

  const toggleListening = () => {
    if (listening) stopListening();
    else startListening();
  };

  const handleChange = (event) => {
    setValue(event.target.value);
    if (voiceError) setVoiceError('');
  };

  const canSend = !disabled && !listening && value.trim().length > 0;

  return (
    <footer className="composer-wrap">
      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label className="sr-only" htmlFor="composer-input">
          Votre question
        </label>
        {voiceSupported && (
          <button
            type="button"
            className={`mic-btn${listening ? ' is-listening' : ''}`}
            onClick={toggleListening}
            disabled={disabled && !listening}
            aria-pressed={listening}
            aria-label={listening ? 'Terminer la dictée vocale' : 'Dicter un message vocal'}
            title={listening ? 'Terminer la dictée' : 'Message vocal'}
          >
            {listening ? <StopIcon size={20} /> : <MicIcon size={20} />}
          </button>
        )}
        <textarea
          id="composer-input"
          ref={textareaRef}
          className="composer-input"
          rows={1}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          readOnly={listening}
          placeholder={listening ? 'Je vous écoute…' : 'Votre question...'}
          autoComplete="off"
          enterKeyHint="send"
        />
        <button
          type="submit"
          className="send-btn"
          disabled={!canSend}
          aria-label={disabled ? 'Génération de la réponse en cours' : 'Envoyer la question'}
          title={disabled ? 'Génération en cours…' : 'Envoyer'}
        >
          {disabled ? <span className="send-spinner" aria-hidden="true" /> : <PaperPlaneIcon size={20} />}
        </button>
      </form>
      {voiceError && (
        <p className="composer-error" role="alert">
          {voiceError}
        </p>
      )}
      <p className="composer-note">
        <ShieldCheckIcon size={16} className="composer-note-icon" />
        <span>
          Les réponses s’appuient sur la base documentaire du Bureau des Passeports.
          <br />
          En cas de doute, contactez votre commissariat ou le consulat compétent.
        </span>
      </p>
      {listening && (
        <p className="composer-hint">Je vous écoute… cliquez sur le carré quand vous avez terminé.</p>
      )}
    </footer>
  );
}
