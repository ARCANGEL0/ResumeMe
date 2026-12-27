import type { CSSProperties } from 'react';
import { t } from '../../i18n';
import { useCVStore } from '../../store/cvStore';
import type { CVData, CVEntry, CVSection } from '../../types/cv';
import { getTemplateTheme, type TemplateTheme } from './templateCatalog';
import { ensureTemplateLayout, getSectionsForRegion } from './templateLayout';
import { getContactItems, getEntryDate, getEntryDetailLines, getEntrySubtitle, getEntryTitle, getResumeRole, getSummaryTitle } from './templateUtils';
import { ContactPanel, CustomSectionRegion, SectionBlockBody, SectionColumn, SectionHeading, type TemplateLayoutEditor } from './templateComponents';

interface Props {
  data: CVData;
  layoutEditor?: TemplateLayoutEditor;
}

const sectionTitleStyle = (theme: TemplateTheme): CSSProperties => ({
  margin: 0,
  paddingBottom: '7px',
  borderBottom: `1px solid ${theme.line}`,
  color: theme.accentDark,
  fontSize: '13px',
  fontWeight: 750,
  letterSpacing: '0.16em',
  lineHeight: 1.2,
  textTransform: 'uppercase',
});

function CalendarMark() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
      <rect x="3.5" y="5" width="17" height="16" rx="1.5" stroke="#82888b" strokeWidth="1.8" />
      <path d="M7.5 3.5v4M16.5 3.5v4M4 9.5h16" stroke="#82888b" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 13h2m4 0h2M8 16h2m4 0h2" stroke="#a0a5a7" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function ExperienceEntry({ entry, language, theme }: { entry: CVEntry; language: string; theme: TemplateTheme }) {
  const date = getEntryDate(entry, language);
  const dateParts = date.split(/\s+-\s+/).filter(Boolean);
  const employer = getEntrySubtitle(entry);
  const details = getEntryDetailLines(entry);

  return (
    <article style={{ display: 'grid', gridTemplateColumns: '132px minmax(0,1fr)', gap: '20px', breakInside: 'avoid' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', paddingTop: '1px' }}>
        <CalendarMark />
        <div style={{ minWidth: 0, color: theme.muted, fontSize: '9.5px', lineHeight: 1.55 }}>
          {dateParts.map((part, index) => <div key={`${part}-${index}`}>{part}</div>)}
        </div>
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ color: theme.text, fontSize: '11.5px', fontWeight: 750, lineHeight: 1.4 }}>{getEntryTitle(entry)}</div>
        {employer && <div style={{ marginTop: '2px', color: theme.accentDark, fontSize: '10px', fontWeight: 700 }}>{employer}</div>}
        {details.length > 0 && (
          <ul style={{ margin: '8px 0 0', paddingLeft: '16px', color: theme.text, fontSize: '10px', lineHeight: 1.6 }}>
            {details.map((line, index) => <li key={`${index}-${line}`} style={{ paddingLeft: '2px', marginBottom: '2px' }}>{line}</li>)}
          </ul>
        )}
      </div>
    </article>
  );
}

function ExperienceSection({ section, language, theme }: { section: CVSection; language: string; theme: TemplateTheme }) {
  return (
    <section>
      <h2 style={sectionTitleStyle(theme)}>{section.title}</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '15px' }}>
        {section.entries.map((entry) => <ExperienceEntry key={entry.id} entry={entry} language={language} theme={theme} />)}
      </div>
    </section>
  );
}

function renderCareerSection(section: CVSection, language: string, theme: TemplateTheme) {
  if (section.type === 'experience') {
    return <ExperienceSection section={section} language={language} theme={theme} />;
  }

  return (
    <section>
      <SectionHeading title={section.title} theme={theme} />
      <SectionBlockBody section={section} theme={theme} />
    </section>
  );
}

export default function Minimal({ data, layoutEditor }: Props) {
  const language = useCVStore((state) => state.language);
  const { personalInfo, sections } = data;
  const theme = getTemplateTheme('minimal', data.templateAccents?.minimal);
  const layout = ensureTemplateLayout('minimal', data.layoutOverride, sections);
  const displayName = personalInfo.fullName || t(language, 'fullName');
  const role = getResumeRole(personalInfo);
  const contactItems = getContactItems(personalInfo, language);
  const lowerLeftSections = getSectionsForRegion(sections, layout, 'lowerLeft');
  const lowerMiddleSections = getSectionsForRegion(sections, layout, 'lowerMiddle');
  const lowerRightSections = getSectionsForRegion(sections, layout, 'lowerRight');
  const careerSections = getSectionsForRegion(sections, layout, 'main');
  const showLowerGrid = lowerLeftSections.length + lowerMiddleSections.length + lowerRightSections.length > 0 || Boolean(layoutEditor);
  const pageStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: '16px minmax(0,1fr)',
    minHeight: '297mm',
    boxSizing: 'border-box',
    background: theme.page,
    color: theme.text,
    fontFamily: theme.fontFamily,
    fontSize: '10px',
    lineHeight: 1.55,
    overflowWrap: 'anywhere',
  };

  return (
    <div style={pageStyle}>
      <div aria-hidden="true" style={{ background: theme.accentDark }} />
      <div style={{ minWidth: 0, padding: '27px 34px 32px' }}>
        <header style={{ display: 'grid', gridTemplateColumns: personalInfo.photo ? '116px minmax(0,1fr)' : 'minmax(0,1fr)', alignItems: 'center', gap: '26px' }}>
          {personalInfo.photo && (
            <div style={{ height: '136px', paddingBottom: '5px', background: theme.accent, boxSizing: 'border-box' }}>
              <img src={personalInfo.photo} alt="" style={{ display: 'block', width: '100%', height: '131px', objectFit: 'cover' }} />
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, color: theme.accent, fontSize: '31px', fontWeight: 750, letterSpacing: theme.nameLetterSpacing, lineHeight: 1.1, overflowWrap: 'anywhere', textTransform: 'uppercase' }}>{displayName}</h1>
            {role && <div style={{ marginTop: '7px', color: theme.muted, fontSize: '12px', fontWeight: 600, letterSpacing: '0.22em', lineHeight: 1.4, textTransform: 'uppercase' }}>{role}</div>}
          </div>
        </header>

        {contactItems.length > 0 && (
          <div style={{ marginTop: '19px', padding: '11px 0 13px', borderBottom: `5px solid ${theme.accentDark}` }}>
            <ContactPanel contactItems={contactItems} theme={theme} contactStyle="inline" />
          </div>
        )}

        {personalInfo.summary.trim() && (
          <section style={{ marginTop: '25px', marginBottom: '23px', paddingBottom: '18px', borderBottom: `1px solid ${theme.line}` }}>
            <h2 style={sectionTitleStyle(theme)}>{getSummaryTitle(personalInfo, language)}</h2>
            <p style={{ margin: '12px 0 0', color: theme.text, fontSize: '10.5px', lineHeight: 1.72 }}>{personalInfo.summary.trim()}</p>
          </section>
        )}

        <CustomSectionRegion
          sections={careerSections}
          regionKey="main"
          layoutEditor={layoutEditor}
          gap="24px"
          renderSection={(section) => renderCareerSection(section, language, theme)}
        />

        {showLowerGrid && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', marginTop: '25px', paddingTop: '18px', borderTop: `1px solid ${theme.line}` }}>
            <SectionColumn sections={lowerLeftSections} theme={theme} regionKey="lowerLeft" layoutEditor={layoutEditor} gap="20px" />
            <div style={{ minWidth: 0, padding: '0 17px', borderLeft: `1px solid ${theme.line}` }}>
              <SectionColumn sections={lowerMiddleSections} theme={theme} regionKey="lowerMiddle" layoutEditor={layoutEditor} gap="20px" />
            </div>
            <div style={{ minWidth: 0, paddingLeft: '17px', borderLeft: `1px solid ${theme.line}` }}>
              <SectionColumn sections={lowerRightSections} theme={theme} regionKey="lowerRight" layoutEditor={layoutEditor} gap="20px" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
