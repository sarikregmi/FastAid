import JSZip from 'jszip';
import {
  FLASK_GUIDE_MD,
  HERO_IMAGE_PATH,
  LOGIN_CSS,
  LOGIN_HTML,
  LOGIN_JS,
  VERIFICATION_IMAGE_PATH,
} from '../data/exportBundle';

export async function downloadFastAidZip(): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder('fastaid-auth-portal');

  if (!folder) {
    throw new Error('Could not initialize ZIP archive folder.');
  }

  folder.file('login.html', LOGIN_HTML);
  folder.file('login.css', LOGIN_CSS);
  folder.file('login.js', LOGIN_JS);
  folder.file('FLASK_GUIDE.md', FLASK_GUIDE_MD);

  // Include generated clinical images inside images/ so login.html renders offline immediately
  const imagesFolder = folder.folder('images');
  if (imagesFolder) {
    const assetPairs: Array<[string, string]> = [
      ['fastaid-hero.jpg', HERO_IMAGE_PATH],
      ['fastaid-verification.jpg', VERIFICATION_IMAGE_PATH],
    ];

    await Promise.all(
      assetPairs.map(async ([filename, url]) => {
        try {
          const response = await fetch(url);
          if (response.ok) {
            const blob = await response.blob();
            imagesFolder.file(filename, blob);
          }
        } catch {
          // Skip binary asset if unavailable; HTML/CSS/JS/Guide still download cleanly
        }
      })
    );
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = 'fastaid-auth-portal.zip';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
