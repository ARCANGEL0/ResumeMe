import { useEffect, useRef, useState, type FormEvent } from 'react';
import { t } from '../i18n';
import { useCVStore } from '../store/cvStore';
import type { CVData, TemplateId, TemplateLayoutState } from '../types/cv';
import { deleteResumeModel, getResumeModels, saveResumeModel, type ResumeModel } from '../utils/resumeModels';
import { useShallow } from 'zustand/react/shallow';

export default function ResumeModelSelector() {
  const {
    language,
    personalInfo,
    sections,
    selectedTemplate,
    showEuropassBranding,
    templateAccents,
    templateLayouts,
    loadDocument,
    setTemplateLayout,
  } = useCVStore(
    useShallow((state) => ({
      language: state.language,
      personalInfo: state.personalInfo,
      sections: state.sections,
      selectedTemplate: state.selectedTemplate,
      showEuropassBranding: state.showEuropassBranding,
      templateAccents: state.templateAccents,
      templateLayouts: state.templateLayouts,
      loadDocument: state.loadDocument,
      setTemplateLayout: state.setTemplateLayout,
    }))
  );
  const [isOpen, setIsOpen] = useState(false);
  const [isNaming, setIsNaming] = useState(false);
  const [modelName, setModelName] = useState('');
  const [listaModelos, setListaModelos] = useState<ResumeModel[]>([]);
  const [storageError, setStorageError] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getResumeModels()
      .then(setListaModelos)
      .catch(() => setStorageError(true));

    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
        setIsNaming(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsNaming(false);
        setIsOpen(false);
      }
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timeout = window.setTimeout(() => setToastMessage(''), 2600);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = modelName.trim();
    if (!trimmedName) return;

    const data: CVData = {
      personalInfo,
      sections,
      selectedTemplate,
      showEuropassBranding,
      templateAccents,
    };
    const mdl: ResumeModel = {
      id: `mdl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: trimmedName,
      savedAt: Date.now(),
      data,
      templateLayouts,
    };

    try {
      await saveResumeModel(mdl);
      setListaModelos((current) => [mdl, ...current].sort((a, b) => b.savedAt - a.savedAt));
      setStorageError(false);
      setModelName('');
      setIsNaming(false);
      setIsOpen(true);
    } catch {
      setStorageError(true);
    }
  };

  const getCurrentModelData = (id: string, name: string, savedAt = Date.now()): ResumeModel => ({
    id,
    name,
    savedAt,
    data: {
      personalInfo,
      sections,
      selectedTemplate,
      showEuropassBranding,
      templateAccents,
    },
    templateLayouts,
  });

  const handleOverwrite = async (model: ResumeModel) => {
    const updatedModel = getCurrentModelData(model.id, model.name);
    try {
      await saveResumeModel(updatedModel);
      setListaModelos((current) => [updatedModel, ...current.filter((item) => item.id !== model.id)].sort((a, b) => b.savedAt - a.savedAt));
      setStorageError(false);
      setToastMessage(t(language, 'overwriteSuccess'));
    } catch {
      setStorageError(true);
    }
  };

  const handleDelete = async (model: ResumeModel) => {
    try {
      await deleteResumeModel(model.id);
      setListaModelos((current) => current.filter((item) => item.id !== model.id));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };

  // Load a fresh copy so edits do not change the saved model.
  const handleLoad = (mdl: ResumeModel) => {
    loadDocument(mdl.data);
    for (const templateId of Object.keys(mdl.templateLayouts) as TemplateId[]) {
      const layout = mdl.templateLayouts[templateId];
      if (!layout) continue;
      const layoutCopy = Object.fromEntries(
        Object.entries(layout).map(([region, sectionIds]) => [region, sectionIds ? [...sectionIds] : sectionIds])
      ) as TemplateLayoutState;
      setTemplateLayout(templateId, layoutCopy);
    }
    setIsOpen(false);
  };

  return (
    <div ref={rootRef} className={`resume-model-picker ${isOpen ? 'is-open' : ''}`}>
      {toastMessage && <div className="resume-model-picker__toast" role="status" aria-live="polite">{toastMessage}</div>}
      <button
        type="button"
        className="resume-model-picker__trigger"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={t(language, 'draft')}
      >
        <DraftIcon />
        <span>{t(language, 'draft')}</span>
        <ChevronIcon />
      </button>

      {isOpen && <div className="resume-model-picker__menu" role="menu">
        <button
          type="button"
          className="resume-model-picker__save"
          role="menuitem"
          onClick={() => {
            setIsOpen(false);
            setStorageError(false);
            setIsNaming(true);
          }}
        >
          <span className="resume-model-picker__plus" aria-hidden="true">+</span>
          <span>{t(language, 'saveModel')}</span>
        </button>

        <div className="resume-model-picker__list">
          {storageError ? (
            <p className="resume-model-picker__empty" role="status">{t(language, 'modelsUnavailable')}</p>
          ) : listaModelos.length ? (
            listaModelos.map((mdl) => (
              <div
                key={mdl.id}
                className="resume-model-picker__model"
              >
                <button type="button" className="resume-model-picker__load" role="menuitem" onClick={() => handleLoad(mdl)}>
                  <ModelIcon />
                  <span>{mdl.name}</span>
                </button>
                <div className="resume-model-picker__actions">
                  <button
                    type="button"
                    className="resume-model-picker__action"
                    onClick={() => handleOverwrite(mdl)}
                    aria-label={t(language, 'overwriteModel')}
                    title={t(language, 'overwriteModel')}
                  >
                    <SaveIcon />
                  </button>
                  <button
                    type="button"
                    className="resume-model-picker__action resume-model-picker__action--danger"
                    onClick={() => handleDelete(mdl)}
                    aria-label={t(language, 'deleteModel')}
                    title={t(language, 'deleteModel')}
                  >
                    <TrashIcon />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="resume-model-picker__empty" role="none">{t(language, 'noSavedModels')}</p>
          )}
        </div>
      </div>}

      {isNaming && <div
        className="resume-model-dialog-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsNaming(false);
        }}
      >
        <section className="resume-model-dialog" role="dialog" aria-modal="true" aria-labelledby="resume-model-title">
          <h2 id="resume-model-title">{t(language, 'saveModel')}</h2>
          <form onSubmit={handleSave}>
            <label htmlFor="resume-model-name">{t(language, 'name')}</label>
            <input
              id="resume-model-name"
              autoFocus
              maxLength={80}
              value={modelName}
              onChange={(event) => setModelName(event.target.value)}
              placeholder={t(language, 'name')}
            />
            {storageError && <p className="resume-model-dialog__error" role="alert">{t(language, 'modelsUnavailable')}</p>}
            <div className="resume-model-dialog__actions">
              <button type="button" className="resume-model-dialog__cancel" onClick={() => setIsNaming(false)}>
                {t(language, 'modelCancel')}
              </button>
              <button type="submit" className="resume-model-dialog__save" disabled={!modelName.trim()}>
                {t(language, 'modelSave')}
              </button>
            </div>
          </form>
        </section>
      </div>}
    </div>
  );
}

function DraftIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3.75h8l4 4v12.5H6z" />
      <path d="M14 3.75v4h4M9 12h6M9 15.5h6" />
    </svg>
  );
}

function ModelIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5h16v13H4zM8 9h8M8 12h8M8 15h5" />
    </svg>
  );
}

function SaveIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 4h12l2 2v14H5zM8 4v5h8V4M8 20v-6h8v6" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3m-9 0 1 13h8l1-13M10 11v5m4-5v5" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
