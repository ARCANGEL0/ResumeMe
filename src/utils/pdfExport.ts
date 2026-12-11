const A4_HEIGHT_PX = (297 / 25.4) * 96;
const A4_WIDTH_PX = (210 / 25.4) * 96;

export async function exportToPDF(elementId: string, fileName: string = 'curriculum.pdf'): Promise<void> {
  const element = document.getElementById(elementId);
  if (!(element instanceof HTMLElement)) {
    console.error('PDF export: element not found', elementId);
    return;
  }

  let exportElement: HTMLElement | null = null;

  try {
    exportElement = createExportElement(element);
    await waitForAssets(exportElement);
    fitExportContent(exportElement);

    const html2pdfModule = await import('html2pdf.js');
    const html2pdfInstance = html2pdfModule.default;
    const options = {
      margin: 0,
      filename: sanitizePdfFileName(fileName),
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: {
        backgroundColor: '#ffffff',
        height: A4_HEIGHT_PX,
        logging: false,
        scale: 2,
        useCORS: true,
        width: A4_WIDTH_PX,
        windowHeight: A4_HEIGHT_PX,
        windowWidth: A4_WIDTH_PX,
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['avoid-all'] },
    } as const;

    await html2pdfInstance().set(options).from(exportElement).save();
  } catch (error) {
    console.error('PDF export failed:', error);
  } finally {
    exportElement?.remove();
  }
}

function createExportElement(element: HTMLElement): HTMLElement {
  const clone = element.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.querySelectorAll('.no-print').forEach((node) => node.remove());
  clone.style.position = 'fixed';
  clone.style.left = '-100000px';
  clone.style.top = '0';
  clone.style.width = `${A4_WIDTH_PX}px`;
  clone.style.height = `${A4_HEIGHT_PX}px`;
  clone.style.minHeight = '0';
  clone.style.maxWidth = 'none';
  clone.style.overflow = 'hidden';
  clone.style.boxSizing = 'border-box';
  clone.style.background = '#ffffff';
  document.body.appendChild(clone);
  return clone;
}

async function waitForAssets(element: HTMLElement): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  await Promise.all(Array.from(element.querySelectorAll('img')).map((image) => {
    if (image.complete) return Promise.resolve();
    return new Promise<void>((resolve) => {
      image.addEventListener('load', () => resolve(), { once: true });
      image.addEventListener('error', () => resolve(), { once: true });
    });
  }));
}

function fitExportContent(exportElement: HTMLElement): void {
  const content = exportElement.firstElementChild as HTMLElement | null;
  if (!content) return;

  content.style.transformOrigin = 'top left';
  content.style.setProperty('box-sizing', 'border-box', 'important');
  content.style.setProperty('max-width', 'none', 'important');
  content.style.transform = 'none';

  let low = 0.1;
  let high = 1;

  for (let index = 0; index < 12; index += 1) {
    const candidate = (low + high) / 2;
    content.style.setProperty('width', `${100 / candidate}%`, 'important');
    const naturalHeight = Math.max(content.scrollHeight, content.getBoundingClientRect().height);
    if (naturalHeight * candidate <= A4_HEIGHT_PX) {
      low = candidate;
    } else {
      high = candidate;
    }
  }

  content.style.setProperty('width', `${100 / low}%`, 'important');
  content.style.transform = `scale(${low})`;
}

function sanitizePdfFileName(fileName: string | null | undefined): string {
  const trimmed = (fileName ?? '').trim() || 'curriculum.pdf';
  const withExtension = trimmed.toLowerCase().endsWith('.pdf') ? trimmed : `${trimmed}.pdf`;
  return withExtension.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-');
}
