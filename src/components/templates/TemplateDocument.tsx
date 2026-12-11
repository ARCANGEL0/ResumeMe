import { Suspense } from 'react';
import { t } from '../../i18n';
import { useCVStore } from '../../store/cvStore';
import type { CVData, TemplateId } from '../../types/cv';
import getTemplate from '../preview/getTemplate';
import type { TemplateLayoutEditor } from './templateComponents';

export type { TemplateDragState, TemplateLayoutEditor } from './templateComponents';

interface TemplateDocumentProps {
  data: CVData;
  templateId?: TemplateId;
  layoutEditor?: TemplateLayoutEditor;
}

export default function TemplateDocument({ data, templateId, layoutEditor }: TemplateDocumentProps) {
  const language = useCVStore((state) => state.language);
  const id = templateId ?? data.selectedTemplate;
  const Component = getTemplate(id);
  return (
    <Suspense fallback={<div className="preview-loading">{t(language, 'loading')}</div>}>
      <Component data={data} layoutEditor={layoutEditor} />
    </Suspense>
  );
}
