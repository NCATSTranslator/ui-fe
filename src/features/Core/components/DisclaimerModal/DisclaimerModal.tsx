import { useState, useEffect, FC } from "react";
import Button from "@/features/Core/components/Button/Button";
import Feedback from '@/assets/icons/navigation/Feedback.svg?react';
import styles from './DisclaimerModal.module.scss';

interface DisclaimerModalProps {
  onClose?: () => void;
  isOpen: boolean;
}

const DisclaimerModal: FC<DisclaimerModalProps> = ({ onClose = () => {}, isOpen }) => {

  const [isFaded, setIsFaded] = useState<boolean>(false);

  const handleClick = () => {
    onClose();
  }

  useEffect(() => {
    if(isFaded) return;
    
    const timer = setTimeout(() => {
      setIsFaded(true);
    }, 500);
    return () => clearTimeout(timer);
  },[isFaded]);

  return isOpen ? (
    <div className={`${styles.disclaimerModal} ${isFaded ? styles.fade : ''}`}>
      <div className={`${styles.disclaimerContainer} modal-container`}>
        <div className={`${styles.disclaimerInner} inner`}>
          <p className={`${styles.heading} h5`}>Disclaimer:</p>
          <div className={`${styles.body}`}>
            <p>The Biomedical Data Translator is intended for research purposes and is not meant to be used by clinical service providers in the course of treating patients.</p>
            <p>Translator is an active research project, and query results are not guaranteed to be retained for future use. We encourage you to provide feedback using the form available in the sidebar. <Feedback className={styles.feedbackIcon} /></p>
            <p>Translator components are made publicly available from the sources listed <a href="https://github.com/NCATSTranslator/Translator-All/wiki" rel="noreferrer" target="_blank">here</a>. Please respect their individual licenses regarding proper use and redistribution.</p>
          </div>
          <Button type="button" handleClick={handleClick} aria-label="accept disclaimer">Accept</Button>
        </div>
      </div>
    </div>
  ) : null;
}


export default DisclaimerModal;