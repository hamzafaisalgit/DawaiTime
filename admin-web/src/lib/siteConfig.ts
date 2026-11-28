function read(value: string | undefined): string {
  return (value ?? '').trim();
}

export interface DemoLogin {
  role: string;
  description: string;
  email: string;
  password: string;
}

function login(role: string, description: string, email: string, password: string): DemoLogin | null {
  return email && password ? { role, description, email, password } : null;
}

export const site = {
  apkUrl: read(import.meta.env.VITE_APK_URL),
  apkMirrorUrl: read(import.meta.env.VITE_APK_MIRROR_URL),
  demoVideoUrl: read(import.meta.env.VITE_DEMO_VIDEO_URL),
  hackathonName: read(import.meta.env.VITE_HACKATHON_NAME),
  appLogins: [
    login(
      'Patient',
      'Scan, compare pharmacy replies, reserve, pick up and set alarms.',
      read(import.meta.env.VITE_DEMO_PATIENT_EMAIL),
      read(import.meta.env.VITE_DEMO_PATIENT_PASSWORD),
    ),
    login(
      'Pharmacist',
      'Verify prescriptions, reply with stock and price, hand over orders.',
      read(import.meta.env.VITE_DEMO_PHARMACY_EMAIL),
      read(import.meta.env.VITE_DEMO_PHARMACY_PASSWORD),
    ),
  ].filter((entry): entry is DemoLogin => entry !== null),
  adminLogin: login(
    'Admin',
    'Demo account for judges',
    read(import.meta.env.VITE_DEMO_ADMIN_EMAIL),
    read(import.meta.env.VITE_DEMO_ADMIN_PASSWORD),
  ),
  samples: [
    { src: '/samples/prescription-1.svg', label: 'Antibiotic course with meal timings' },
    { src: '/samples/prescription-2.svg', label: "Child's prescription with an SOS medicine" },
  ],
};

// YouTube and Vimeo links become embeds; anything else is treated as a direct video file.
export function videoEmbed(url: string): { kind: 'iframe' | 'video'; src: string } | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed${parsed.pathname}` };
    if (host.endsWith('youtube.com')) {
      const id = parsed.searchParams.get('v') ?? parsed.pathname.split('/').pop();
      return id ? { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}` } : null;
    }
    if (host === 'vimeo.com') return { kind: 'iframe', src: `https://player.vimeo.com/video${parsed.pathname}` };
    if (host.endsWith('drive.google.com')) {
      return { kind: 'iframe', src: url.replace(/\/view.*$/, '/preview') };
    }
    return { kind: 'video', src: url };
  } catch {
    return null;
  }
}

// iPhone and iPad (iPadOS reports itself as a Mac, so touch support tells them apart).
export function isAppleMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}
