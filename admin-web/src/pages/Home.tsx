import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { CredentialsCard } from '../components/Credentials';
import { isAppleMobile, site, videoEmbed } from '../lib/siteConfig';

const HOW_IT_WORKS = [
  {
    title: 'Scan',
    text: 'Photograph a handwritten prescription. AI reads every medicine, dose and duration.',
  },
  {
    title: 'Verify',
    text: 'Up to five licensed pharmacies nearby check it against the photo, fix mistakes and reply with stock and price.',
  },
  {
    title: 'Pick up',
    text: 'Reserve the best reply for four hours and collect at the counter with a single-use code.',
  },
  {
    title: 'Remember',
    text: 'Your schedule becomes full-screen alarms with an Urdu voice, timed around your meals.',
  },
];

const FOR_PHARMACIES = [
  'Nearby patients find you when they send a prescription, without paying for ads.',
  'A verified badge once your licence and documents are approved.',
  'Reservations bring customers to your counter with the order already confirmed.',
];

const INSTALL_STEPS = [
  { title: 'Download', text: 'Tap "Download for Android" on your phone, or scan the QR code from a computer.' },
  {
    title: 'Allow the install',
    text: 'When Android asks, allow your browser to "Install unknown apps". This is only for this download.',
  },
  { title: 'Open DawaiTime', text: 'Open DawaiTime.apk, tap Install, then open the app and sign in.' },
];

function DownloadIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 19h14"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function DownloadArea({ apple, hasVideo }: { apple: boolean; hasVideo: boolean }) {
  if (apple) {
    return (
      <div className="download">
        <button
          type="button"
          className="btn download-btn"
          onClick={() => scrollToSection(hasVideo ? 'demo' : 'about')}
        >
          {hasVideo
            ? 'DawaiTime is Android-only for now. Watch the 2-minute demo below'
            : 'DawaiTime is Android-only for now. See how it works below'}
        </button>
      </div>
    );
  }
  if (!site.apkUrl) {
    return (
      <div className="download">
        <button type="button" className="btn download-btn" disabled>
          Download link coming soon
        </button>
        <p className="download-meta">Android 8+ · about 64 MB</p>
      </div>
    );
  }
  return (
    <div className="download">
      <a className="btn download-btn" href={site.apkUrl} download="DawaiTime.apk">
        <DownloadIcon />
        Download for Android
      </a>
      <p className="download-meta">Android 8+ · about 64 MB · allow &lsquo;Install unknown apps&rsquo; when asked</p>
      {site.apkMirrorUrl ? (
        <a className="text-link small" href={site.apkMirrorUrl} download="DawaiTime.apk">
          Mirror download
        </a>
      ) : null}
    </div>
  );
}

export default function Home() {
  const video = videoEmbed(site.demoVideoUrl);
  const [apple] = useState(isAppleMobile);
  const showQr = Boolean(site.apkUrl) && !apple;

  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-brand">
          <img src="/favicon.svg" alt="" width={32} height={32} />
          <strong>DawaiTime</strong>
        </div>
        <Link className="text-link small" to="/admin">
          Admin panel
        </Link>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-text">
          <h1 id="hero-title">
            DawaiTime{' '}
            <span className="hero-urdu" lang="ur">
              دوائی ٹائم
            </span>
          </h1>
          <p className="hero-lead">Your prescription, read by AI and checked by a real pharmacist.</p>
          <DownloadArea apple={apple} hasVideo={video !== null} />
        </div>
        {showQr ? (
          <figure className="hero-qr">
            <QRCodeSVG
              value={site.apkUrl}
              size={184}
              fgColor="#15201B"
              bgColor="#FFFFFF"
              marginSize={2}
              title="QR code for the Android download"
            />
            <figcaption>Scan with your Android phone</figcaption>
          </figure>
        ) : null}
      </section>

      <section className="landing-section about" id="about">
        <h2>What is DawaiTime</h2>
        <p>
          Patients photograph a handwritten prescription and AI reads every medicine, dose and
          duration. A licensed pharmacist nearby checks it against the photo and replies with stock and
          price. The patient reserves, picks up with a single-use code, and Urdu voice alarms remind
          them of every dose. Caregivers can manage their parents&apos; medicines from their own phone.
        </p>
      </section>

      {video ? (
        <section className="landing-section" id="demo">
          <h2>See it in 2 minutes</h2>
          <div className="video">
            {video.kind === 'iframe' ? (
              <iframe
                src={video.src}
                title="DawaiTime demo video"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
            ) : (
              <video src={video.src} controls preload="metadata" />
            )}
          </div>
        </section>
      ) : null}

      <section className="landing-section">
        <h2>How it works</h2>
        <ol className="steps four">
          {HOW_IT_WORKS.map((step, index) => (
            <li key={step.title} className="step">
              <span className="step-number">{index + 1}</span>
              <h3>{step.title}</h3>
              <p className="muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section">
        <div className="pharmacy-block">
          <div>
            <h2>For pharmacies</h2>
            <p className="muted">Sign up in the same app, upload your licence, and start receiving prescriptions once approved.</p>
          </div>
          <ul className="checks">
            {FOR_PHARMACIES.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      </section>

      {site.apkUrl && !apple ? (
        <section className="landing-section">
          <h2>Install in 3 steps</h2>
          <ol className="steps three">
            {INSTALL_STEPS.map((step, index) => (
              <li key={step.title} className="step">
                <span className="step-number">{index + 1}</span>
                <h3>{step.title}</h3>
                <p className="muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="landing-section">
        <h2>Try it</h2>
        <p className="muted">
          No prescription handy? Open the app, tap Scan and point the camera at one of these. You can
          scan these straight off your screen.
        </p>
        <div className="samples">
          {site.samples.map((sample) => (
            <a key={sample.src} className="sample" href={sample.src} target="_blank" rel="noreferrer">
              <img src={sample.src} alt={`Sample prescription: ${sample.label}`} loading="lazy" />
              <span className="small muted">{sample.label}</span>
            </a>
          ))}
        </div>
      </section>

      {site.appLogins.length > 0 ? (
        <section className="landing-section">
          <h2>Demo logins</h2>
          <p className="muted">
            Demo pharmacies reply about 15 seconds after you send a prescription, so you can try the
            whole flow alone.
          </p>
          <div className="logins">
            {site.appLogins.map((login) => (
              <CredentialsCard key={login.role} login={login} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="landing-section">
        <h2>Admin panel</h2>
        <div className={site.adminLogin ? 'admin-block' : 'admin-block single'}>
          <div className="admin-intro">
            <p className="muted">
              Admins review pharmacy licences and documents before a pharmacy can receive
              prescriptions.
            </p>
            <Link className="btn primary admin-btn" to="/admin">
              Open admin panel
            </Link>
          </div>
          {site.adminLogin ? <CredentialsCard login={site.adminLogin} /> : null}
        </div>
      </section>

      <footer className="landing-footer">
        <span>
          {site.hackathonName ? `Built for ${site.hackathonName} 2026` : 'Built in 2026'} · Track 2:
          Healthcare
        </span>
      </footer>
    </div>
  );
}
