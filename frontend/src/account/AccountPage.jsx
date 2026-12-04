import React, { useEffect, useId, useRef, useState } from 'react';
import carina from '../../assets/carina-gallery.webp';
import { MuseumLink } from '../museum/Links.jsx';
import { useLocale } from '../i18n/LocaleProvider.jsx';

const syncLabels = t => ({
  idle: t("Synchronisation en attente", "Sync pending"),
  pending: t("Enregistrement…", "Saving…"),
  saved: t("Progression enregistrée sur votre compte", "Progress saved to your account"),
  error: t("Enregistrement impossible pour le moment. Votre progression reste conservée sur cet appareil.", "Saving is unavailable right now. Your progress remains on this device."),
});
const fieldNames = ['username', 'password', 'displayName', 'confirm'];

function errorText(error, t, locale) {
  if (!error) return '';
  if (error.code === 'unavailable' || error.code === 'timeout') return t("Le serveur du musée ne répond pas. Réessayez dans un instant.", "The museum server is unavailable. Try again in a moment.");
  if (locale === "en") return englishError(error.message) ?? ({ forbidden: "Your session has expired. Sign back in.", throttled: "Too many attempts. Wait a minute and try again.", csrf: "The browser security check failed. Reload the page and try again." })[error.code] ?? "The request failed. Check the details and try again.";
  return error.message && error.message !== error.code ? error.message : t("La demande n’a pas abouti. Vérifiez les champs et réessayez.", "The request failed. Check the fields and try again.");
}

// Server (Django / DRF, LANGUAGE_CODE fr) and client validation messages.
// Several messages may be joined with spaces; each known sentence is replaced.
const englishMessages = [
  ["Identifiant ou mot de passe incorrect.", "Incorrect username or password."],
  ["Mot de passe incorrect.", "Incorrect password."],
  ["Ce nom d’utilisateur est déjà pris.", "This username is already taken."],
  ["Utilisez des lettres, des chiffres, des points, des tirets ou des tirets bas.", "Use letters, digits, periods, hyphens or underscores."],
  ["Les deux mots de passe ne correspondent pas.", "The two passwords do not match."],
  ["Trop de tentatives. Patientez une minute avant de réessayer.", "Too many attempts. Wait a minute and try again."],
  ["La vérification de sécurité du navigateur a échoué. Rechargez la page, puis réessayez.", "The browser security check failed. Reload the page and try again."],
  ["Votre session a expiré. Reconnectez-vous.", "Your session has expired. Sign back in."],
  ["Progression invalide.", "Invalid progress data."],
  ["Progression trop volumineuse.", "Progress data is too large."],
  ["Ce champ est obligatoire.", "This field is required."],
  ["Ce champ ne peut être vide.", "This field may not be blank."],
  ["Ce mot de passe est trop courant.", "This password is too common."],
  ["Ce mot de passe est entièrement numérique.", "This password is entirely numeric."],
];
const englishPatterns = [
  [/Ce mot de passe est trop court\. Il doit contenir au minimum (\d+) caractères?\./g, 'This password is too short. It must contain at least $1 characters.'],
  [/Assurez-vous que ce champ comporte au moins (\d+) caractères?\./g, 'Ensure this field has at least $1 characters.'],
  [/Assurez-vous que ce champ comporte au plus (\d+) caractères?\./g, 'Ensure this field has no more than $1 characters.'],
  [/Le mot de passe est trop semblable au champ «\s*[^»]*»\./g, 'The password is too similar to your account details.'],
];

function englishError(message) {
  if (!message || typeof message !== 'string') return undefined;
  let text = message;
  for (const [french, english] of englishMessages) text = text.replaceAll(french, english);
  for (const [pattern, english] of englishPatterns) text = text.replace(pattern, english);
  // Only return a translation when no French sentence remains.
  return text !== message && !/[àâçéèêëîïôûùœ]/i.test(text) ? text : undefined;
}

function Field({ id, label, error, hint, adornment, ...input }) {
  const { locale } = useLocale();
  const displayError = locale === 'en' && error ? englishError(error) ?? 'Check this value and try again.' : error;
  const hintId = hint ? id + '-hint' : undefined;
  const errorId = error ? id + '-error' : undefined;
  return <div className="account-field">
    <label htmlFor={id}>{label}</label>
    <div className="account-input">
      <input id={id} aria-invalid={error ? 'true' : undefined} aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined} {...input} />
      {adornment}
    </div>
    {hint && <p id={hintId} className="account-hint">{hint}</p>}
    {error && <p id={errorId} className="account-field-error">{displayError}</p>}
  </div>;
}

function PasswordField(props) {
  const { t } = useLocale();
  const [visible, setVisible] = useState(false);
  return <Field {...props} type={visible ? 'text' : 'password'} adornment={
    <button type="button" className="account-reveal" aria-pressed={visible} aria-controls={props.id} onClick={() => setVisible(value => !value)}>
      {visible ? t("Masquer", "Hide") : t("Afficher", "Show")}<span className="sr">{t(" le mot de passe", " password")}</span>
    </button>} />;
}

function Credentials({ account, signup, navigate, hasJourney, onDone }) {
  const { t, locale } = useLocale();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [keep, setKeep] = useState(true);
  const firstField = useRef(null);
  const fields = error?.fields ?? {};

  useEffect(() => { setError(null); firstField.current?.focus({ preventScroll: true }); }, [signup]);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const { confirm, ...values } = Object.fromEntries(fieldNames.map(key => [key, String(form.get(key) ?? '')]));
    if (signup && confirm !== values.password) {
      setError({ fields: { confirm: 'Les deux mots de passe ne correspondent pas.' } });
      event.currentTarget.elements.confirm.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (signup) await account.signUp({ ...values, keep: keep && hasJourney });
      else await account.signIn(values);
      onDone();
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  }

  return <>
    <nav className="account-switch" aria-label={t("Accès au compte", "Account access")}>
      <MuseumLink route={{ page: 'connexion' }} navigate={navigate} aria-current={!signup ? 'page' : undefined}>{t("Se connecter", "Sign in")}</MuseumLink>
      <MuseumLink route={{ page: 'inscription' }} navigate={navigate} aria-current={signup ? 'page' : undefined}>{t("Créer un compte", "Create an account")}</MuseumLink>
    </nav>
    <header className="account-heading">
      <p className="eyebrow">{signup ? t("Nouveau visiteur", "New visitor") : t("Bon retour", "Welcome back")}</p>
      <h1 id="account-title" tabIndex="-1">{signup ? t("Créer votre carnet de visiteur", "Create your visitor log") : t("Reprendre votre voyage", "Resume your journey")}</h1>
      <p className="account-lede">{signup
        ? t("Votre passeport, vos missions et vos décisions vous suivent sur tous vos appareils.", "Access your passport, missions and decisions on all your devices.")
        : t("Connectez-vous pour retrouver votre visite exactement là où vous l’aviez laissée.", "Sign in to pick up your visit where you left off.")}</p>
    </header>
    <form className="account-form" onSubmit={submit}>
      <Field id={id + '-user'} name="username" label={t("Nom d’utilisateur", "Username")} required minLength={signup ? 3 : 1} maxLength={signup ? 30 : 150}
        autoComplete="username" autoCapitalize="none" spellCheck="false" error={fields.username} ref={firstField}
        hint={signup ? t("3 à 30 caractères : lettres, chiffres, point, tiret.", "3 to 30 characters: letters, digits, periods or hyphens.") : undefined} />
      {signup && <Field id={id + '-name'} name="displayName" label={t("Nom affiché", "Display name")} maxLength={40} autoComplete="nickname"
        hint={t("Facultatif. Il apparaît sur votre passeport.", "Optional. This appears on your passport.")} error={fields.displayName} />}
      <PasswordField id={id + '-password'} name="password" label={t("Mot de passe", "Password")} required minLength={signup ? 8 : 1} maxLength={128}
        autoComplete={signup ? 'new-password' : 'current-password'} error={fields.password}
        hint={signup ? t("Au moins 8 caractères, pas uniquement des chiffres.", "At least 8 characters, including a non-digit.") : undefined} />
      {signup && <PasswordField id={id + '-confirm'} name="confirm" label={t("Confirmer le mot de passe", "Confirm password")} required maxLength={128}
        autoComplete="new-password" error={fields.confirm} />}
      {signup && hasJourney && <label className="account-check">
        <input type="checkbox" checked={keep} onChange={event => setKeep(event.target.checked)} />
        <span>{t("Garder la visite déjà commencée sur cet appareil", "Keep the visit you started on this device")}</span>
      </label>}
      <p className="account-error" role="alert">{!error ? '' : fieldNames.some(key => fields[key])
        ? t("Vérifiez les champs signalés.", "Check the highlighted fields.") : errorText(error, t, locale)}</p>
      <button className="primary account-submit" type="submit" disabled={busy}>
        {busy ? t("Ouverture du portail…", "Opening the portal…") : signup ? t("Créer mon compte", "Create my account") : t("Me connecter", "Sign in")}
      </button>
    </form>
    <p className="account-alt">{signup ? t("Déjà un carnet ? ", "Have a visitor log? ") : t("Première visite ? ", "First visit? ")}
      <MuseumLink route={{ page: signup ? 'connexion' : 'inscription' }} navigate={navigate}>{signup ? t("Se connecter", "Sign in") : t("Créer un compte", "Create an account")}</MuseumLink>
      {' · '}<MuseumLink route={{ page: 'home' }} navigate={navigate}>{t("Continuer sans compte", "Continue without an account")}</MuseumLink>
    </p>
    <p className="account-privacy">{t("Aucune adresse e-mail n’est demandée. Le compte enregistre uniquement votre progression dans le musée.", "You do not need an email address. The account stores your museum progress.")}</p>
  </>;
}

function Profile({ account, onDone }) {
  const { t, locale } = useLocale();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const id = useId();

  async function run(action) {
    setBusy(true);
    setError(null);
    try { await action(); onDone(); }
    catch (failure) { setError(failure); setBusy(false); }
  }

  return <>
    <header className="account-heading">
      <p className="eyebrow">{t("Carnet de visiteur", "Visitor log")}</p>
      <h1 id="account-title" tabIndex="-1">{account.user.displayName}</h1>
      <p className="account-lede">{t("Connecté·e en tant que ", "Signed in as ")}<strong>{account.user.username}</strong>.</p>
    </header>
    <p className="account-sync" data-state={account.sync} role="status">{syncLabels(t)[account.sync]}</p>
    <p className="account-privacy">{t("À la déconnexion, la progression est retirée de cet appareil et reste disponible sur votre compte.", "Signing out removes your progress from this device. It remains available in your account.")}</p>
    <div className="account-actions">
      <button className="primary" type="button" disabled={busy} onClick={() => run(account.signOut)}>{t("Se déconnecter", "Sign out")}</button>
      {!confirming && <button type="button" className="account-danger" onClick={() => setConfirming(true)}>{t("Supprimer mon compte…", "Delete my account…")}</button>}
    </div>
    {confirming && <form className="account-form account-delete" onSubmit={event => {
      event.preventDefault();
      const password = String(new FormData(event.currentTarget).get('password') ?? '');
      run(() => account.remove(password));
    }}>
      <p><strong>{t("Suppression définitive.", "Permanent deletion.")}</strong>{t(" Votre compte et la progression enregistrée seront effacés. Confirmez avec votre mot de passe.", " Your account and saved progress will be deleted. Confirm with your password.")}</p>
      <Field id={id + '-confirm'} name="password" type="password" label={t("Mot de passe", "Password")} required autoComplete="current-password"
        error={error?.fields?.password} autoFocus />
      <div className="account-actions">
        <button type="submit" className="account-danger" disabled={busy}>{t("Supprimer définitivement", "Delete permanently")}</button>
        <button type="button" onClick={() => { setConfirming(false); setError(null); }}>{t("Annuler", "Cancel")}</button>
      </div>
    </form>}
    <p className="account-error" role="alert">{error && !error.fields?.password ? errorText(error, t, locale) : ''}</p>
  </>;
}

function Unavailable({ account }) {
  const { t } = useLocale();
  return <>
    <header className="account-heading">
      <p className="eyebrow">{t("Connexion", "Sign in")}</p>
      <h1 id="account-title" tabIndex="-1">{t("Serveur du musée injoignable", "Museum server unavailable")}</h1>
      <p className="account-lede">{t("La connexion et la création de compte passent par le serveur du musée, qui ne répond pas. La visite reste complète et votre progression est conservée sur cet appareil.", "The museum server is unavailable for sign-in and registration. You can keep exploring and save guest progress on this device.")}</p>
    </header>
    <p className="account-hint">{t("Réessayez quand la connexion au musée est rétablie.", "Try again when the connection to the museum is restored.")}</p>
    <div className="account-actions">
      <button className="primary" type="button" disabled={account.status === 'checking'} onClick={account.retry}>
        {account.status === 'checking' ? t("Connexion…", "Connecting…") : t("Réessayer la connexion", "Try reconnecting")}</button>
    </div>
    <p className="account-error" role="status">{account.status === 'unavailable' && account.retried ? t("Toujours injoignable.", "Still unavailable.") : ''}</p>
  </>;
}

export function AccountPage({ account, page, navigate, hasJourney, onDone }) {
  const { t } = useLocale();
  const member = account.status === 'member';
  const offline = account.status === 'unavailable' || (account.status === 'checking' && account.retried);
  return <section className="account-page" aria-labelledby="account-title">
    <aside className="account-visual" aria-hidden="true" style={{ '--account-art': 'url(' + carina + ')' }}>
      <div className="account-portal"><span /><span /><span /><span /></div>
      <div className="account-visual-copy">
        <p className="account-visual-brand">✳ HORIZON <strong>2046</strong></p>
        <p className="account-visual-quote">{t("Le futur ne se visite pas.", "The future is more than a place to visit.")}<br /><em>{t("Il se construit.", "We build it.")}</em></p>
        <ul>
          <li>{t("Votre passeport des héritages, sur tous vos appareils", "Your legacy passport on every device")}</li>
          <li>{t("La mission guidée reprend là où vous l’avez laissée", "Resume your guided mission where you left it")}</li>
          <li>{t("Aucune adresse e-mail, aucune publicité", "No email address required and no advertising")}</li>
        </ul>
      </div>
    </aside>
    <div className="account-panel">
      {member ? <Profile account={account} onDone={onDone} />
        : offline ? <Unavailable account={account} />
          : account.status === 'checking' ? <p className="account-lede" role="status">{t("Ouverture du portail…", "Opening the portal…")}</p>
            : <Credentials account={account} signup={page === 'inscription'} navigate={navigate} hasJourney={hasJourney} onDone={onDone} />}
    </div>
  </section>;
}

export function AccountButton({ account, navigate, active }) {
  const { t } = useLocale();
  const member = account.status === 'member';
  const label = member ? account.user.displayName : t("Se connecter", "Sign in");
  return <MuseumLink className="account-button" data-state={account.status} route={{ page: member ? 'compte' : 'connexion' }} navigate={navigate}
    aria-current={active ? 'page' : undefined} aria-label={member ? t("Mon compte : ", "My account: ") + account.user.displayName : t("Se connecter", "Sign in")}>
    <span aria-hidden="true" className="account-avatar">{member ? account.user.displayName.slice(0, 1).toUpperCase()
      : <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>}</span>
    <span className="account-button-label">{label}</span>
  </MuseumLink>;
}
